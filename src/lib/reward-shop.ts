import {
  WHEEL_REAL_PRIZE_MAX_PER_MONTH,
  WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D,
} from "@/src/lib/lucky-wheel";
import {
  calculateStackedProExpiry,
  isLifetimeProExpiry,
} from "@/src/lib/pro-plans";
import { REWARD_MONTHLY_HARD_CAP_VND } from "@/src/lib/reward-economy";
import type { Json } from "@/types/database";

export type RewardCode =
  | "streak_freeze_1x"
  | "pro_7d"
  | "pro_30d"
  | "cash_20k";

export interface RewardShopItem {
  code: RewardCode;
  title: string;
  shortTitle: string;
  emoji: string;
  points: number;
  description: string;
  badge?: string;
  durationDays?: number;
  cashValueVnd?: number;
  requiresPayout?: boolean;
}

export const PRO_REWARD_POINTS_TARGET = 300;
export const CASH_20K_VALUE_VND = 20_000;

export const REWARD_SHOP_ITEMS: RewardShopItem[] = [
  {
    code: "streak_freeze_1x",
    title: "Khiên giữ chuỗi",
    shortTitle: "Khiên giữ chuỗi",
    emoji: "🛡️",
    points: 80,
    description:
      "Tự động bảo vệ chuỗi ghi chi tiêu khi bạn lỡ quên ghi 1 ngày.",
  },
  {
    code: "pro_7d",
    title: "TingVí Pro 7 ngày",
    shortTitle: "Pro 7 ngày",
    emoji: "⚡",
    points: 300,
    durationDays: 7,
    badge: "Phổ biến",
    description:
      "Mở toàn bộ tính năng Pro trong 7 ngày (cộng dồn nếu đang còn hạn).",
  },
  {
    code: "pro_30d",
    title: "TingVí Pro 1 tháng",
    shortTitle: "Pro 1 tháng",
    emoji: "👑",
    points: 900,
    durationDays: 30,
    badge: "Tiết kiệm",
    description:
      "Dùng toàn bộ tính năng Pro trọn 30 ngày (cộng dồn vào hạn hiện tại).",
  },
  {
    code: "cash_20k",
    title: "Lì xì 20.000đ",
    shortTitle: "Lì xì 20K",
    emoji: "🧧",
    points: 1000,
    cashValueVnd: CASH_20K_VALUE_VND,
    requiresPayout: true,
    badge: "Chuyển khoản",
    description:
      "Chuyển khoản ngân hàng qua VietQR (tự động mở khi quỹ thưởng tháng đủ hạn mức).",
  },
];

export const REWARD_SHOP_MAP: Record<RewardCode, RewardShopItem> = {
  streak_freeze_1x: REWARD_SHOP_ITEMS[0],
  pro_7d: REWARD_SHOP_ITEMS[1],
  pro_30d: REWARD_SHOP_ITEMS[2],
  cash_20k: REWARD_SHOP_ITEMS[3],
};

export interface EarnPointsTip {
  id: string;
  emoji: string;
  title: string;
  rewardLabel: string;
}

export const EARN_POINTS_TIPS: EarnPointsTip[] = [
  {
    id: "log_tx",
    emoji: "✍️",
    title: "Ghi chi tiêu / thu nhập mỗi ngày",
    rewardLabel: "+5 đến +10 điểm",
  },
  {
    id: "pay_bill",
    emoji: "✅",
    title: "Đóng hóa đơn định kỳ đúng hạn",
    rewardLabel: "+10 điểm",
  },
  {
    id: "under_budget",
    emoji: "🎯",
    title: "Giữ chi tiêu trong hạn mức ngày",
    rewardLabel: "+15 điểm",
  },
  {
    id: "streak",
    emoji: "🔥",
    title: "Duy trì Chuỗi ngày 3 ngày / 7 ngày",
    rewardLabel: "+20 điểm",
  },
];

export function isValidRewardCode(raw: unknown): raw is RewardCode {
  return (
    raw === "streak_freeze_1x" ||
    raw === "pro_7d" ||
    raw === "pro_30d" ||
    raw === "cash_20k"
  );
}

export function getRewardShopItem(code: unknown): RewardShopItem | null {
  if (!isValidRewardCode(code)) return null;
  return REWARD_SHOP_MAP[code];
}

export function isLifetimeProProfile(params: {
  plan?: string | null;
  proExpiresAt?: string | null;
  now?: Date;
}): boolean {
  if (params.plan !== "pro") return false;
  if (!params.proExpiresAt) return true;
  return isLifetimeProExpiry(params.proExpiresAt, params.now);
}

export function computeProRewardProgress(currentPoints: number): {
  current: number;
  target: number;
  remaining: number;
  percent: number;
  canRedeem: boolean;
} {
  const safe = Math.max(0, Math.trunc(Number(currentPoints) || 0));
  const target = PRO_REWARD_POINTS_TARGET;
  const remaining = Math.max(0, target - safe);
  const percent = Math.min(100, Math.round((safe / target) * 100));
  return {
    current: safe,
    target,
    remaining,
    percent,
    canRedeem: safe >= target,
  };
}

export interface CashRewardAvailabilityInput {
  cashValueVnd?: number;
  effectiveMonthlyBudgetVnd: number;
  spentVnd: number;
  pendingVnd: number;
  weeklyCapVnd: number;
  weeklySpentVnd: number;
  weeklyPendingVnd: number;
  emergencyPauseCashPrizes: boolean;
  activeDays30d: number;
  realWinsThisMonth: number;
}

export interface CashRewardAvailabilityStatus {
  available: boolean;
  lockedByBudget: boolean;
  reason: string | null;
  remainingBudgetVnd: number;
  remainingWeeklyVnd: number;
}

/**
 * Kiểm tra trạng thái mở/khóa tự động của món `Lì xì 20.000đ` theo quỹ thưởng tháng/tuần
 * (trần cứng 50.000đ/tháng, mở theo doanh thu Pro) và điều kiện chống thợ săn quà.
 */
export function evaluateCashRewardAvailability(
  input: CashRewardAvailabilityInput
): CashRewardAvailabilityStatus {
  const cashValue = Math.max(
    1_000,
    Math.round(Number(input.cashValueVnd ?? CASH_20K_VALUE_VND))
  );
  const budget = Math.min(
    REWARD_MONTHLY_HARD_CAP_VND,
    Math.max(0, Math.floor(Number(input.effectiveMonthlyBudgetVnd) || 0))
  );
  const monthlyUsed =
    Math.max(0, Math.round(Number(input.spentVnd) || 0)) +
    Math.max(0, Math.round(Number(input.pendingVnd) || 0));
  const remainingBudgetVnd = Math.max(0, budget - monthlyUsed);

  const weeklyCap = Math.max(0, Math.floor(Number(input.weeklyCapVnd) || 0));
  const weeklyUsed =
    Math.max(0, Math.round(Number(input.weeklySpentVnd) || 0)) +
    Math.max(0, Math.round(Number(input.weeklyPendingVnd) || 0));
  const remainingWeeklyVnd =
    weeklyCap > 0 ? Math.max(0, weeklyCap - weeklyUsed) : remainingBudgetVnd;

  if (input.emergencyPauseCashPrizes) {
    return {
      available: false,
      lockedByBudget: true,
      reason: "Quỹ Lì xì đang tạm khóa để đối soát. Bạn quay lại sau nhé!",
      remainingBudgetVnd,
      remainingWeeklyVnd,
    };
  }

  if (remainingBudgetVnd < cashValue) {
    return {
      available: false,
      lockedByBudget: true,
      reason:
        "Quỹ thưởng tháng này chưa đủ hạn mức để mở Lì xì 20.000đ.",
      remainingBudgetVnd,
      remainingWeeklyVnd,
    };
  }

  if (weeklyCap > 0 && remainingWeeklyVnd < cashValue) {
    return {
      available: false,
      lockedByBudget: true,
      reason: "Quỹ Lì xì tuần này đã hết hạn mức. Hẹn bạn tuần sau nhé!",
      remainingBudgetVnd,
      remainingWeeklyVnd,
    };
  }

  const winsThisMonth = Math.max(0, Math.floor(Number(input.realWinsThisMonth) || 0));
  if (winsThisMonth >= WHEEL_REAL_PRIZE_MAX_PER_MONTH) {
    return {
      available: false,
      lockedByBudget: false,
      reason: "Bạn đã nhận 1 suất Lì xì trong tháng này rồi. Hẹn tháng sau nhé!",
      remainingBudgetVnd,
      remainingWeeklyVnd,
    };
  }

  const activeDays = Math.max(0, Math.floor(Number(input.activeDays30d) || 0));
  if (activeDays < WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D) {
    return {
      available: false,
      lockedByBudget: false,
      reason: `Cần ghi chi tiêu tối thiểu ${WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D} ngày trong 30 ngày gần nhất (${activeDays}/${WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D} ngày).`,
      remainingBudgetVnd,
      remainingWeeklyVnd,
    };
  }

  return {
    available: true,
    lockedByBudget: false,
    reason: null,
    remainingBudgetVnd,
    remainingWeeklyVnd,
  };
}

export interface EvaluateRedeemInput {
  rewardCode: unknown;
  currentPoints: number;
  plan?: string | null;
  proExpiresAt?: string | null;
  currentExcelCredits?: number;
  currentStreakFreezes?: number;
  cashRewardAvailable?: boolean;
  cashUnavailableReason?: string | null;
  now?: Date;
}

export type EvaluateRedeemResult =
  | {
      ok: false;
      reason:
        | "INVALID_REWARD"
        | "ALREADY_LIFETIME"
        | "INSUFFICIENT_POINTS"
        | "CASH_BUDGET_LOCKED";
      error: string;
      missingPoints?: number;
    }
  | {
      ok: true;
      item: RewardShopItem;
      pointsSpent: number;
      nextPoints: number;
      nextPlan: "free" | "pro";
      nextProExpiresAt: string | null;
      nextExcelCredits: number;
      nextStreakFreezes: number;
      requiresPayout: boolean;
      metadata: Json;
      successMessage: string;
    };

/**
 * Hàm thuần kiểm tra điều kiện và tính trạng thái sau khi đổi quà bằng Điểm Ting.
 */
export function evaluateRewardRedemption(
  input: EvaluateRedeemInput
): EvaluateRedeemResult {
  const item = getRewardShopItem(input.rewardCode);
  if (!item) {
    return {
      ok: false,
      reason: "INVALID_REWARD",
      error: "Phần thưởng không hợp lệ.",
    };
  }

  const now = input.now ?? new Date();
  const safePoints = Math.max(0, Math.trunc(Number(input.currentPoints) || 0));
  const safeExcel = Math.max(
    0,
    Math.trunc(Number(input.currentExcelCredits) || 0)
  );
  const safeFreezes = Math.max(
    0,
    Math.trunc(Number(input.currentStreakFreezes) || 0)
  );
  const currentPlan: "free" | "pro" = input.plan === "pro" ? "pro" : "free";
  const currentExpiresAt = input.proExpiresAt ?? null;

  const isProDayReward = item.code === "pro_7d" || item.code === "pro_30d";
  if (
    isProDayReward &&
    isLifetimeProProfile({
      plan: currentPlan,
      proExpiresAt: currentExpiresAt,
      now,
    })
  ) {
    return {
      ok: false,
      reason: "ALREADY_LIFETIME",
      error: "Bạn đang sở hữu TingVí Pro Trọn đời rồi",
    };
  }

  if (item.code === "cash_20k" && input.cashRewardAvailable === false) {
    return {
      ok: false,
      reason: "CASH_BUDGET_LOCKED",
      error:
        input.cashUnavailableReason ||
        "Quỹ thưởng tháng này chưa đủ hạn mức để mở Lì xì 20.000đ.",
    };
  }

  if (safePoints < item.points) {
    const missing = item.points - safePoints;
    return {
      ok: false,
      reason: "INSUFFICIENT_POINTS",
      missingPoints: missing,
      error: `Còn thiếu ${missing} Điểm Ting để đổi ${item.shortTitle}.`,
    };
  }

  const nextPoints = safePoints - item.points;

  if (isProDayReward) {
    const days = item.durationDays ?? 7;
    const nextExpiry = calculateStackedProExpiry(currentExpiresAt, days, now);
    return {
      ok: true,
      item,
      pointsSpent: item.points,
      nextPoints,
      nextPlan: "pro",
      nextProExpiresAt: nextExpiry,
      nextExcelCredits: safeExcel,
      nextStreakFreezes: safeFreezes,
      requiresPayout: false,
      metadata: {
        days_added: days,
        previous_expires_at: currentExpiresAt,
        next_expires_at: nextExpiry,
      },
      successMessage: `🎉 Đã kích hoạt ${item.title}! Chúc bạn trải nghiệm vui vẻ.`,
    };
  }

  if (item.code === "cash_20k") {
    return {
      ok: true,
      item,
      pointsSpent: item.points,
      nextPoints,
      nextPlan: currentPlan,
      nextProExpiresAt: currentExpiresAt,
      nextExcelCredits: safeExcel,
      nextStreakFreezes: safeFreezes,
      requiresPayout: true,
      metadata: {
        cash_value_vnd: item.cashValueVnd ?? CASH_20K_VALUE_VND,
        payout_type: "bank",
      },
      successMessage:
        "🧧 Đã đổi Lì xì 20.000đ thành công! Vui lòng xác nhận tài khoản ngân hàng để nhận chuyển khoản.",
    };
  }

  const nextFreezes = safeFreezes + 1;
  return {
    ok: true,
    item,
    pointsSpent: item.points,
    nextPoints,
    nextPlan: currentPlan,
    nextProExpiresAt: currentExpiresAt,
    nextExcelCredits: safeExcel,
    nextStreakFreezes: nextFreezes,
    requiresPayout: false,
    metadata: { freezes_added: 1, next_freezes: nextFreezes },
    successMessage: `🛡️ Đã thêm +1 Khiên giữ chuỗi (hiện có ${nextFreezes} khiên)!`,
  };
}
