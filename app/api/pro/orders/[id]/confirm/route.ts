import { NextResponse } from "next/server";
import { getEmailAppUrl } from "@/lib/app-url";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendProOrderAdminNotificationEmail } from "@/lib/notifications/email";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import { signAdminOrderToken } from "@/src/lib/admin-action-token";
import {
  buildProPaymentVietQRUrl,
  getProPaymentConfig,
} from "@/src/lib/payment-config";
import {
  getProPlan,
  normalizeProOrderStatus,
  type ProOrderDTO,
} from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONFIRM_LIMIT = 5;
const CONFIRM_WINDOW_MS = 15 * 60 * 1000; // 15 phút chống spam email

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: orderId } = await context.params;
    if (!uuidSchema.safeParse(orderId).success) {
      return NextResponse.json(
        { error: "Mã đơn thanh toán không hợp lệ." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const rate = checkUserAndIpRateLimit({
      namespace: "pro_order_confirm",
      userId: user.id,
      request,
      limit: CONFIRM_LIMIT,
      windowMs: CONFIRM_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: RATE_LIMIT_MESSAGE_VI,
          retry_after_seconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    let userNote: string | null = null;
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        const parsed = JSON.parse(text) as { note?: unknown };
        if (typeof parsed.note === "string" && parsed.note.trim().length > 0) {
          userNote = parsed.note.trim().slice(0, 200);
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
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: `Không thể tra cứu đơn thanh toán: ${fetchError.message}` },
        { status: 500 }
      );
    }

    if (!order) {
      return NextResponse.json(
        { error: "Không tìm thấy đơn thanh toán của bạn." },
        { status: 404 }
      );
    }

    if (order.status === "rejected") {
      return NextResponse.json(
        {
          error:
            "Đơn này đã bị từ chối. Vui lòng tạo đơn thanh toán mới để nhận mã chuyển khoản mới.",
        },
        { status: 400 }
      );
    }

    const plan = getProPlan(order.plan_code);
    const paymentConfig = getProPaymentConfig();

    if (order.status === "approved") {
      const dto: ProOrderDTO = {
        id: order.id,
        user_id: order.user_id,
        plan_code: plan?.code ?? "pro_year",
        plan_name: plan?.name ?? order.plan_code,
        amount: Number(order.amount),
        transfer_code: order.transfer_code,
        status: "approved",
        user_note: order.user_note,
        admin_note: order.admin_note,
        approved_at: order.approved_at,
        created_at: order.created_at,
        updated_at: order.updated_at,
        qr_url: buildProPaymentVietQRUrl({
          amount: Number(order.amount),
          transferCode: order.transfer_code,
          config: paymentConfig,
        }),
      };
      return NextResponse.json({
        ok: true,
        alreadyApproved: true,
        order: dto,
        message: "Đơn của bạn đã được kích hoạt TingVí Pro rồi!",
      });
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateError } = await admin
      .from("pro_orders")
      .update({
        status: "confirmed_by_user",
        user_note: userNote ?? order.user_note,
        updated_at: nowIso,
      })
      .eq("id", order.id)
      .select("*")
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        {
          error: updateError?.message
            ? `Không thể cập nhật trạng thái đơn: ${updateError.message}`
            : "Không thể xác nhận chuyển khoản lúc này.",
        },
        { status: 500 }
      );
    }

    // Lấy tên hiển thị người mua để gửi email báo Admin
    const { data: profile } = await admin
      .from("profiles")
      .select("display_name, full_name")
      .eq("id", user.id)
      .maybeSingle();

    const buyerName =
      profile?.display_name?.trim() ||
      profile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : null);

    // Sinh 2 link Duyệt / Từ chối nhanh có chữ ký HMAC-SHA256 (hiệu lực 72 giờ)
    let approveUrl: string | null = null;
    let rejectUrl: string | null = null;
    try {
      const baseUrl = getEmailAppUrl();
      const approveToken = signAdminOrderToken({
        orderId: updated.id,
        action: "approve",
      });
      const rejectToken = signAdminOrderToken({
        orderId: updated.id,
        action: "reject",
      });
      approveUrl = `${baseUrl}/pro/quick-action?token=${encodeURIComponent(approveToken)}`;
      rejectUrl = `${baseUrl}/pro/quick-action?token=${encodeURIComponent(rejectToken)}`;
    } catch (signErr) {
      console.warn(
        "[POST /api/pro/orders/[id]/confirm] Không thể ký link Duyệt nhanh (thiếu ADMIN_ACTION_SECRET / CRON_SECRET):",
        signErr instanceof Error ? signErr.message : signErr
      );
    }

    // Gửi email thông báo cho Admin qua Gmail SMTP (không làm hỏng luồng nếu SMTP chưa cấu hình)
    const mailResult = await sendProOrderAdminNotificationEmail({
      orderId: updated.id,
      planName: plan?.name ?? updated.plan_code,
      amount: Number(updated.amount),
      transferCode: updated.transfer_code,
      buyerName,
      buyerEmail: user.email ?? "khong-ro@tingvi.app",
      approveUrl,
      rejectUrl,
    });

    if (!mailResult.ok) {
      console.warn(
        "[POST /api/pro/orders/[id]/confirm] Không thể gửi email báo Admin:",
        mailResult.message
      );
    }

    const orderDto: ProOrderDTO = {
      id: updated.id,
      user_id: updated.user_id,
      plan_code: plan?.code ?? "pro_year",
      plan_name: plan?.name ?? updated.plan_code,
      amount: Number(updated.amount),
      transfer_code: updated.transfer_code,
      status: normalizeProOrderStatus(updated.status),
      user_note: updated.user_note,
      admin_note: updated.admin_note,
      approved_at: updated.approved_at,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
      qr_url: buildProPaymentVietQRUrl({
        amount: Number(updated.amount),
        transferCode: updated.transfer_code,
        config: paymentConfig,
      }),
    };

    return NextResponse.json({
      ok: true,
      order: orderDto,
      adminNotified: mailResult.ok,
      message:
        "Đang xác nhận giao dịch — TingVí sẽ kích hoạt Pro ngay khi nhận được chuyển khoản!",
    });
  } catch (err) {
    console.error("[POST /api/pro/orders/[id]/confirm] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi xác nhận chuyển khoản.",
      },
      { status: 500 }
    );
  }
}
