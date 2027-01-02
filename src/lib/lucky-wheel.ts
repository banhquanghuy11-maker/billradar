import type { PayoutStatus, PayoutType, WheelRewardType } from "@/types/database";

export const WHEEL_SPIN_COST = 50;
export const WHEEL_MAX_DAILY_SPINS = 2;
export const WHEEL_SPIN_XP = 15;
export const WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D = 7;
export const WHEEL_REAL_PRIZE_MAX_PER_MONTH = 1;
export const WHEEL_SLICE_COUNT = 8;
export const WHEEL_PAYOUT_SCHEDULE_TEXT =
  "Lì xì tiền mặt được đối chiếu và chuyển khoản định kỳ lúc 20h Chủ Nhật hằng tuần";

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
  prize_type?: WheelRewardType;
  reward_value: number;
  weight: number;
  monthly_limit: number | null;
  remaining_stock: number | null;
  stock_month: string | null;
  min_active_days: number;
  sort_order: number;
  is_active: boolean;
}

export const CANONICAL_WHEEL_PRIZE_CODES = [
  "miss_1",
  "points_15",
  "shield_1x",
  "pro_7d",
  "miss_2",
  "points_30",
  "pro_30d",
  "cash_20k",
] as const;

export type CanonicalWheelPrizeCode =
  (typeof CANONICAL_WHEEL_PRIZE_CODES)[number];

export const DEFAULT_MISS_WHEEL_PRIZES: [WheelPrizeDTO, WheelPrizeDTO] = [
  {
    id: "builtin-miss-1",
    code: "miss_1",
    name: "Chúc may mắn",
    short_label: "May mắn",
    emoji: "🍀",
    color: "#F5F2EA",
    reward_type: "miss",
    prize_type: "miss",
    reward_value: 0,
    weight: 26,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 1,
    is_active: true,
  },
  {
    id: "builtin-miss-2",
    code: "miss_2",
    name: "Lần sau nhé",
    short_label: "Lần sau",
    emoji: "✨",
    color: "#EAE5D9",
    reward_type: "miss",
    prize_type: "miss",
    reward_value: 0,
    weight: 20,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 5,
    is_active: true,
  },
];

/**
 * Danh sách mặc định 8 ô vòng quay fintech tối giản tông xanh ngọc – kem – vàng:
 * - 2 ô trượt kem dịu đối xứng (miss_1, miss_2)
 * - 3 ô điểm & khiên xanh ngọc / xanh mint / xanh teal (points_15, shield_1x, points_30)
 * - 2 ô TingVí Pro indigo & navy trầm (pro_7d, pro_30d)
 * - 1 ô Lì xì 20.000đ vàng hổ phách làm điểm nhấn duy nhất (cash_20k)
 */
export const FALLBACK_WHEEL_PRIZES: WheelPrizeDTO[] = [
  DEFAULT_MISS_WHEEL_PRIZES[0],
  {
    id: "fallback-points-15",
    code: "points_15",
    name: "+15 Điểm Ting",
    short_label: "+15 điểm",
    emoji: "🪙",
    color: "#10B981",
    reward_type: "points",
    prize_type: "points",
    reward_value: 15,
    weight: 22,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 2,
    is_active: true,
  },
  {
    id: "fallback-shield-1x",
    code: "shield_1x",
    name: "Khiên giữ chuỗi",
    short_label: "Khiên x1",
    emoji: "🛡️",
    color: "#14B8A6",
    reward_type: "shield",
    prize_type: "shield",
    reward_value: 1,
    weight: 14,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 3,
    is_active: true,
  },
  {
    id: "fallback-pro-7d",
    code: "pro_7d",
    name: "TingVí Pro 7 ngày",
    short_label: "Pro 7 ngày",
    emoji: "👑",
    color: "#312E81",
    reward_type: "pro_days",
    prize_type: "pro_days",
    reward_value: 7,
    weight: 10,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 4,
    is_active: true,
  },
  DEFAULT_MISS_WHEEL_PRIZES[1],
  {
    id: "fallback-points-30",
    code: "points_30",
    name: "+30 Điểm Ting",
    short_label: "+30 điểm",
    emoji: "💎",
    color: "#0F766E",
    reward_type: "points",
    prize_type: "points",
    reward_value: 30,
    weight: 12,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 6,
    is_active: true,
  },
  {
    id: "fallback-pro-30d",
    code: "pro_30d",
    name: "TingVí Pro 1 tháng",
    short_label: "Pro 1 tháng",
    emoji: "🌟",
    color: "#1E293B",
    reward_type: "pro_days",
    prize_type: "pro_days",
    reward_value: 30,
    weight: 4,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 7,
    is_active: true,
  },
  {
    id: "fallback-cash-20k",
    code: "cash_20k",
    name: "Lì xì 20.000đ",
    short_label: "Lì xì 20K",
    emoji: "🧧",
    color: "#D97706",
    reward_type: "cash_bank",
    prize_type: "cash_bank",
    reward_value: 20_000,
    weight: 2,
    monthly_limit: 2,
    remaining_stock: 2,
    stock_month: null,
    min_active_days: WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D,
    sort_order: 8,
    is_active: true,
  },
];

/**
 * Chuẩn hóa danh sách đĩa quay luôn khớp đúng 8 mã mới cân đối:
 * `miss_1`, `points_15`, `shield_1x`, `pro_7d`, `miss_2`, `points_30`, `pro_30d`, `cash_20k`.
 * - Ưu tiên giữ nguyên UUID, trọng số, tồn kho tháng & trạng thái `is_active` từ DB nếu mã đã có trong `wheel_prizes`.
 * - Tự loại bỏ các mã thưởng cũ khỏi đĩa quay để giao diện và `prizeIndex` luôn khớp tuyệt đối 1-1 giữa server và client.
 */
export function buildEightSliceWheelPrizes(
  prizes: WheelPrizeDTO[]
): WheelPrizeDTO[] {
  if (prizes.length === 0) {
    return FALLBACK_WHEEL_PRIZES;
  }

  const byCode = new Map<string, WheelPrizeDTO>();
  for (const prize of prizes) {
    if (!prize?.code) continue;
    byCode.set(prize.code, prize);
  }

  return FALLBACK_WHEEL_PRIZES.map((canonical) => {
    const dbRow = byCode.get(canonical.code);
    if (!dbRow) {
      return canonical;
    }

    const dbValue = Math.max(0, Math.trunc(Number(dbRow.reward_value ?? 0)));
    const resolvedValue =
      canonical.reward_type === "miss"
        ? 0
        : dbValue > 0
          ? dbValue
          : canonical.reward_value;

    return {
      ...canonical,
      id: dbRow.id || canonical.id,
      reward_type: canonical.reward_type,
      prize_type: canonical.reward_type,
      reward_value: resolvedValue,
      weight:
        Number.isFinite(dbRow.weight) && dbRow.weight >= 0
          ? dbRow.weight
          : canonical.weight,
      monthly_limit:
        dbRow.monthly_limit !== undefined
          ? dbRow.monthly_limit
          : canonical.monthly_limit,
      remaining_stock:
        dbRow.remaining_stock !== undefined
          ? dbRow.remaining_stock
          : canonical.remaining_stock,
      stock_month: dbRow.stock_month ?? canonical.stock_month,
      min_active_days:
        Number.isFinite(dbRow.min_active_days) && dbRow.min_active_days >= 0
          ? dbRow.min_active_days
          : canonical.min_active_days,
      is_active: Boolean(dbRow.is_active),
    };
  });
}

export function getWheelDisplayPrizes(prizes: WheelPrizeDTO[]): WheelPrizeDTO[] {
  return buildEightSliceWheelPrizes(prizes);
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
    raw === "points" ||
    raw === "miss"
  ) {
    return raw;
  }
  return "points";
}

export function isRealPrizeType(type: WheelRewardType | string): boolean {
  return type === "cash_bank" || type === "phone_card";
}

export function isMissPrizeType(type: WheelRewardType | string): boolean {
  return type === "miss";
}

/**
 * Chuẩn hóa 1 dòng dữ liệu bất kỳ đọc từ `public.wheel_prizes` sang `WheelPrizeDTO`
 * (chịu lỗi tốt kể cả khi tên cột phụ hoặc giá trị null khác biệt nhẹ).
 */
export function normalizeWheelPrizeRow(
  raw: Record<string, unknown>,
  fallbackSortOrder = 1
): WheelPrizeDTO {
  const code = String(raw.code ?? "").trim();
  const rewardType = normalizeWheelRewardType(
    String(raw.reward_type ?? raw.prize_type ?? "points")
  );
  const rawValue =
    raw.reward_value ??
    raw.value_amount ??
    raw.vnd_value ??
    raw.points_value ??
    raw.value ??
    0;
  const parsedValue = Number(rawValue);
  const rewardValue = Number.isFinite(parsedValue)
    ? Math.max(0, Math.trunc(parsedValue))
    : 0;

  const rawWeight = Number(raw.weight ?? 0);
  const weight = Number.isFinite(rawWeight) ? Math.max(0, rawWeight) : 0;

  const monthlyLimit =
    raw.monthly_limit !== null && raw.monthly_limit !== undefined
      ? Math.max(0, Math.trunc(Number(raw.monthly_limit) || 0))
      : null;
  const remainingStock =
    raw.remaining_stock !== null && raw.remaining_stock !== undefined
      ? Math.max(0, Math.trunc(Number(raw.remaining_stock) || 0))
      : null;
  const stockMonth =
    typeof raw.stock_month === "string" && raw.stock_month.trim().length > 0
      ? raw.stock_month
      : null;

  const name = String(
    raw.name ?? raw.label ?? raw.title ?? raw.short_label ?? code
  ).trim();
  const shortLabel = String(raw.short_label ?? raw.label ?? name).trim();
  const rawSort = Number(raw.sort_order ?? fallbackSortOrder);
  const rawMinDays = Number(raw.min_active_days ?? 0);
  const rawColor =
    typeof raw.color === "string" && raw.color.trim().length > 0
      ? raw.color
      : typeof raw.color_hex === "string" && raw.color_hex.trim().length > 0
        ? raw.color_hex
        : "#10B981";

  return {
    id: String(raw.id ?? (code || `row-${fallbackSortOrder}`)),
    code,
    name,
    short_label: shortLabel,
    emoji: typeof raw.emoji === "string" ? raw.emoji : "",
    color: rawColor,
    reward_type: rewardType,
    prize_type: rewardType,
    reward_value: rewardValue,
    weight,
    monthly_limit: monthlyLimit,
    remaining_stock: remainingStock,
    stock_month: stockMonth,
    min_active_days: Number.isFinite(rawMinDays)
      ? Math.max(0, Math.trunc(rawMinDays))
      : 0,
    sort_order: Number.isFinite(rawSort) ? Math.trunc(rawSort) : fallbackSortOrder,
    is_active:
      raw.is_active === undefined || raw.is_active === null
        ? true
        : Boolean(raw.is_active),
  };
}

export function getMissWheelMessage(prizeCode?: string): string {
  if (prizeCode === "miss_2") {
    return "Suýt trúng rồi. Chúc bạn may mắn lần sau nhé!";
  }
  return "Chưa trúng thưởng lần này. Chúc bạn may mắn lần sau nhé!";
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
 * Bộ lọc chống thợ săn quà cho ô quà tiền mặt (`cash_bank` / `phone_card`):
 * - Yêu cầu tối thiểu 7 ngày có giao dịch thật (không tính `balance_adjustment`) trong 30 ngày gần nhất.
 * - Giới hạn tối đa 1 suất quà tiền mặt mỗi tháng cho mỗi người dùng.
 * Khi chưa đạt -> chuyển 100% xác suất sang các ô còn lại (Pro / Khiên / Điểm / Chúc may mắn).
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
  const totalLeft = realPrizes.reduce(
    (sum, p) => sum + Math.max(0, Number(p.remaining_stock ?? 0)),
    0
  );
  return `Còn ${totalLeft} suất Lì xì 20K tháng này`;
}
