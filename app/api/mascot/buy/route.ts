import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserMascotState } from "@/lib/coins/server";
import { getMascotItem, isMascotItemOwned, type MascotSlot } from "@/src/lib/mascot-items";
import { buildProLimitReachedBody } from "@/src/lib/pro-entitlements";
import type { Database } from "@/types/database";

function buildEquipPatch(
  slot: MascotSlot,
  itemKey: string | null,
  extra?: Partial<Database["public"]["Tables"]["profiles"]["Update"]>
): Database["public"]["Tables"]["profiles"]["Update"] {
  const patch: Database["public"]["Tables"]["profiles"]["Update"] = {
    updated_at: new Date().toISOString(),
    ...extra,
  };
  if (slot === "hat") patch.equipped_hat = itemKey;
  else if (slot === "eyewear") patch.equipped_eyewear = itemKey;
  else patch.equipped_accessory = itemKey;
  return patch;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const buySchema = z.object({
  item_key: z.string().trim().min(1).max(60),
});

const STREAK_FREEZE_KEY = "streak_freeze";
const STREAK_FREEZE_PRICE = 80;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = buySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Món phụ kiện không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const state = await getUserMascotState(admin, user.id, user.email);

    // Vật phẩm đặc biệt: Khiên giữ chuỗi (80 Xu, tối đa 3 khiên bản Thường / 6 khiên bản Pro)
    if (parsed.data.item_key === STREAK_FREEZE_KEY) {
      const maxFreezes = state.max_streak_freezes;
      if (state.streak_freezes >= maxFreezes) {
        return NextResponse.json(
          { error: `Bạn đang giữ tối đa ${maxFreezes} Khiên giữ chuỗi rồi!` },
          { status: 400 }
        );
      }
      if (state.ting_coins < STREAK_FREEZE_PRICE) {
        return NextResponse.json(
          {
            error: `Cần thêm ${STREAK_FREEZE_PRICE - state.ting_coins} Điểm Ting nữa để đổi Khiên giữ chuỗi nhé!`,
          },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      const { data: updated, error: shieldErr } = await admin
        .from("profiles")
        .update({
          ting_coins: state.ting_coins - STREAK_FREEZE_PRICE,
          streak_freezes: state.streak_freezes + 1,
          updated_at: nowIso,
        })
        .eq("id", user.id)
        .gte("ting_coins", STREAK_FREEZE_PRICE)
        .select("id")
        .maybeSingle();

      if (shieldErr || !updated) {
        return NextResponse.json(
          { error: "Số dư Điểm Ting không đủ, vui lòng thử lại." },
          { status: 400 }
        );
      }

      const nextState = await getUserMascotState(admin, user.id, user.email);
      return NextResponse.json({
        ok: true,
        item_key: STREAK_FREEZE_KEY,
        ...nextState,
        message: `Đã mua thêm 1 Khiên giữ chuỗi! (Hiện có ${nextState.streak_freezes}/${maxFreezes})`,
      });
    }

    const item = getMascotItem(parsed.data.item_key);
    if (!item) {
      return NextResponse.json(
        { error: "Không tìm thấy phụ kiện này trong cửa hàng." },
        { status: 404 }
      );
    }

    // Bộ phụ kiện Hoàng gia mở khóa sẵn cho Pro, chặn mềm nếu là bản Thường
    if (item.proExclusive && !state.is_pro) {
      return NextResponse.json(buildProLimitReachedBody("royal_outfit"), {
        status: 403,
      });
    }

    // Đã sở hữu (hoặc miễn phí cho Pro) -> mặc luôn, không trừ Xu
    if (isMascotItemOwned(item.key, state.inventory, state.is_pro)) {
      await admin
        .from("profiles")
        .update(buildEquipPatch(item.slot, item.key))
        .eq("id", user.id);

      const nextState = await getUserMascotState(admin, user.id, user.email);
      return NextResponse.json({
        ok: true,
        already_owned: true,
        item_key: item.key,
        ...nextState,
      });
    }

    if (state.ting_coins < item.price) {
      return NextResponse.json(
        {
          error: `Cần thêm ${item.price - state.ting_coins} Điểm Ting nữa! Ghi chi tiêu hoặc đút heo để tích điểm nha.`,
        },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const nextCoins = state.ting_coins - item.price;

    // Trừ Xu an toàn kèm điều kiện >= price và mặc ngay món vừa mua
    const { data: updatedProfile, error: deductErr } = await admin
      .from("profiles")
      .update(
        buildEquipPatch(item.slot, item.key, {
          ting_coins: nextCoins,
          updated_at: nowIso,
        })
      )
      .eq("id", user.id)
      .gte("ting_coins", item.price)
      .select("id, ting_coins")
      .maybeSingle();

    if (deductErr || !updatedProfile) {
      return NextResponse.json(
        { error: "Số dư Điểm Ting không đủ, vui lòng thử lại." },
        { status: 400 }
      );
    }

    const { error: invErr } = await admin.from("mascot_inventory").insert({
      user_id: user.id,
      item_key: item.key,
      purchased_at: nowIso,
    });

    if (invErr && invErr.code !== "23505") {
      // Hoàn Xu nếu lỗi lưu kho đồ
      await admin
        .from("profiles")
        .update({ ting_coins: state.ting_coins, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      return NextResponse.json(
        { error: `Không thể lưu món đồ: ${invErr.message}` },
        { status: 500 }
      );
    }

    const nextState = await getUserMascotState(admin, user.id, user.email);
    return NextResponse.json({
      ok: true,
      item_key: item.key,
      ...nextState,
      message: `Bé Ví đã có "${item.name}" mới rồi!`,
    });
  } catch (err) {
    console.error("[POST /api/mascot/buy] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi mua phụ kiện." },
      { status: 500 }
    );
  }
}
