import type { PayoutStatus, PayoutType, WheelRewardType } from "@/types/database";

export const WHEEL_SPIN_COST = 50;
export const WHEEL_MAX_DAILY_SPINS = 2;
export const WHEEL_SPIN_XP = 15;
export const WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D = 7;
export const WHEEL_REAL_PRIZE_MAX_PER_MONTH = 1;
export const WHEEL_PAYOUT_SCHEDULE_TEXT =
  "Quà tiền mặt & thẻ cào được đối chiếu và trao định kỳ lúc 20h Chủ Nhật hằng tuần";

export const TELCO_OPTIONS = [
  "Viettel",
  "Mobifone",
  "Vinaphone",
  "Vietnamobile",
] as const;

export type TelcoName = (typeof TELCO_OPTIONS)[number];

export interface WheelPrizeDTO {
  id: string;
  code: string;
  name: string;
  short_label: string;
  emoji: string;
  color: string;
  reward_type: WheelRewardType;
  reward_value: number;
  weight: number;
  monthly_limit: number | null;
  remaining_stock: number | null;
  stock_month: string | null;
  min_active_days: number;
  sort_order: number;
  is_active: boolean;
}

export const FALLBACK_WHEEL_PRIZES: WheelPrizeDTO[] = [
  {
    id: "fallback-points-20",
    code: "fallback_points_20",
    name: "+20 Điểm",
    short_label: "+20 Điểm",
    emoji: "🪙",
    color: "#2DD4BF",
    reward_type: "points",
    reward_value: 20,
    weight: 1,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 1,
    is_active: true,
  },
  {
    id: "fallback-shield-1",
    code: "fallback_shield_1",
    name: "Khiên giữ chuỗi",
    short_label: "+1 Khiên",
    emoji: "🛡️",
    color: "#FDE68A",
    reward_type: "shield",
    reward_value: 1,
    weight: 1,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 2,
    is_active: true,
  },
  {
    id: "fallback-pro-1d",
    code: "fallback_pro_1d",
    name: "Pro 1 ngày",
    short_label: "Pro 1 ngày",
    emoji: "👑",
    color: "#FDBA74",
    reward_type: "pro_days",
    reward_value: 1,
    weight: 1,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 3,
    is_active: true,
  },
  {
    id: "fallback-pro-3d",
    code: "fallback_pro_3d",
    name: "Pro 3 ngày",
    short_label: "Pro 3 ngày",
    emoji: "✨",
    color: "#93C5FD",
    reward_type: "pro_days",
    reward_value: 3,
    weight: 1,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 4,
    is_active: true,
  },
  {
    id: "fallback-card-10k",
    code: "fallback_card_10k",
    name: "Card 10k",
    short_label: "Card 10k",
    emoji: "📱",
    color: "#C4B5FD",
    reward_type: "phone_card",
    reward_value: 10_000,
    weight: 1,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 5,
    is_active: true,
  },
  {
    id: "fallback-coffee-20k",
    code: "fallback_coffee_20k",
    name: "Cà phê 20k",
    short_label: "Cà phê 20k",
    emoji: "☕",
    color: "#FB7185",
    reward_type: "cash_bank",
    reward_value: 20_000,
    weight: 1,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 6,
    is_active: true,
  },
];

export function getWheelDisplayPrizes(prizes: WheelPrizeDTO[]): WheelPrizeDTO[] {
  const displayPrizes = [...prizes];
  const usedCodes = new Set(prizes.map((prize) => prize.code));
  for (const fallbackPrize of FALLBACK_WHEEL_PRIZES) {
    if (displayPrizes.length >= 6) break;
    if (!usedCodes.has(fallbackPrize.code)) {
      displayPrizes.push(fallbackPrize);
      usedCodes.add(fallbackPrize.code);
    }
  }
  return displayPrizes.length >= 6 ? displayPrizes : FALLBACK_WHEEL_PRIZES;
}

export interface UnclaimedWinSpinDTO {
  id: string;
  prize_code: string;
  prize_name: string;
  reward_type: WheelRewardType;
  reward_value: number;
  created_at: string;
}

export interface WheelPayoutRequestDTO {
  id: string;
  user_id: string;
  spin_id: string;
  prize_code: string;
  prize_name: string;
  payout_type: PayoutType;
  amount: number;
  bank_bin: string | null;
  bank_name: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;
  phone_number: string | null;
  telco: string | null;
  status: PayoutStatus;
  admin_note: string | null;
  points_refunded: boolean;
  processed_at: string | null;
  created_at: string;
}

export interface WheelStateDTO {
  prizes: WheelPrizeDTO[];
  ting_coins: number;
  mascot_xp: number;
  mascot_stage: number;
  spins_today: number;
  max_daily_spins: number;
  remaining_spins_today: number;
  spin_cost: number;
  active_days: number;
  unclaimed_spins: UnclaimedWinSpinDTO[];
  payout_requests: WheelPayoutRequestDTO[];
  saved_bank: {
    bank_bin: string | null;
    bank_account_no: string | null;
    bank_account_name: string | null;
  };
}

export function normalizeWheelRewardType(raw: string): WheelRewardType {
  if (
    raw === "cash_bank" ||
    raw === "phone_card" ||
    raw === "pro_days" ||
    raw === "shield" ||
    raw === "points"
  ) {
    return raw;
  }
  return "points";
}

export function isRealPrizeType(type: WheelRewardType | string): boolean {
  return type === "cash_bank" || type === "phone_card";
}

export function getPayoutTypeForReward(
  type: WheelRewardType | string
): PayoutType | null {
  if (type === "cash_bank") return "bank";
  if (type === "phone_card") return "phone_card";
  return null;
}

export function shouldResetPrizeMonthStock(
  prize: Pick<WheelPrizeDTO, "monthly_limit" | "stock_month">,
  currentMonthKey: string
): boolean {
  if (prize.monthly_limit === null || prize.monthly_limit === undefined) {
    return false;
  }
  return prize.stock_month !== currentMonthKey;
}

/**
 * Bộ lọc chống thợ săn quà cho các ô quà tiền thật (`cash_bank` / `phone_card`):
 * - Yêu cầu tối thiểu 7 ngày có giao dịch thật (không tính `balance_adjustment`) trong 30 ngày gần nhất.
 * - Giới hạn tối đa 1 suất quà tiền mặt/thẻ cào mỗi tháng cho mỗi người dùng.
 * Khi chưa đạt -> chuyển 100% xác suất sang quà 0đ (Pro / Khiên / Điểm).
 */
export function filterRealPrizesForUserEligibility<
  T extends Pick<WheelPrizeDTO, "reward_type">,
>(
  prizes: T[],
  params: { activeDays30d: number; realWinsThisMonth: number }
): { eligiblePrizes: T[]; realPrizeAllowed: boolean } {
  const realPrizeAllowed =
    params.activeDays30d >= WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D &&
    params.realWinsThisMonth < WHEEL_REAL_PRIZE_MAX_PER_MONTH;

  if (realPrizeAllowed) {
    return { eligiblePrizes: prizes, realPrizeAllowed: true };
  }

  return {
    eligiblePrizes: prizes.filter((p) => !isRealPrizeType(p.reward_type)),
    realPrizeAllowed: false,
  };
}

/**
 * Lọc danh sách ô giải hợp lệ được tham gia bốc thăm:
 * - is_active === true & weight > 0
 * - Không hết suất tháng (remaining_stock === null hoặc remaining_stock > 0)
 * - Đạt số ngày hoạt động thật tối thiểu (activeDays >= min_active_days)
 */
export function getEligibleWheelPrizes<
  T extends Pick<
    WheelPrizeDTO,
    "is_active" | "weight" | "remaining_stock" | "min_active_days"
  >,
>(prizes: T[], activeDays: number): T[] {
  const safeDays = Math.max(0, Math.floor(activeDays));
  return prizes.filter((p) => {
    if (!p.is_active) return false;
    if (!Number.isFinite(p.weight) || p.weight <= 0) return false;
    if (p.remaining_stock !== null && p.remaining_stock <= 0) return false;
    if (safeDays < Math.max(0, Math.floor(p.min_active_days ?? 0))) {
      return false;
    }
    return true;
  });
}

/**
 * Thuật toán bốc thăm 100% server-side theo trọng số `weight`.
 * Chấp nhận `randomFn` để unit test kiểm chứng xác suất & biên chính xác.
 */
export function pickWeightedWheelPrize<
  T extends Pick<
    WheelPrizeDTO,
    "is_active" | "weight" | "remaining_stock" | "min_active_days"
  >,
>(
  prizes: T[],
  activeDays: number,
  randomFn: () => number = Math.random
): T | null {
  const eligible = getEligibleWheelPrizes(prizes, activeDays);
  if (eligible.length === 0) return null;

  const totalWeight = eligible.reduce((sum, p) => sum + p.weight, 0);
  if (totalWeight <= 0) return null;

  const r = Math.max(0, Math.min(0.999999999, randomFn()));
  let cursor = r * totalWeight;

  for (const prize of eligible) {
    cursor -= prize.weight;
    if (cursor < 0) {
      return prize;
    }
  }

  return eligible[eligible.length - 1];
}

/**
 * Tính góc xoay CSS thuận chiều kim đồng hồ để múi `prizeIndex` dừng chính giữa kim ở đỉnh (12 giờ).
 * Quy ước SVG: múi 0 bắt đầu ở -90° - sliceAngle/2 (tâm múi 0 tại 12 giờ), tăng theo chiều kim đồng hồ.
 */
export function computeWheelStopRotation(
  currentRotationDeg: number,
  prizeIndex: number,
  totalPrizes: number,
  extraTurns = 5
): number {
  const safeTotal = Math.max(1, totalPrizes);
  const sliceAngle = 360 / safeTotal;
  const safeIdx = ((prizeIndex % safeTotal) + safeTotal) % safeTotal;
  // Tâm múi `safeIdx` ở góc (safeIdx * sliceAngle) theo chiều kim đồng hồ từ đỉnh 12h.
  // Để đưa tâm đó về 12h, cần tổng rotation % 360 === (360 - safeIdx * sliceAngle) % 360.
  const targetMod = (360 - ((safeIdx * sliceAngle) % 360)) % 360;
  const currentMod = ((currentRotationDeg % 360) + 360) % 360;
  const delta = (targetMod - currentMod + 360) % 360;
  return currentRotationDeg + extraTurns * 360 + delta;
}

export function formatRealStockSummary(prizes: WheelPrizeDTO[]): string {
  const realPrizes = prizes.filter(
    (p) => p.is_active && isRealPrizeType(p.reward_type)
  );
  if (realPrizes.length === 0) return "";
  const parts = realPrizes.map((p) => {
    const left = Math.max(0, Number(p.remaining_stock ?? 0));
    if (p.reward_type === "cash_bank") {
      return `${left} ly Cà phê`;
    }
    return `${left} thẻ 10k`;
  });
  return `Còn ${parts.join(" · ")} tháng này`;
}
