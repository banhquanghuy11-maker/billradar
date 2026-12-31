import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { sendProApprovedUserEmail } from "@/lib/notifications/email";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  computeNextProExpiry,
  formatProExpiryDateVn,
  getProPlan,
} from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.status === 401
            ? "Vui lòng đăng nhập."
            : "Bạn không có quyền duyệt đơn TingVí Pro.",
      },
      { status: auth.status }
    );
  }

  try {
    const { id: orderId } = await context.params;
    if (!uuidSchema.safeParse(orderId).success) {
      return NextResponse.json(
        { error: "Mã đơn không hợp lệ." },
        { status: 400 }
      );
    }

    let adminNote: string | null = null;
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        const parsed = JSON.parse(text) as { note?: unknown };
        if (typeof parsed.note === "string" && parsed.note.trim().length > 0) {
          adminNote = parsed.note.trim().slice(0, 240);
        }
      }
    } catch {
      // Cho phép body trống
    }

    const admin = createAdminClient();
    const { data: order, error: fetchError } = await admin
      .from("pro_orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: `Không thể tra cứu đơn: ${fetchError.message}` },
        { status: 500 }
      );
    }

    if (!order) {
      return NextResponse.json(
        { error: "Không tìm thấy đơn nâng cấp Pro." },
        { status: 404 }
      );
    }

    if (order.status === "approved") {
      return NextResponse.json({
        ok: true,
        alreadyApproved: true,
        message: "Đơn này đã được duyệt trước đó rồi.",
      });
    }

    const plan = getProPlan(order.plan_code);
    const durationDays = plan?.durationDays ?? 30;
    const planName = plan?.name ?? order.plan_code;

    // Tải hạn Pro hiện tại & email người mua
    const [profileRes, authUserRes] = await Promise.all([
      admin
        .from("profiles")
        .select("id, display_name, full_name, plan, pro_expires_at")
        .eq("id", order.user_id)
        .maybeSingle(),
      admin.auth.admin.getUserById(order.user_id),
    ]);

    const now = new Date();
    const nowIso = now.toISOString();
    const nextExpiryIso = computeNextProExpiry(
      profileRes.data?.pro_expires_at,
      durationDays,
      now
    );

    // 1. Nâng cấp tài khoản user trong bảng profiles
    const { error: profileUpdateError } = await admin.from("profiles").upsert(
      {
        id: order.user_id,
        plan: "pro",
        pro_expires_at: nextExpiryIso,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    );

    if (profileUpdateError) {
      console.error(
        "[POST /api/admin/pro-orders/[id]/approve] Update profile error:",
        profileUpdateError
      );
      return NextResponse.json(
        {
          error: `Không thể nâng cấp profiles: ${profileUpdateError.message}`,
        },
        { status: 500 }
      );
    }

    // 2. Cập nhật trạng thái đơn sang approved
    const { data: updatedOrder, error: orderUpdateError } = await admin
      .from("pro_orders")
      .update({
        status: "approved",
        approved_at: nowIso,
        admin_note: adminNote ?? order.admin_note,
        updated_at: nowIso,
      })
      .eq("id", order.id)
      .select("*")
      .single();

    if (orderUpdateError) {
      return NextResponse.json(
        {
          error: `Đã nâng cấp Pro nhưng lỗi cập nhật đơn: ${orderUpdateError.message}`,
        },
        { status: 500 }
      );
    }

    // 3. Gửi email chúc mừng tới người mua qua Gmail SMTP
    const buyerEmail = authUserRes.data.user?.email ?? null;
    const buyerName =
      profileRes.data?.display_name?.trim() ||
      profileRes.data?.full_name?.trim() ||
      (typeof authUserRes.data.user?.user_metadata?.full_name === "string"
        ? authUserRes.data.user.user_metadata.full_name.trim()
        : null);

    let emailSent = false;
    if (buyerEmail) {
      const mailRes = await sendProApprovedUserEmail({
        to: buyerEmail,
        fullName: buyerName,
        planName,
        expiresAtLabel: formatProExpiryDateVn(nextExpiryIso),
        transferCode: order.transfer_code,
      });
      emailSent = mailRes.ok;
      if (!mailRes.ok) {
        console.warn(
          "[POST /api/admin/pro-orders/[id]/approve] Gửi email chúc mừng thất bại:",
          mailRes.message
        );
      }
    }

    return NextResponse.json({
      ok: true,
      order: updatedOrder,
      proExpiresAt: nextExpiryIso,
      emailSent,
      message: `Đã duyệt đơn ${order.transfer_code} và kích hoạt ${planName} (hạn đến ${formatProExpiryDateVn(nextExpiryIso)})!`,
    });
  } catch (err) {
    console.error("[POST /api/admin/pro-orders/[id]/approve] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi duyệt đơn TingVí Pro.",
      },
      { status: 500 }
    );
  }
}
