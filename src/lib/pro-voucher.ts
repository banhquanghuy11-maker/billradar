import type { ProVoucherDiscountType } from "@/types/database";
import { formatVND } from "./billing-date";

export interface ProVoucherRecord {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  max_uses: number | null;
  used_count: number;
  is_active: boolean;
  expires_at: string | null;
}

export interface VoucherValidationResult {
  valid: boolean;
  reason?:
    | "empty"
    | "not_found"
    | "inactive"
    | "expired"
    | "exhausted"
    | "already_used"
    | "invalid_type";
  message: string;
}

export interface VoucherPricingResult {
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  isFreeActivation: boolean;
  freeDays: number;
  discountType: ProVoucherDiscountType;
  discountValue: number;
  badgeText: string;
}

export function normalizeVoucherCode(
  raw: string | null | undefined
): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, "").toUpperCase();
  if (!cleaned || cleaned.length > 32) return null;
  if (!/^[A-Z0-9_-]+$/.test(cleaned)) return null;
  return cleaned;
}

export function normalizeVoucherDiscountType(
  raw: string | null | undefined
): ProVoucherDiscountType | null {
  if (raw === "percent" || raw === "fixed" || raw === "free_days") {
    return raw;
  }
  return null;
}

/**
 * Kiểm tra điều kiện hợp lệ của 1 mã ưu đãi Pro.
 */
export function validateVoucherRecord(
  voucher: ProVoucherRecord | null | undefined,
  options: {
    alreadyRedeemed?: boolean;
    now?: Date;
  } = {}
): VoucherValidationResult {
  if (!voucher) {
    return {
      valid: false,
      reason: "not_found",
      message: "Mã ưu đãi không tồn tại hoặc đã nhập sai.",
    };
  }

  const discountType = normalizeVoucherDiscountType(voucher.discount_type);
  if (!discountType) {
    return {
      valid: false,
      reason: "invalid_type",
      message: "Mã ưu đãi không hợp lệ.",
    };
  }

  if (!voucher.is_active) {
    return {
      valid: false,
      reason: "inactive",
      message: "Mã ưu đãi này hiện đang tạm khóa.",
    };
  }

  const nowMs = (options.now ?? new Date()).getTime();
  if (voucher.expires_at) {
    const expMs = Date.parse(voucher.expires_at);
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      return {
        valid: false,
        reason: "expired",
        message: "Mã ưu đãi này đã hết hạn sử dụng.",
      };
    }
  }

  if (
    voucher.max_uses !== null &&
    voucher.max_uses !== undefined &&
    Number(voucher.used_count ?? 0) >= Number(voucher.max_uses)
  ) {
    return {
      valid: false,
      reason: "exhausted",
      message: "Mã ưu đãi này đã hết lượt sử dụng rồi.",
    };
  }

  if (options.alreadyRedeemed) {
    return {
      valid: false,
      reason: "already_used",
      message: "Bạn đã sử dụng mã ưu đãi này trước đó rồi.",
    };
  }

  return { valid: true, message: "Áp dụng mã ưu đãi thành công!" };
}

/**
 * Tính số tiền giảm và giá cuối cho 1 gói Pro dựa trên mã ưu đãi:
 * - `percent`: giảm % (0–100%), làm tròn giá cuối gọn hàng nghìn (tối thiểu 0đ).
 * - `fixed`: giảm số tiền cố định (không âm, tối thiểu 0đ).
 * - `free_days`: tặng thẳng `discount_value` ngày Pro miễn phí (giá cuối = 0đ).
 */
export function calculateVoucherDiscount(
  planPrice: number,
  voucher: Pick<ProVoucherRecord, "discount_type" | "discount_value">
): VoucherPricingResult {
  const originalAmount = Math.max(0, Math.round(planPrice));
  const discountType =
    normalizeVoucherDiscountType(voucher.discount_type) ?? "fixed";
  const rawValue = Math.max(0, Number(voucher.discount_value) || 0);

  if (discountType === "free_days") {
    const freeDays = Math.max(1, Math.trunc(rawValue));
    return {
      originalAmount,
      discountAmount: originalAmount,
      finalAmount: 0,
      isFreeActivation: true,
      freeDays,
      discountType,
      discountValue: freeDays,
      badgeText: `Tặng ngay ${freeDays} ngày Pro!`,
    };
  }

  if (discountType === "percent") {
    const pct = Math.min(100, Math.max(0, rawValue));
    if (pct >= 100) {
      return {
        originalAmount,
        discountAmount: originalAmount,
        finalAmount: 0,
        isFreeActivation: true,
        freeDays: 0,
        discountType,
        discountValue: 100,
        badgeText: "Miễn phí 100%!",
      };
    }

    const exactFinal = originalAmount * ((100 - pct) / 100);
    // Làm tròn đẹp hàng nghìn nếu giá gói >= 10.000đ để chuyển khoản gọn
    const roundedFinal =
      originalAmount >= 10_000
        ? Math.max(0, Math.round(exactFinal / 1_000) * 1_000)
        : Math.max(0, Math.round(exactFinal));
    const finalAmount = Math.min(originalAmount, roundedFinal);
    const discountAmount = Math.max(0, originalAmount - finalAmount);

    return {
      originalAmount,
      discountAmount,
      finalAmount,
      isFreeActivation: finalAmount === 0,
      freeDays: 0,
      discountType,
      discountValue: pct,
      badgeText: `Đã giảm ${formatVND(discountAmount)} (-${pct}%)`,
    };
  }

  // `fixed`: giảm số tiền cố định, đảm bảo giá cuối không âm
  const cappedDiscount = Math.min(originalAmount, Math.round(rawValue));
  const finalAmount = Math.max(0, originalAmount - cappedDiscount);
  const discountAmount = originalAmount - finalAmount;

  return {
    originalAmount,
    discountAmount,
    finalAmount,
    isFreeActivation: finalAmount === 0,
    freeDays: 0,
    discountType: "fixed",
    discountValue: Math.round(rawValue),
    badgeText:
      finalAmount === 0
        ? "Miễn phí 100%!"
        : `Đã giảm ${formatVND(discountAmount)}`,
  };
}

export function formatVoucherSummaryLabel(
  discountType: string,
  discountValue: number
): string {
  if (discountType === "percent") {
    return `Giảm ${Math.round(discountValue)}%`;
  }
  if (discountType === "free_days") {
    return `Tặng ${Math.max(1, Math.trunc(discountValue))} ngày Pro`;
  }
  return `Giảm ${formatVND(Math.max(0, Math.round(discountValue)))}`;
}
