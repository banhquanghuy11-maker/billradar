import {
  isRealPrizeType,
  WHEEL_MAX_DAILY_SPINS,
  WHEEL_SPIN_COST,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import {
  REFERRAL_ACTIVE_BONUS_POINTS,
  REFERRAL_SIGNUP_REFERRED_POINTS,
  REFERRAL_SIGNUP_REFERRER_POINTS,
  WEEKLY_SHARE_REWARD_POINTS,
} from "@/src/lib/referral";

export interface RewardEconomySettingsDTO {
  monthly_budget_vnd: number;
  revenue_share_percent: number;
  seed_budget_vnd: number;
  weekly_cap_vnd: number;
  emergency_pause_cash_prizes: boolean;
  wheel_spin_cost: number;
  wheel_max_daily_spins: number;
  daily_checkin_points: number;
  referral_signup_referrer_points: number;
  referral_signup_referred_points: number;
  referral_active_bonus_points: number;
  weekly_share_points: number;
  updated_at?: string;
}

export const DEFAULT_REWARD_ECONOMY_SETTINGS: RewardEconomySettingsDTO = {
  monthly_budget_vnd: 50_000,
  revenue_share_percent: 50,
  seed_budget_vnd: 0,
  weekly_cap_vnd: 20_000,
  emergency_pause_cash_prizes: false,
  wheel_spin_cost: WHEEL_SPIN_COST,
  wheel_max_daily_spins: WHEEL_MAX_DAILY_SPINS,
  daily_checkin_points: 5,
  referral_signup_referrer_points: REFERRAL_SIGNUP_REFERRER_POINTS,
  referral_signup_referred_points: REFERRAL_SIGNUP_REFERRED_POINTS,
  referral_active_bonus_points: REFERRAL_ACTIVE_BONUS_POINTS,
  weekly_share_points: WEEKLY_SHARE_REWARD_POINTS,
};

export const REWARD_MONTHLY_HARD_CAP_VND = 50_000;

export function computeEffectiveMonthlyBudgetVnd(params: {
  monthlyBudgetVnd: number;
  proRevenueMonthVnd: number;
  revenueSharePercent: number;
  seedBudgetVnd: number;
}): number {
  const monthlyBudgetVnd = Math.min(
    REWARD_MONTHLY_HARD_CAP_VND,
    Math.max(0, Math.floor(Number(params.monthlyBudgetVnd) || 0))
  );
  const revenueVnd = Math.max(0, Math.floor(Number(params.proRevenueMonthVnd) || 0));
  const revenueSharePercent = Math.min(
    100,
    Math.max(0, Number(params.revenueSharePercent) || 0)
  );
  const seedBudgetVnd = Math.max(0, Math.floor(Number(params.seedBudgetVnd) || 0));
  const earnedBudgetVnd =
    seedBudgetVnd + Math.floor((revenueVnd * revenueSharePercent) / 100);

  return Math.min(monthlyBudgetVnd, earnedBudgetVnd);
}

export interface BudgetCircuitBreakerParams {
  effectiveMonthlyBudgetVnd: number;
  spentVnd: number;
  pendingVnd: number;
  weeklyCapVnd: number;
  weeklySpentVnd: number;
  weeklyPendingVnd: number;
  emergencyPauseCashPrizes: boolean;
}

/**
 * Cầu dao khóa trần Quỹ thưởng tuyệt đối (chạy 100% server-side trước khi bốc thăm):
 * - Nếu `emergencyPauseCashPrizes === true` -> loại toàn bộ quà tiền mặt / thẻ cào.
 * - Với từng ô quà thật (`cash_bank` / `phone_card`): chỉ giữ ô khi còn đủ quỹ tháng và hạn mức tuần.
 */
export function applyRewardBudgetCircuitBreaker<
  T extends Pick<WheelPrizeDTO, "reward_type" | "reward_value">,
>(
  prizes: T[],
  params: BudgetCircuitBreakerParams
): {
  allowedPrizes: T[];
  blockedCashCount: number;
  remainingBudgetVnd: number;
  monthlyUsedVnd: number;
  weeklyUsedVnd: number;
} {
  const budget = Math.min(
    REWARD_MONTHLY_HARD_CAP_VND,
    Math.max(0, Math.floor(Number(params.effectiveMonthlyBudgetVnd) || 0))
  );
  const spent = Math.max(0, Math.round(Number(params.spentVnd) || 0));
  const pending = Math.max(0, Math.round(Number(params.pendingVnd) || 0));
  const committed = spent + pending;
  const weeklySpent = Math.max(0, Math.round(Number(params.weeklySpentVnd) || 0));
  const weeklyPending = Math.max(
    0,
    Math.round(Number(params.weeklyPendingVnd) || 0)
  );
  const weeklyUsedVnd = weeklySpent + weeklyPending;
  const weeklyCapVnd = Math.max(0, Math.floor(Number(params.weeklyCapVnd) || 0));
  const remainingBudgetVnd = Math.max(0, budget - committed);

  let blockedCashCount = 0;
  const allowedPrizes = prizes.filter((prize) => {
    if (!isRealPrizeType(prize.reward_type)) {
      return true;
    }
    if (params.emergencyPauseCashPrizes) {
      blockedCashCount += 1;
      return false;
    }
    const prizeValue = Math.max(0, Math.round(Number(prize.reward_value) || 0));
    if (
      committed + prizeValue > budget ||
      (weeklyCapVnd > 0 && weeklyUsedVnd + prizeValue > weeklyCapVnd)
    ) {
      blockedCashCount += 1;
      return false;
    }
    return true;
  });

  return {
    allowedPrizes,
    blockedCashCount,
    remainingBudgetVnd,
    monthlyUsedVnd: committed,
    weeklyUsedVnd,
  };
}

export function computeMonthlyBudgetUsage(params: {
  monthlyBudgetVnd: number;
  spentVnd: number;
  pendingVnd: number;
}): {
  committedVnd: number;
  remainingVnd: number;
  usedPercent: number;
  tone: "safe" | "warning" | "danger";
} {
  const budget = Math.max(0, Math.round(params.monthlyBudgetVnd));
  const committedVnd = Math.max(0, Math.round(params.spentVnd + params.pendingVnd));
  const remainingVnd = Math.max(0, budget - committedVnd);
  const usedPercent =
    budget > 0 ? Math.min(100, Math.round((committedVnd / budget) * 100)) : 100;
  const tone: "safe" | "warning" | "danger" =
    usedPercent >= 100 || budget === 0
      ? "danger"
      : usedPercent >= 75
        ? "warning"
        : "safe";
  return { committedVnd, remainingVnd, usedPercent, tone };
}

export function sumUnclaimedPayoutPrizes(
  prizes: Array<{ id: string; reward_value: number; spin_date: string }>,
  claimedSpinIds: ReadonlySet<string>,
  period: {
    monthKey: string;
    weekStartKey: string;
    nextWeekStartKey: string;
  }
): { monthlyVnd: number; weeklyVnd: number } {
  let monthlyVnd = 0;
  let weeklyVnd = 0;

  for (const prize of prizes) {
    if (claimedSpinIds.has(prize.id)) continue;
    const amount = Math.max(0, Math.round(Number(prize.reward_value) || 0));
    if (prize.spin_date.startsWith(`${period.monthKey}-`)) {
      monthlyVnd += amount;
    }
    if (
      prize.spin_date >= period.weekStartKey &&
      prize.spin_date < period.nextWeekStartKey
    ) {
      weeklyVnd += amount;
    }
  }

  return { monthlyVnd, weeklyVnd };
}
