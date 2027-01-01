import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserMascotState } from "@/lib/coins/server";
import { getMascotItem, isMascotItemOwned } from "@/src/lib/mascot-items";
import { buildProLimitReachedBody } from "@/src/lib/pro-entitlements";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const equipSchema = z.object({
  slot: z.enum(["hat", "eyewear", "accessory"]),
  item_key: z.string().trim().min(1).max(60).nullable(),
});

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
    const parsed = equipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin trang bị chưa hợp lệ." },
        { status: 400 }
      );
    }

    const { slot, item_key } = parsed.data;
    const admin = createAdminClient();
    const state = await getUserMascotState(admin, user.id, user.email);

    if (item_key !== null) {
      const def = getMascotItem(item_key);
      if (!def || def.slot !== slot) {
        return NextResponse.json(
          { error: "Phụ kiện không khớp ngăn trang bị." },
          { status: 400 }
        );
      }
      if (!isMascotItemOwned(item_key, state.inventory, state.is_pro)) {
        if (def.proExclusive) {
          return NextResponse.json(buildProLimitReachedBody("royal_outfit"), {
            status: 403,
          });
        }
        return NextResponse.json(
          { error: "Bạn chưa sở hữu phụ kiện này." },
          { status: 403 }
        );
      }
    }

    const patch: Database["public"]["Tables"]["profiles"]["Update"] = {
      updated_at: new Date().toISOString(),
    };
    if (slot === "hat") patch.equipped_hat = item_key;
    else if (slot === "eyewear") patch.equipped_eyewear = item_key;
    else patch.equipped_accessory = item_key;

    const { error } = await admin
      .from("profiles")
      .update(patch)
      .eq("id", user.id);

    if (error) {
      return NextResponse.json(
        { error: `Không thể lưu trang phục: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      equipped: {
        ...state.equipped,
        [slot]: item_key,
      },
    });
  } catch (err) {
    console.error("[POST /api/mascot/equip] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi đổi đồ Bé Ví." },
      { status: 500 }
    );
  }
}
