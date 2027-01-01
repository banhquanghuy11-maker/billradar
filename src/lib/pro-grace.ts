export const PRO_GRACE_HOURS = 24;

export const PRO_GRACE_CONFIRM_MESSAGE =
  "Đã mở khóa tạm TingVí Pro 24h để bạn dùng ngay! Admin sẽ đối chiếu và kích hoạt chính thức trong khung giờ 8h–22h.";

export interface EvaluateProGraceInput {
  isCurrentlyPro: boolean;
  proGraceUsed: boolean;
  now?: Date;
}

export interface EvaluateProGraceResult {
  grantGrace: boolean;
  graceExpiresAt: string | null;
}

/**
 * Luật mở tạm TingVí Pro 24h ngay khi bấm "Tôi đã chuyển":
 * - Chỉ áp dụng ĐÚNG 1 LẦN đầu tiên (`proGraceUsed === false`) cho tài khoản hiện đang là Free (`!isCurrentlyPro`).
 * - Giúp người dùng dù chuyển khoản tối muộn vẫn dùng được toàn bộ tính năng Pro ngay lập tức.
 */
export function evaluateProGraceActivation(
  input: EvaluateProGraceInput
): EvaluateProGraceResult {
  if (input.isCurrentlyPro || input.proGraceUsed) {
    return { grantGrace: false, graceExpiresAt: null };
  }
  const now = input.now ?? new Date();
  const graceMs = now.getTime() + PRO_GRACE_HOURS * 60 * 60 * 1000;
  return {
    grantGrace: true,
    graceExpiresAt: new Date(graceMs).toISOString(),
  };
}

export interface EvaluateProGraceRevokeInput {
  currentPlan?: string | null;
  currentProExpiresAt?: string | null;
  proGraceUsed?: boolean | null;
  orderMarkedPaidAt?: string | null;
  hasOtherApprovedProOrder?: boolean;
  now?: Date;
}

/**
 * Luật thu hồi Pro tạm khi Admin bấm Từ chối đơn (phát hiện chuyển khoản giả / không khớp):
 * - Nếu tài khoản không có đơn Pro đã duyệt khác và hạn Pro hiện tại nằm trong cửa sổ tạm 24h (<= mốc + 25h),
 *   lập tức thu hồi về gói Free (`plan = 'free'`, `pro_expires_at = null`).
 */
export function shouldRevokeProGraceOnReject(
  input: EvaluateProGraceRevokeInput
): boolean {
  if (!input.proGraceUsed) return false;
  if (input.currentPlan !== "pro") return false;
  if (input.hasOtherApprovedProOrder) return false;
  if (!input.currentProExpiresAt) return false;

  const expMs = Date.parse(input.currentProExpiresAt);
  if (!Number.isFinite(expMs)) return false;

  const nowMs = (input.now ?? new Date()).getTime();
  const markedMs = input.orderMarkedPaidAt
    ? Date.parse(input.orderMarkedPaidAt)
    : nowMs;
  const referenceMs = Number.isFinite(markedMs)
    ? Math.max(nowMs, markedMs)
    : nowMs;
  const graceWindowCeilingMs = referenceMs + (PRO_GRACE_HOURS + 1) * 60 * 60 * 1000;

  return expMs <= graceWindowCeilingMs;
}
