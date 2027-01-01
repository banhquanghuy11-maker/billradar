import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildProPaymentVietQRUrl,
  getProPaymentConfig,
  type ProPaymentAccountConfig,
} from "@/src/lib/payment-config";
import { resolveOrderPlan } from "@/src/lib/pro-plans";
import {
  calculateVoucherDiscount,
  normalizeVoucherCode,
  validateVoucherRecord,
  type ProVoucherRecord,
  type VoucherPricingResult,
} from "@/src/lib/pro-voucher";
import {
  normalizeProOrderStatus,
  type ProOrderDTO,
} from "@/src/lib/subscription";
import type { Database } from "@/types/database";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;
type ProOrderRow = Database["public"]["Tables"]["pro_orders"]["Row"];

export interface ServerVoucherCheckResult {
  valid: boolean;
  message: string;
  voucher?: ProVoucherRecord;
  pricing?: VoucherPricingResult;
}

/**
 * Tra cứu mã ưu đãi trong `pro_vouchers`, kiểm tra đã sử dụng bởi user trong `pro_voucher_redemptions`,
 * và tính giá sau giảm chuẩn trên server.
 */
export async function lookupAndValidateVoucherForUser(
  admin: AdminSupabaseClient,
  userId: string,
  rawCode: string | null | undefined,
  planPrice: number
): Promise<ServerVoucherCheckResult> {
  const code = normalizeVoucherCode(rawCode);
  if (!code) {
    return {
      valid: false,
      message: "Vui lòng nhập mã ưu đãi hợp lệ.",
    };
  }

  const { data: voucherRow, error: voucherError } = await admin
    .from("pro_vouchers")
    .select(
      "id, code, discount_type, discount_value, max_uses, used_count, is_active, expires_at"
    )
    .eq("code", code)
    .maybeSingle();

  if (voucherError) {
    console.error("[voucher-server] lookup error:", voucherError);
    return {
      valid: false,
      message: "Chưa thể kiểm tra mã ưu đãi lúc này. Vui lòng thử lại sau.",
    };
  }

  if (!voucherRow) {
    return {
      valid: false,
      message: "Mã ưu đãi không tồn tại hoặc đã nhập sai.",
    };
  }

  const voucher: ProVoucherRecord = {
    id: voucherRow.id,
    code: voucherRow.code,
    discount_type: voucherRow.discount_type,
    discount_value: Number(voucherRow.discount_value ?? 0),
    max_uses:
      voucherRow.max_uses === null || voucherRow.max_uses === undefined
        ? null
        : Number(voucherRow.max_uses),
    used_count: Number(voucherRow.used_count ?? 0),
    is_active: Boolean(voucherRow.is_active),
    expires_at: voucherRow.expires_at ?? null,
  };

  const { data: existingRedemption } = await admin
    .from("pro_voucher_redemptions")
    .select("id")
    .eq("voucher_id", voucher.id)
    .eq("user_id", userId)
    .maybeSingle();

  const validation = validateVoucherRecord(voucher, {
    alreadyRedeemed: Boolean(existingRedemption),
  });

  if (!validation.valid) {
    return {
      valid: false,
      message: validation.message,
    };
  }

  const pricing = calculateVoucherDiscount(planPrice, voucher);
  return {
    valid: true,
    message: validation.message,
    voucher,
    pricing,
  };
}

/**
 * Ghi nhận lượt sử dụng mã ưu đãi (an toàn chống ghi trùng) và tăng `used_count`.
 */
export async function recordVoucherRedemption(
  admin: AdminSupabaseClient,
  params: {
    voucherCode: string | null | undefined;
    userId: string;
    orderId?: string | null;
  }
): Promise<{ recorded: boolean; voucherId?: string }> {
  const code = normalizeVoucherCode(params.voucherCode);
  if (!code) return { recorded: false };

  const { data: voucher } = await admin
    .from("pro_vouchers")
    .select("id, used_count")
    .eq("code", code)
    .maybeSingle();

  if (!voucher) return { recorded: false };

  const { data: existing } = await admin
    .from("pro_voucher_redemptions")
    .select("id")
    .eq("voucher_id", voucher.id)
    .eq("user_id", params.userId)
    .maybeSingle();

  if (existing) {
    return { recorded: false, voucherId: voucher.id };
  }

  const { error: insertErr } = await admin
    .from("pro_voucher_redemptions")
    .insert({
      voucher_id: voucher.id,
      user_id: params.userId,
      order_id: params.orderId ?? null,
    });

  if (insertErr) {
    // Unique constraint (nếu 2 request song song) -> bỏ qua an toàn
    console.warn("[voucher-server] redemption insert warning:", insertErr.message);
    return { recorded: false, voucherId: voucher.id };
  }

  const nextCount = Number(voucher.used_count ?? 0) + 1;
  await admin
    .from("pro_vouchers")
    .update({ used_count: nextCount })
    .eq("id", voucher.id);

  return { recorded: true, voucherId: voucher.id };
}

/**
 * Định dạng bản ghi `pro_orders` thành `ProOrderDTO` chuẩn dùng chung toàn bộ API Pro.
 */
export function formatProOrderRow(
  row: Partial<ProOrderRow> & {
    id: string;
    user_id: string;
    plan_code: string;
    amount: number;
    transfer_code: string;
    status: string;
    created_at: string;
    updated_at: string;
  },
  paymentConfig?: ProPaymentAccountConfig
): ProOrderDTO {
  const cfg = paymentConfig ?? getProPaymentConfig();
  const plan = resolveOrderPlan({
    plan_type: row.plan_type,
    plan_code: row.plan_code,
  });
  const amount = Number(row.amount ?? 0);
  const originalAmount =
    row.original_amount !== null && row.original_amount !== undefined
      ? Number(row.original_amount)
      : plan.price;
  const discountAmount =
    row.discount_amount !== null && row.discount_amount !== undefined
      ? Number(row.discount_amount)
      : Math.max(0, originalAmount - amount);

  return {
    id: row.id,
    user_id: row.user_id,
    plan_code: plan.legacyCode,
    plan_type: plan.type,
    plan_name: plan.name,
    original_amount: originalAmount,
    discount_amount: discountAmount,
    voucher_code: row.voucher_code ?? null,
    amount,
    transfer_code: row.transfer_code,
    status: normalizeProOrderStatus(row.status),
    user_note: row.user_note ?? null,
    admin_note: row.admin_note ?? null,
    user_marked_paid_at: row.user_marked_paid_at ?? null,
    approved_at: row.approved_at ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    qr_url: buildProPaymentVietQRUrl({
      amount,
      transferCode: row.transfer_code,
      config: cfg,
    }),
  };
}
