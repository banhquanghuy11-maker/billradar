/**
 * Logic thuần cho hệ thống Mời bạn bè TingVí:
 * - Sinh mã 6 ký tự dễ đọc (tránh 0/O/1/I, VD: TV8K2M)
 * - Chuẩn hóa & xác thực mã
 * - Chống tự mời chính mình / chống nhận thưởng trùng
 * - Tính mốc thưởng +7 ngày TingVí Pro mỗi khi đủ bội số 3 bạn (3, 6, 9...)
 */

export const REFERRAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REFERRAL_CODE_LENGTH = 6;
export const REFERRAL_REWARD_COINS = 50;
export const REFERRAL_SIGNUP_REFERRER_POINTS = 30;
export const REFERRAL_SIGNUP_REFERRED_POINTS = 20;
export const REFERRAL_ACTIVE_BONUS_POINTS = 50;
export const REFERRAL_ACTIVE_MIN_DAYS = 3;
export const REFERRAL_MASCOT_XP = 20;
export const WEEKLY_SHARE_REWARD_POINTS = 10;
export const WEEKLY_SHARE_COOLDOWN_DAYS = 7;
export const REFERRAL_PRO_MILESTONE = 3;
export const REFERRAL_PRO_BONUS_DAYS = 7;

export const REFERRAL_STORAGE_KEY = "tingvi_pending_ref";
export const REFERRAL_COOKIE_NAME = "tingvi_ref";

const VALID_REFERRAL_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

/**
 * Chuẩn hóa mã giới thiệu (xóa khoảng trắng/dấu gạch, viết hoa, kiểm tra 6 ký tự hợp lệ).
 * Trả về `null` nếu không hợp lệ hoặc chứa ký tự dễ nhầm 0/O/1/I.
 */
export function normalizeReferralCode(
  raw: string | null | undefined
): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[\s-]+/g, "").toUpperCase();
  if (!VALID_REFERRAL_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/**
 * Sinh mã giới thiệu 6 ký tự dễ đọc (mặc định mở đầu bằng "TV" + 4 ký tự ngẫu nhiên, VD: TV8K2M).
 */
export function generateReferralCode(
  randomFn: () => number = Math.random
): string {
  let code = "TV";
  while (code.length < REFERRAL_CODE_LENGTH) {
    const idx = Math.floor(
      Math.max(0, Math.min(0.9999999, randomFn())) * REFERRAL_ALPHABET.length
    );
    code += REFERRAL_ALPHABET[idx];
  }
  return code;
}

export type ReferralClaimValidationResult =
  | { ok: true }
  | { ok: false; reason: "invalid_code" | "already_claimed" | "self_referral" };

/**
 * Kiểm tra điều kiện nhận thưởng giới thiệu:
 * - Mỗi tài khoản chỉ nhận đúng 1 lần (`referred_by IS NULL`)
 * - Mã giới thiệu phải thuộc về 1 người dùng tồn tại
 * - Tuyệt đối không cho tự mời chính mình
 */
export function validateReferralClaim(params: {
  claimerUserId: string;
  claimerAlreadyReferredBy: string | null | undefined;
  referrerUserId: string | null | undefined;
}): ReferralClaimValidationResult {
  if (params.claimerAlreadyReferredBy) {
    return { ok: false, reason: "already_claimed" };
  }
  if (!params.referrerUserId) {
    return { ok: false, reason: "invalid_code" };
  }
  if (params.claimerUserId === params.referrerUserId) {
    return { ok: false, reason: "self_referral" };
  }
  return { ok: true };
}

/**
 * Tính thưởng mốc đặc biệt: mỗi khi người mời chạm bội số 3 bạn (3, 6, 9...)
 * sẽ tự động cộng thêm 7 ngày TingVí Pro vào mốc lớn hơn giữa `now` và `currentProExpiresAt`.
 */
export function computeReferralProBonus(params: {
  newTotalReferrals: number;
  currentProExpiresAt: string | null | undefined;
  now?: Date;
}): {
  milestoneReached: boolean;
  bonusDays: number;
  nextProExpiresAt: string | null;
} {
  const count = Math.max(0, Math.floor(params.newTotalReferrals));
  const milestoneReached =
    count > 0 && count % REFERRAL_PRO_MILESTONE === 0;

  if (!milestoneReached) {
    return {
      milestoneReached: false,
      bonusDays: 0,
      nextProExpiresAt: params.currentProExpiresAt ?? null,
    };
  }

  const nowDate = params.now ?? new Date();
  let baseMs = nowDate.getTime();

  if (params.currentProExpiresAt) {
    const parsed = new Date(params.currentProExpiresAt).getTime();
    if (!Number.isNaN(parsed) && parsed > baseMs) {
      baseMs = parsed;
    }
  }

  const nextMs = baseMs + REFERRAL_PRO_BONUS_DAYS * 24 * 60 * 60 * 1000;
  return {
    milestoneReached: true,
    bonusDays: REFERRAL_PRO_BONUS_DAYS,
    nextProExpiresAt: new Date(nextMs).toISOString(),
  };
}

/**
 * Tính tiến độ mời bạn để hiển thị thanh tiến độ `Đã mời: X/3 bạn → Nhận 7 ngày Pro`.
 */
export function getReferralProgress(totalReferred: number): {
  totalReferred: number;
  inCycleCount: number;
  remainingForNextPro: number;
  proBonusesEarned: number;
  percent: number;
} {
  const safe = Math.max(0, Math.floor(totalReferred));
  const proBonusesEarned = Math.floor(safe / REFERRAL_PRO_MILESTONE);
  const inCycleCount = safe % REFERRAL_PRO_MILESTONE;
  const remainingForNextPro =
    inCycleCount === 0 && safe > 0
      ? REFERRAL_PRO_MILESTONE
      : REFERRAL_PRO_MILESTONE - inCycleCount;
  const displayStep =
    safe > 0 && inCycleCount === 0 ? REFERRAL_PRO_MILESTONE : inCycleCount;

  return {
    totalReferred: safe,
    inCycleCount: displayStep,
    remainingForNextPro,
    proBonusesEarned,
    percent: Math.round((displayStep / REFERRAL_PRO_MILESTONE) * 100),
  };
}

/**
 * Kiểm tra người dùng có đủ điều kiện nhận +10 Điểm Ting chia sẻ app tuần này chưa
 * (cách lần nhận gần nhất tối thiểu 7 ngày theo giờ Việt Nam).
 */
export function checkWeeklyShareRewardEligibility(
  lastShareRewardDate: string | null | undefined,
  todayISO: string
): { eligible: boolean; daysRemaining: number } {
  if (!lastShareRewardDate) {
    return { eligible: true, daysRemaining: 0 };
  }
  const lastMs = Date.parse(`${lastShareRewardDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayISO}T00:00:00Z`);
  if (!Number.isFinite(lastMs) || !Number.isFinite(todayMs)) {
    return { eligible: true, daysRemaining: 0 };
  }
  const diffDays = Math.floor((todayMs - lastMs) / (24 * 60 * 60 * 1000));
  if (diffDays >= WEEKLY_SHARE_COOLDOWN_DAYS) {
    return { eligible: true, daysRemaining: 0 };
  }
  return {
    eligible: false,
    daysRemaining: Math.max(1, WEEKLY_SHARE_COOLDOWN_DAYS - diffDays),
  };
}

/* ================== Client Storage Helpers (an toàn SSR) ================== */

export function savePendingReferralCode(raw: string | null | undefined): string | null {
  const normalized = normalizeReferralCode(raw);
  if (!normalized || typeof window === "undefined") return null;
  try {
    window.localStorage.setItem(REFERRAL_STORAGE_KEY, normalized);
  } catch {
    // Bỏ qua nếu bị chặn
  }
  try {
    document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(
      normalized
    )}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
  } catch {
    // Bỏ qua
  }
  return normalized;
}

export function readPendingReferralCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const fromLs = normalizeReferralCode(
      window.localStorage.getItem(REFERRAL_STORAGE_KEY)
    );
    if (fromLs) return fromLs;
  } catch {
    // Bỏ qua
  }

  try {
    const cookieMatch = document.cookie
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${REFERRAL_COOKIE_NAME}=`));
    if (cookieMatch) {
      const val = decodeURIComponent(
        cookieMatch.slice(REFERRAL_COOKIE_NAME.length + 1)
      );
      return normalizeReferralCode(val);
    }
  } catch {
    // Bỏ qua
  }

  return null;
}

export function clearPendingReferralCode(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // Bỏ qua
  }
  try {
    document.cookie = `${REFERRAL_COOKIE_NAME}=; path=/; max-age=0; samesite=lax`;
  } catch {
    // Bỏ qua
  }
}
