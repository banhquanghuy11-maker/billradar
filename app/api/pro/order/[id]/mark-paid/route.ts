import { NextResponse } from "next/server";
import { getEmailAppUrl } from "@/lib/app-url";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { scheduleAdminEssential } from "@/lib/notifications/admin-alerts";
import { formatProOrderRow } from "@/lib/pro/voucher-server";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import { signAdminOrderToken } from "@/src/lib/admin-action-token";
import { getProPaymentConfig } from "@/src/lib/payment-config";
import {
  evaluateProGraceActivation,
  PRO_GRACE_CONFIRM_MESSAGE,
} from "@/src/lib/pro-grace";
import { resolveOrderPlan } from "@/src/lib/pro-plans";
import { isUserPro } from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";
import { formatVND } from "@/src/lib/billing-date";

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

    const plan = resolveOrderPlan({
      plan_type: order.plan_type,
      plan_code: order.plan_code,
    });
    const paymentConfig = getProPaymentConfig();

    if (order.status === "approved") {
      return NextResponse.json({
        ok: true,
        alreadyApproved: true,
        order: formatProOrderRow(order, paymentConfig),
        message: "Đơn của bạn đã được kích hoạt TingVí Pro rồi!",
      });
    }

    const shouldNotifyAdmin =
      order.status !== "confirmed_by_user" && !order.user_marked_paid_at;
    const nowIso = new Date().toISOString();
    const { data: updated, error: updateError } = await admin
      .from("pro_orders")
      .update({
        status: "confirmed_by_user",
        user_marked_paid_at: order.user_marked_paid_at ?? nowIso,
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

    const { data: profile } = await admin
      .from("profiles")
      .select("display_name, full_name, plan, pro_expires_at, pro_grace_used")
      .eq("id", user.id)
      .maybeSingle();

    const isCurrentlyPro = isUserPro(
      {
        plan: profile?.plan,
        pro_expires_at: profile?.pro_expires_at,
      },
      user.email
    );

    const graceDecision = evaluateProGraceActivation({
      isCurrentlyPro,
      proGraceUsed: Boolean(profile?.pro_grace_used),
      now: new Date(nowIso),
    });

    let graceActivated = false;
    let graceExpiresAt: string | null = null;
    if (graceDecision.grantGrace && graceDecision.graceExpiresAt) {
      const { error: graceErr } = await admin.from("profiles").upsert(
        {
          id: user.id,
          plan: "pro",
          pro_expires_at: graceDecision.graceExpiresAt,
          pro_grace_used: true,
          updated_at: nowIso,
        },
        { onConflict: "id" }
      );
      if (!graceErr) {
        graceActivated = true;
        graceExpiresAt = graceDecision.graceExpiresAt;
      }
    }

    const buyerName =
      profile?.display_name?.trim() ||
      profile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : null);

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
        "[POST /api/pro/order/[id]/mark-paid] Không thể ký link Duyệt nhanh:",
        signErr instanceof Error ? signErr.message : signErr
      );
    }

    if (shouldNotifyAdmin) {
      const buyerEmail = user.email ?? "khong-ro@tingvi.app";
      scheduleAdminEssential({
        event: "pro_order_paid",
        title: `💰 Đơn Pro mới cần đối chiếu (${plan.name} · ${formatVND(Number(updated.amount))})`,
        body: `Email: ${buyerEmail}\nMã đơn: ${updated.id}\nTrạng thái: Chờ Admin đối chiếu; Pro đang mở tạm 24 giờ.`,
        adminPath: "/admin",
        proOrderEmail: {
          orderId: updated.id,
          planName: plan.name,
          amount: Number(updated.amount),
          transferCode: updated.transfer_code,
          buyerName,
          buyerEmail,
          approveUrl,
          rejectUrl,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      order: formatProOrderRow(updated, paymentConfig),
      adminNotificationQueued: shouldNotifyAdmin,
      graceActivated,
      pro_expires_at: graceExpiresAt,
      message: graceActivated
        ? PRO_GRACE_CONFIRM_MESSAGE
        : "Đã gửi yêu cầu xác nhận tới Admin — Admin sẽ đối chiếu và kích hoạt trong khung giờ 8h–22h.",
    });
  } catch (err) {
    console.error("[POST /api/pro/order/[id]/mark-paid] Error:", err);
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
