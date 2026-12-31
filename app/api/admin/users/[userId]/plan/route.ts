import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  computeNextProExpiry,
  formatProExpiryDateVn,
} from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateUserPlanSchema = z.object({
  plan: z.enum(["pro", "free"]),
  durationDays: z.coerce.number().int().min(1).max(3650).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.status === 401
            ? "Vui lòng đăng nhập."
            : "Bạn không có quyền thay đổi gói người dùng.",
      },
      { status: auth.status }
    );
  }

  const { userId } = await context.params;
  const parsedId = uuidSchema.safeParse(userId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "ID người dùng không hợp lệ." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsedBody = updateUserPlanSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Dữ liệu gói không hợp lệ (chọn 'pro' hoặc 'free')." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminClient();
    const targetPlan = parsedBody.data.plan;
    const now = new Date();
    const nowIso = now.toISOString();

    let nextExpiry: string | null = null;
    if (targetPlan === "pro") {
      const { data: existing } = await admin
        .from("profiles")
        .select("pro_expires_at")
        .eq("id", parsedId.data)
        .maybeSingle();

      const durationDays = parsedBody.data.durationDays ?? 365;
      nextExpiry = computeNextProExpiry(
        existing?.pro_expires_at,
        durationDays,
        now
      );
    }

    const { error } = await admin.from("profiles").upsert(
      {
        id: parsedId.data,
        plan: targetPlan,
        pro_expires_at: nextExpiry,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    );

    if (error) {
      return NextResponse.json(
        { error: `Không thể cập nhật gói người dùng: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      userId: parsedId.data,
      plan: targetPlan,
      isPro: targetPlan === "pro",
      proExpiresAt: nextExpiry,
      message:
        targetPlan === "pro"
          ? `Đã bật TingVí Pro (hạn ${formatProExpiryDateVn(nextExpiry)})!`
          : "Đã chuyển người dùng về gói Free.",
    });
  } catch (err) {
    console.error("[POST /api/admin/users/[userId]/plan] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Lỗi cập nhật gói người dùng.",
      },
      { status: 500 }
    );
  }
}
