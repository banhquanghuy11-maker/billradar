import { createAdminClient } from "@/lib/supabase/admin";
import { sendGroupPushTargets } from "@/lib/groups/notify";
import { createInAppNotification } from "@/lib/notifications/in-app";
import { sendProApprovedUserEmail } from "@/lib/notifications/email";
import { recordVoucherRedemption } from "@/lib/pro/voucher-server";
import {
  PRO_GRACE_HOURS,
  shouldRevokeProGraceOnReject,
} from "@/src/lib/pro-grace";
import {
  isLifetimeProExpiry,
  resolveOrderPlan,
} from "@/src/lib/pro-plans";
import {
  computeNextProExpiry,
  formatProExpiryDateVn,
} from "@/src/lib/subscription";
import type { Database } from "@/types/database";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;
type ProOrderRow = Database["public"]["Tables"]["pro_orders"]["Row"];

const PROCESSABLE_STATUSES = ["pending", "confirmed_by_user"];

export const DEFAULT_REJECT_NOTE = "Chưa nhận được chuyển khoản";

export type ProOrderActionResult =
  | {
      ok: true;
      action: "approve";
      order: ProOrderRow;
      planName: string;
      proExpiresAt: string;
      emailSent: boolean;
      message: string;
    }
  | {
      ok: true;
      action: "reject";
      order: ProOrderRow;
      message: string;
    }
  | {
      ok: false;
      code: "not_found" | "already_processed" | "db_error";
      status: number;
      order?: ProOrderRow | null;
      message: string;
    };

async function loadOrder(
  admin: AdminSupabaseClient,
  orderId: string
): Promise<ProOrderRow | null> {
  const { data } = await admin
    .from("pro_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  return data ?? null;
}

async function buildNotProcessableResult(
  admin: AdminSupabaseClient,
  orderId: string
): Promise<ProOrderActionResult> {
  const current = await loadOrder(admin, orderId);
  if (!current) {
    return {
      ok: false,
      code: "not_found",
      status: 404,
      order: null,
      message: "Không tìm thấy đơn nâng cấp TingVí Pro.",
    };
  }
  return {
    ok: false,
    code: "already_processed",
    status: 409,
    order: current,
    message:
      current.status === "approved"
        ? "Đơn này đã được duyệt kích hoạt Pro trước đó rồi."
        : current.status === "rejected"
          ? "Đơn này đã bị từ chối trước đó rồi."
          : "Đơn này đã được xử lý trước đó.",
  };
}

/**
 * Duyệt đơn TingVí Pro (dùng chung cho /admin và Duyệt nhanh từ Gmail).
 * UPDATE nguyên tử chỉ khi status đang là pending / confirmed_by_user — mỗi đơn chỉ được duyệt đúng 1 lần.
 */
export async function approveProOrder(
  admin: AdminSupabaseClient,
  orderId: string,
  options: { note?: string | null; now?: Date } = {}
): Promise<ProOrderActionResult> {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();

  const { data: claimedRows, error: claimError } = await admin
    .from("pro_orders")
    .update({
      status: "approved",
      approved_at: nowIso,
      admin_note: options.note?.trim() || null,
      updated_at: nowIso,
    })
    .eq("id", orderId)
    .in("status", PROCESSABLE_STATUSES)
    .select("*");

  if (claimError) {
    return {
      ok: false,
      code: "db_error",
      status: 500,
      message: `Không thể cập nhật đơn: ${claimError.message}`,
    };
  }

  const order = claimedRows?.[0];
  if (!order) {
    return buildNotProcessableResult(admin, orderId);
  }

  const plan = resolveOrderPlan({
    plan_type: order.plan_type,
    plan_code: order.plan_code,
  });
  const durationDays = plan.durationDays;
  const planName = plan.name;

  const [profileRes, authUserRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, display_name, full_name, pro_expires_at, pro_grace_used")
      .eq("id", order.user_id)
      .maybeSingle(),
    admin.auth.admin.getUserById(order.user_id),
  ]);

  // Nếu hạn hiện tại chỉ là Pro tạm 24h mới mở từ đơn này -> tính chuẩn thời hạn gói từ now()
  const existingExpMs = profileRes.data?.pro_expires_at
    ? Date.parse(profileRes.data.pro_expires_at)
    : NaN;
  const isOnlyGraceWindow =
    Boolean(profileRes.data?.pro_grace_used) &&
    Number.isFinite(existingExpMs) &&
    existingExpMs <= now.getTime() + (PRO_GRACE_HOURS + 1) * 60 * 60 * 1000;

  const nextExpiryIso = computeNextProExpiry(
    isOnlyGraceWindow ? null : profileRes.data?.pro_expires_at,
    durationDays,
    now
  );

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: order.user_id,
      plan: "pro",
      pro_expires_at: nextExpiryIso,
      updated_at: nowIso,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    // Hoàn tác trạng thái đơn để Admin có thể duyệt lại
    await admin
      .from("pro_orders")
      .update({
        status: "confirmed_by_user",
        approved_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    return {
      ok: false,
      code: "db_error",
      status: 500,
      message: `Không thể nâng cấp tài khoản Pro: ${profileError.message}`,
    };
  }

  // Nếu đơn có dùng mã ưu đãi -> ghi nhận redemption & tăng used_count (không làm hỏng duyệt đơn)
  if (order.voucher_code) {
    try {
      await recordVoucherRedemption(admin, {
        voucherCode: order.voucher_code,
        userId: order.user_id,
        orderId: order.id,
      });
    } catch (voucherErr) {
      console.warn(
        "[pro-order-service] Ghi nhận lượt dùng mã ưu đãi thất bại:",
        voucherErr
      );
    }
  }

  const expiryDisplay = isLifetimeProExpiry(nextExpiryIso, now)
    ? "Trọn đời (Dùng mãi mãi)"
    : formatProExpiryDateVn(nextExpiryIso);

  let emailSent = false;
  try {
    const buyerEmail = authUserRes.data.user?.email ?? null;
    if (buyerEmail) {
      const buyerName =
        profileRes.data?.display_name?.trim() ||
        profileRes.data?.full_name?.trim() ||
        (typeof authUserRes.data.user?.user_metadata?.full_name === "string"
          ? authUserRes.data.user.user_metadata.full_name.trim()
          : null);

      const mailRes = await sendProApprovedUserEmail({
        to: buyerEmail,
        fullName: buyerName,
        planName,
        expiresAtLabel: expiryDisplay,
        transferCode: order.transfer_code,
      });
      emailSent = mailRes.ok;
      if (!mailRes.ok) {
        console.warn("[pro-order-service] Gửi email chúc mừng thất bại:", mailRes.message);
      }
    }
  } catch (mailErr) {
    console.warn("[pro-order-service] Lỗi gửi email chúc mừng:", mailErr);
  }

  // Gửi thêm thông báo trong app & Web Push chúc mừng mở thẳng trang /pro
  try {
    const title = "👑 TingVí Pro đã kích hoạt!";
    const body = `Đơn ${order.transfer_code} đã duyệt · ${planName} (${expiryDisplay}). Chạm để xem ngay!`;
    await Promise.allSettled([
      createInAppNotification(admin, {
        userId: order.user_id,
        type: "pro_approved",
        title,
        body,
        actionUrl: "/pro",
        sendPush: false,
      }),
      sendGroupPushTargets([
        {
          userId: order.user_id,
          title,
          body,
          url: "/pro",
          tag: `tingvi-pro-approved-${order.id}`,
        },
      ]),
    ]);
  } catch (pushErr) {
    console.warn("[pro-order-service] Gửi Web Push kích hoạt Pro thất bại:", pushErr);
  }

  return {
    ok: true,
    action: "approve",
    order,
    planName,
    proExpiresAt: nextExpiryIso,
    emailSent,
    message: `Đã duyệt đơn ${order.transfer_code} và kích hoạt ${planName} (${expiryDisplay})!`,
  };
}

/**
 * Từ chối đơn TingVí Pro (dùng chung cho /admin và Duyệt nhanh từ Gmail).
 */
export async function rejectProOrder(
  admin: AdminSupabaseClient,
  orderId: string,
  options: { note?: string | null; now?: Date } = {}
): Promise<ProOrderActionResult> {
  const nowIso = (options.now ?? new Date()).toISOString();
  const note = options.note?.trim().slice(0, 240) || DEFAULT_REJECT_NOTE;

  const { data: rows, error } = await admin
    .from("pro_orders")
    .update({
      status: "rejected",
      admin_note: note,
      updated_at: nowIso,
    })
    .eq("id", orderId)
    .in("status", PROCESSABLE_STATUSES)
    .select("*");

  if (error) {
    return {
      ok: false,
      code: "db_error",
      status: 500,
      message: `Không thể từ chối đơn: ${error.message}`,
    };
  }

  const order = rows?.[0];
  if (!order) {
    return buildNotProcessableResult(admin, orderId);
  }

  // Nếu người dùng đang hưởng Pro tạm 24h từ đơn này -> lập tức thu hồi về gói Free
  let graceRevoked = false;
  try {
    const [profileRes, otherApprovedRes] = await Promise.all([
      admin
        .from("profiles")
        .select("plan, pro_expires_at, pro_grace_used")
        .eq("id", order.user_id)
        .maybeSingle(),
      admin
        .from("pro_orders")
        .select("id", { count: "exact", head: true })
        .eq("user_id", order.user_id)
        .eq("status", "approved")
        .neq("id", order.id),
    ]);

    const shouldRevoke = shouldRevokeProGraceOnReject({
      currentPlan: profileRes.data?.plan,
      currentProExpiresAt: profileRes.data?.pro_expires_at,
      proGraceUsed: profileRes.data?.pro_grace_used,
      orderMarkedPaidAt: order.user_marked_paid_at,
      hasOtherApprovedProOrder: Number(otherApprovedRes.count ?? 0) > 0,
      now: options.now ?? new Date(),
    });

    if (shouldRevoke) {
      const { error: revokeErr } = await admin
        .from("profiles")
        .update({
          plan: "free",
          pro_expires_at: null,
          updated_at: nowIso,
        })
        .eq("id", order.user_id);
      if (!revokeErr) {
        graceRevoked = true;
      }
    }

    const title = "Đơn nâng cấp TingVí Pro chưa được duyệt";
    const body = graceRevoked
      ? `Đơn ${order.transfer_code} bị từ chối (${note}). Trạng thái Pro tạm 24h đã được thu hồi về gói Miễn phí.`
      : `Đơn ${order.transfer_code} chưa khớp chuyển khoản (${note}). Bạn vui lòng kiểm tra lại nhé.`;

    await Promise.allSettled([
      createInAppNotification(admin, {
        userId: order.user_id,
        type: "pro_rejected",
        title,
        body,
        actionUrl: "/pro",
        sendPush: false,
      }),
      sendGroupPushTargets([
        {
          userId: order.user_id,
          title,
          body,
          url: "/pro",
          tag: `tingvi-pro-rejected-${order.id}`,
        },
      ]),
    ]);
  } catch (revokeErr) {
    console.warn("[pro-order-service] Lỗi kiểm tra thu hồi Pro tạm:", revokeErr);
  }

  return {
    ok: true,
    action: "reject",
    order,
    message: graceRevoked
      ? `Đã từ chối đơn ${order.transfer_code} và thu hồi Pro tạm 24h về gói Free.`
      : `Đã từ chối đơn ${order.transfer_code}.`,
  };
}
