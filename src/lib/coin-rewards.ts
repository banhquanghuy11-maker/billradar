import { getTodayInHoChiMinh } from "@/src/lib/billing-date";

export const MAX_DAILY_COINS = 60;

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
}

export interface CoinGrantResult {
  granted: number;
  nextCoins: number;
  nextDailyEarned: number;
  nextRewardDate: string;
  remainingToday: number;
  capped: boolean;
}

/**
 * Tính số Xu TingVí thực nhận có áp trần tối đa 60 Xu/ngày theo múi giờ Việt Nam.
 * Tự động reset về 0 khi sang ngày mới (`lastRewardDate !== todayISO`).
 */
export function calculateCoinGrant(input: CoinGrantInput): CoinGrantResult {
  const todayISO = input.todayISO ?? getTodayInHoChiMinh();
  const safeCurrent = Math.max(0, Math.trunc(input.currentCoins || 0));
  const safeRequested = Math.max(0, Math.trunc(input.requestedAmount || 0));

  const isSameDay = input.lastRewardDate === todayISO;
  const baseDailyEarned = isSameDay
    ? Math.max(0, Math.trunc(input.dailyEarned || 0))
    : 0;

  const allowanceLeft = Math.max(0, MAX_DAILY_COINS - baseDailyEarned);
  const granted = Math.min(safeRequested, allowanceLeft);
  const nextDailyEarned = baseDailyEarned + granted;
  const nextCoins = safeCurrent + granted;

  return {
    granted,
    nextCoins,
    nextDailyEarned,
    nextRewardDate: todayISO,
    remainingToday: Math.max(0, MAX_DAILY_COINS - nextDailyEarned),
    capped: granted < safeRequested,
  };
}
