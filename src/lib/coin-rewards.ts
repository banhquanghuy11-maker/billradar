import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { FREE_LIMITS, PRO_LIMITS } from "@/src/lib/pro-entitlements";

export const MAX_DAILY_COINS = FREE_LIMITS.maxDailyCoins;
export const PRO_MAX_DAILY_COINS = PRO_LIMITS.maxDailyCoins;

export type CoinRewardReason =
  | "tx"
  | "pay_bill"
  | "piggy_deposit"
  | "daily_checkin";

export const COIN_REWARD_AMOUNTS: Record<CoinRewardReason, number> = {
  tx: 5,
  pay_bill: 10,
  piggy_deposit: 10,
  daily_checkin: 5,
};

export interface CoinGrantInput {
  currentCoins: number;
  dailyEarned: number;
  lastRewardDate: string | null | undefined;
  requestedAmount: number;
  todayISO?: string;
  isPro?: boolean;
}

export interface CoinGrantResult {
  granted: number;
  nextCoins: number;
  nextDailyEarned: number;
  nextRewardDate: string;
  remainingToday: number;
  dailyCap: number;
  multiplier: number;
  isPro: boolean;
  capped: boolean;
}

/**
 * Tính số Xu TingVí thực nhận theo múi giờ Việt Nam:
 * - Miễn phí: hệ số 1x, trần 60 Xu/ngày.
 * - TingVí Pro: hệ số 2x, trần 120 Xu/ngày.
 * Tự động reset về 0 khi sang ngày mới (`lastRewardDate !== todayISO`).
 */
export function calculateCoinGrant(input: CoinGrantInput): CoinGrantResult {
  const todayISO = input.todayISO ?? getTodayInHoChiMinh();
  const isPro = Boolean(input.isPro);
  const multiplier = isPro
    ? PRO_LIMITS.coinMultiplier
    : FREE_LIMITS.coinMultiplier;
  const dailyCap = isPro
    ? PRO_LIMITS.maxDailyCoins
    : FREE_LIMITS.maxDailyCoins;

  const safeCurrent = Math.max(0, Math.trunc(input.currentCoins || 0));
  const safeRequested =
    Math.max(0, Math.trunc(input.requestedAmount || 0)) * multiplier;

  const isSameDay = input.lastRewardDate === todayISO;
  const baseDailyEarned = isSameDay
    ? Math.max(0, Math.trunc(input.dailyEarned || 0))
    : 0;

  const allowanceLeft = Math.max(0, dailyCap - baseDailyEarned);
  const granted = Math.min(safeRequested, allowanceLeft);
  const nextDailyEarned = baseDailyEarned + granted;
  const nextCoins = safeCurrent + granted;

  return {
    granted,
    nextCoins,
    nextDailyEarned,
    nextRewardDate: todayISO,
    remainingToday: Math.max(0, dailyCap - nextDailyEarned),
    dailyCap,
    multiplier,
    isPro,
    capped: granted < safeRequested,
  };
}
