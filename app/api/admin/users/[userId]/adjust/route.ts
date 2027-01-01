import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  computeNextProExpiry,
  formatProExpiryDateVn,
} from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const adjustSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("pro_days"),
    days: z.coerce.number().int().min(1).max(36500),
  }),
  z.object({
    action: z.literal("pro_revoke"),
  }),
  z.object({
    action: z.literal("add_coins"),
    delta: z.coerce.number().int().min(-100000).max(100000),
  }),
  z.object({
    action: z.literal("set_coins"),
    value: z.coerce.number().int().min(0).max(1000000),
  }),
  z.object({
    action: z.literal("add_freezes"),
    delta: z.coerce.number().int().min(-20).max(50),
  }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền điều chỉnh tài khoản người dùng." },
      { status: auth.status }
    );
  }

  const { userId } = await context.params;
  if (!uuidSchema.safeParse(userId).success) {
    return NextResponse.json(
      { error: "ID người dùng không hợp lệ." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = adjustSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dữ liệu điều chỉnh không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("profiles")
      .select("plan, pro_expires_at, ting_coins, streak_freezes")
      .eq("id", userId)
      .maybeSingle();

    const now = new Date();
    const nowIso = now.toISOString();
    const payload = parsed.data;
    const upsertRow: Database["public"]["Tables"]["profiles"]["Insert"] = {
      id: userId,
      updated_at: nowIso,
    };

    let message = "Đã cập nhật tài khoản thành công!";
    let nextProExpiresAt = existing?.pro_expires_at ?? null;
    let nextPlan = existing?.plan ?? "free";
    let nextCoins = Number(existing?.ting_coins ?? 50);
    let nextFreezes = Number(existing?.streak_freezes ?? 1);

    if (payload.action === "pro_days") {
      nextPlan = "pro";
      nextProExpiresAt = computeNextProExpiry(
        existing?.pro_expires_at,
        payload.days,
        now
      );
      upsertRow.plan = "pro";
      upsertRow.pro_expires_at = nextProExpiresAt;
      message =
        payload.days >= 30000
          ? "Đã kích hoạt TingVí Pro Trọn đời!"
          : `Đã cộng +${payload.days} ngày Pro (hạn ${formatProExpiryDateVn(nextProExpiresAt)})!`;
    } else if (payload.action === "pro_revoke") {
      nextPlan = "free";
      nextProExpiresAt = null;
      upsertRow.plan = "free";
      upsertRow.pro_expires_at = null;
      message = "Đã hủy gói Pro và chuyển về Miễn phí.";
    } else if (payload.action === "add_coins") {
      nextCoins = Math.max(0, nextCoins + payload.delta);
      upsertRow.ting_coins = nextCoins;
      message =
        payload.delta >= 0
          ? `Đã tặng +${payload.delta} Điểm Ting (tổng ${nextCoins} điểm)!`
          : `Đã điều chỉnh ${payload.delta} Điểm Ting (còn ${nextCoins} điểm).`;
    } else if (payload.action === "set_coins") {
      nextCoins = Math.max(0, payload.value);
      upsertRow.ting_coins = nextCoins;
      message = `Đã đặt số Điểm Ting thành ${nextCoins} điểm!`;
    } else if (payload.action === "add_freezes") {
      nextFreezes = Math.max(0, Math.min(99, nextFreezes + payload.delta));
      upsertRow.streak_freezes = nextFreezes;
      message = `Đã tặng +${payload.delta} Khiên giữ chuỗi (tổng ${nextFreezes} khiên)!`;
    }

    const { error } = await admin
      .from("profiles")
      .upsert(upsertRow, { onConflict: "id" });

    if (error) {
      return NextResponse.json(
        { error: `Không thể lưu thay đổi: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      userId,
      plan: nextPlan,
      is_pro: nextPlan === "pro" && Boolean(nextProExpiresAt),
      pro_expires_at: nextProExpiresAt,
      ting_coins: nextCoins,
      streak_freezes: nextFreezes,
      message,
    });
  } catch (err) {
    console.error("[POST /api/admin/users/[userId]/adjust] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi điều chỉnh tài khoản." },
      { status: 500 }
    );
  }
}
