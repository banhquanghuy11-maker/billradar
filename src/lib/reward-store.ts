/**
 * Lõi dữ liệu & toán học dùng chung cho "Cửa hàng Điểm Ting" (Vòng quay + Đổi quà).
 * Khớp 100% tên cột thực tế trên Supabase Singapore (`wheel_prizes`, `reward_economy_settings`, `reward_payout_requests`).
 */

export type WheelPrizeType =
  | "miss"
  | "points"
  | "shield"
  | "pro_days"
  | "cash_bank"
  | "phone_card";

export type RedeemRewardCode =
  | "streak_freeze_1x"
  | "pro_7d"
  | "pro_30d"
  | "cash_20k";

export type PayoutStatusCode = "pending" | "completed" | "rejected";

export interface WheelSliceItem {
  code: string;
  label: string;
  short_label: string;
  prize_type: WheelPrizeType;
  value_amount: number;
  weight: number;
  monthly_limit: number | null;
  remaining_stock: number | null;
  stock_month: string | null;
  requires_payout: boolean;
  min_active_days: number;
  color_hex: string;
  is_active: boolean;
  sort_order: number;
}

export interface RedeemCatalogItem {
  code: RedeemRewardCode;
  title: string;
  shortTitle: string;
  points: number;
  description: string;
  badge?: string;
  durationDays?: number;
  cashValueVnd?: number;
  requiresPayout?: boolean;
}

export interface UnclaimedPayoutItem {
  source: "spin" | "redemption";
  id: string;
  prize_code: string;
  prize_label: string;
  amount_vnd: number;
  created_at: string;
}

export interface RewardPayoutRecord {
  id: string;
  user_id: string;
  spin_id: string | null;
  redemption_id: string | null;
  prize_code: string;
  prize_label: string;
  amount_vnd: number;
  payout_method: string;
  bank_code: string | null;
  bank_account: string | null;
  bank_account_name: string | null;
  status: PayoutStatusCode;
  admin_note: string | null;
  processed_at: string | null;
  created_at: string;
}

export interface RedemptionHistoryItem {
  id: string;
  reward_code: string;
  points_spent: number;
  reward_label: string;
  created_at: string;
}

export interface SavedBankInfo {
  bank_bin: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;
}

export interface RewardStoreStateDTO {
  ting_coins: number;
  streak_freezes: number;
  plan: "free" | "pro";
  is_pro: boolean;
  is_lifetime: boolean;
  pro_expires_at: string | null;
  spin_cost_points: number;
  daily_spin_limit: number;
  spins_today: number;
  remaining_spins_today: number;
  allow_cash_redeem: boolean;
  prizes: WheelSliceItem[];
  redeem_items: RedeemCatalogItem[];
  unclaimed_payouts: UnclaimedPayoutItem[];
  payout_requests: RewardPayoutRecord[];
  redemption_history: RedemptionHistoryItem[];
  saved_bank: SavedBankInfo;
}

export interface SpinApiSuccessDTO {
  ok: true;
  spin_id: string;
  prize_code: string;
  prize_label: string;
  short_label: string;
  prize_type: WheelPrizeType;
  value_amount: number;
  requires_payout: boolean;
  is_miss: boolean;
  points_spent: number;
  ting_coins: number;
  streak_freezes: number;
  plan: "free" | "pro";
  pro_expires_at: string | null;
  spins_today: number;
  daily_spin_limit: number;
  remaining_spins_today: number;
  message: string;
}

export interface RedeemApiSuccessDTO {
  ok: true;
  redemption_id: string;
  reward_code: RedeemRewardCode;
  reward_label: string;
  points_spent: number;
  requires_payout: boolean;
  cash_value_vnd: number;
  ting_coins: number;
  streak_freezes: number;
  plan: "free" | "pro";
  is_pro: boolean;
  pro_expires_at: string | null;
  message: string;
  redemption: RedemptionHistoryItem;
}

export const DEFAULT_SPIN_COST_POINTS = 20;
export const DEFAULT_DAILY_SPIN_LIMIT = 2;
export const CASH_PRIZE_VALUE_VND = 20_000;
export const CASH_PRIZE_MIN_ACTIVE_DAYS = 7;
export const CASH_PRIZE_MAX_WINS_PER_MONTH = 1;
export const MONTHLY_REWARD_HARD_CAP_VND = 50_000;

export const CANONICAL_WHEEL_CODES = [
  "miss_1",
  "points_15",
  "shield_1x",
  "pro_7d",
  "miss_2",
  "points_30",
  "pro_30d",
  "cash_20k",
] as const;

export const CANONICAL_WHEEL_SLICES: readonly WheelSliceItem[] = [
  {
    code: "miss_1",
    label: "Chúc may mắn",
    short_label: "May mắn",
    prize_type: "miss",
    value_amount: 0,
    weight: 20,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    requires_payout: false,
    min_active_days: 0,
    color_hex: "#F1F5F9",
    is_active: true,
    sort_order: 1,
  },
  {
    code: "points_15",
    label: "+15 Điểm Ting",
    short_label: "+15 điểm",
    prize_type: "points",
    value_amount: 15,
    weight: 25,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    requires_payout: false,
    min_active_days: 0,
    color_hex: "#10B981",
    is_active: true,
    sort_order: 2,
  },
  {
    code: "shield_1x",
    label: "Khiên giữ chuỗi",
    short_label: "Khiên x1",
    prize_type: "shield",
    value_amount: 1,
    weight: 12,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    requires_payout: false,
    min_active_days: 0,
    color_hex: "#0D9488",
    is_active: true,
    sort_order: 3,
  },
  {
    code: "pro_7d",
    label: "TingVí Pro 7 ngày",
    short_label: "Pro 7 ngày",
    prize_type: "pro_days",
    value_amount: 7,
    weight: 10,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    requires_payout: false,
    min_active_days: 0,
    color_hex: "#3730A3",
    is_active: true,
    sort_order: 4,
  },
  {
    code: "miss_2",
    label: "Lần sau nhé",
    short_label: "Lần sau",
    prize_type: "miss",
    value_amount: 0,
    weight: 15,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    requires_payout: false,
    min_active_days: 0,
    color_hex: "#E2E8F0",
    is_active: true,
    sort_order: 5,
  },
  {
    code: "points_30",
    label: "+30 Điểm Ting",
    short_label: "+30 điểm",
    prize_type: "points",
    value_amount: 30,
    weight: 12,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    requires_payout: false,
    min_active_days: 0,
    color_hex: "#047857",
    is_active: true,
    sort_order: 6,
  },
  {
    code: "pro_30d",
    label: "TingVí Pro 1 tháng",
    short_label: "Pro 1 tháng",
    prize_type: "pro_days",
    value_amount: 30,
    weight: 4,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    requires_payout: false,
    min_active_days: 0,
    color_hex: "#1E293B",
    is_active: true,
    sort_order: 7,
  },
  {
    code: "cash_20k",
    label: "Lì xì 20.000đ",
    short_label: "Lì xì 20K",
    prize_type: "cash_bank",
    value_amount: CASH_PRIZE_VALUE_VND,
    weight: 2,
    monthly_limit: 2,
    remaining_stock: 2,
    stock_month: null,
    requires_payout: true,
    min_active_days: CASH_PRIZE_MIN_ACTIVE_DAYS,
    color_hex: "#D97706",
    is_active: true,
    sort_order: 8,
  },
] as const;

export const REDEEM_CATALOG: readonly RedeemCatalogItem[] = [
  {
    code: "streak_freeze_1x",
    title: "Khiên giữ chuỗi",
    shortTitle: "Khiên giữ chuỗi",
    points: 80,
    description: "Tự giữ chuỗi ghi chép khi bạn lỡ quên 1 ngày.",
  },
  {
    code: "pro_7d",
    title: "TingVí Pro 7 ngày",
    shortTitle: "Pro 7 ngày",
    points: 300,
    durationDays: 7,
    badge: "Phổ biến",
    description:
      "Mở toàn bộ tính năng Pro trong 7 ngày, cộng dồn nếu đang dùng Pro.",
  },
  {
    code: "pro_30d",
    title: "TingVí Pro 1 tháng",
    shortTitle: "Pro 1 tháng",
    points: 1000,
    durationDays: 30,
    description:
      "Mở toàn bộ tính năng Pro trong 30 ngày, cộng dồn nếu đang dùng Pro.",
  },
  {
    code: "cash_20k",
    title: "Lì xì 20.000đ",
    shortTitle: "Lì xì 20K",
    points: 1200,
    cashValueVnd: CASH_PRIZE_VALUE_VND,
    requiresPayout: true,
    description: "Chuyển khoản trực tiếp qua VietQR.",
  },
] as const;

export function isValidRedeemCode(raw: unknown): raw is RedeemRewardCode {
  return (
    raw === "streak_freeze_1x" ||
    raw === "pro_7d" ||
    raw === "pro_30d" ||
    raw === "cash_20k"
  );
}

export function normalizePrizeType(raw: unknown): WheelPrizeType {
  const val = String(raw ?? "").trim();
  if (
    val === "miss" ||
    val === "points" ||
    val === "shield" ||
    val === "pro_days" ||
    val === "cash_bank" ||
    val === "phone_card"
  ) {
    return val;
  }
  return "points";
}

/**
 * Chuẩn hóa danh sách lát đĩa quay luôn đủ đúng 8 mã chuẩn theo thứ tự 1..8,
 * giữ lại trọng số/trạng thái mới nhất từ `public.wheel_prizes` trên Supabase.
 */
export function buildOrderedWheelSlices(
  dbRows: Array<Record<string, unknown>>
): WheelSliceItem[] {
  const byCode = new Map<string, Record<string, unknown>>();
  for (const row of dbRows) {
    const code = String(row.code ?? "").trim();
    if (code) byCode.set(code, row);
  }

  return CANONICAL_WHEEL_SLICES.map((base) => {
    const row = byCode.get(base.code);
    if (!row) return { ...base };

    const rawValue = Number(row.value_amount ?? row.reward_value ?? base.value_amount);
    const rawWeight = Number(row.weight ?? base.weight);
    const rawMinDays = Number(row.min_active_days ?? base.min_active_days);
    const rawSort = Number(row.sort_order ?? base.sort_order);

    return {
      code: base.code,
      label: String(row.label ?? row.name ?? base.label).trim() || base.label,
      short_label:
        String(row.short_label ?? base.short_label).trim() || base.short_label,
      prize_type: base.prize_type,
      value_amount:
        base.prize_type === "miss"
          ? 0
          : Number.isFinite(rawValue) && rawValue > 0
            ? Math.trunc(rawValue)
            : base.value_amount,
      weight:
        Number.isFinite(rawWeight) && rawWeight >= 0
          ? Math.trunc(rawWeight)
          : base.weight,
      monthly_limit:
        row.monthly_limit !== null && row.monthly_limit !== undefined
          ? Math.max(0, Math.trunc(Number(row.monthly_limit) || 0))
          : base.monthly_limit,
      remaining_stock:
        row.remaining_stock !== null && row.remaining_stock !== undefined
          ? Math.max(0, Math.trunc(Number(row.remaining_stock) || 0))
          : base.remaining_stock,
      stock_month:
        typeof row.stock_month === "string" && row.stock_month.trim().length > 0
          ? row.stock_month.trim()
          : null,
      requires_payout:
        typeof row.requires_payout === "boolean"
          ? row.requires_payout
          : base.requires_payout,
      min_active_days:
        Number.isFinite(rawMinDays) && rawMinDays >= 0
          ? Math.trunc(rawMinDays)
          : base.min_active_days,
      color_hex:
        typeof row.color_hex === "string" && row.color_hex.trim().length > 0
          ? row.color_hex.trim()
          : typeof row.color === "string" && row.color.trim().length > 0
            ? row.color.trim()
            : base.color_hex,
      is_active:
        row.is_active === undefined || row.is_active === null
          ? base.is_active
          : Boolean(row.is_active),
      sort_order: Number.isFinite(rawSort) ? Math.trunc(rawSort) : base.sort_order,
    };
  }).sort((a, b) => a.sort_order - b.sort_order);
}

/**
 * Tính góc xoay cộng dồn (thuận chiều kim đồng hồ) sao cho tâm lát `targetIndex`
 * dừng chính xác ngay dưới mũi tên ở đỉnh 12 giờ sau `extraTurns` vòng quay.
 */
export function computeWheelTargetRotation(
  currentAngleDeg: number,
  targetIndex: number,
  totalSlices = 8,
  extraTurns = 5
): number {
  const safeTotal = Math.max(1, totalSlices);
  const sliceAngle = 360 / safeTotal;
  const safeIndex = ((targetIndex % safeTotal) + safeTotal) % safeTotal;
  const targetMod = (360 - ((safeIndex * sliceAngle) % 360)) % 360;
  const currentMod = ((currentAngleDeg % 360) + 360) % 360;
  const offsetToTargetCenter = (targetMod - currentMod + 360) % 360;
  return currentAngleDeg + extraTurns * 360 + offsetToTargetCenter;
}

export interface CashBudgetCheckInput {
  monthlyBudgetVnd: number;
  revenueSharePercent: number;
  seedBudgetVnd: number;
  weeklyCapVnd: number;
  emergencyPauseCashPrizes: boolean;
  proRevenueMonthVnd: number;
  monthlyCommittedVnd: number;
  weeklyCommittedVnd: number;
  activeDays30d: number;
  cashWinsThisMonth: number;
  minActiveDays?: number;
  cashValueVnd?: number;
}

export interface CashBudgetCheckResult {
  allowCash: boolean;
  lockedByBudget: boolean;
  effectiveMonthlyBudgetVnd: number;
  remainingMonthlyVnd: number;
  remainingWeeklyVnd: number;
}

/**
 * Kiểm tra khóa lỗ 100% ở backend trước khi truyền `p_allow_cash` xuống RPC:
 * - Trần cứng 50.000đ/tháng
 * - Quỹ mở = min(monthly_budget_vnd, seed_budget_vnd + floor(proRevenueMonthVnd * revenue_share_percent / 100))
 * - Khả dụng tháng >= 20.000đ, hạn mức tuần >= 20.000đ, chưa khóa khẩn cấp, user đủ ngày hoạt động & tối đa 1 suất/tháng.
 */
export function evaluateCashBudgetAllowance(
  input: CashBudgetCheckInput
): CashBudgetCheckResult {
  const cashValue = Math.max(
    1_000,
    Math.trunc(Number(input.cashValueVnd ?? CASH_PRIZE_VALUE_VND))
  );
  const hardCap = Math.min(
    MONTHLY_REWARD_HARD_CAP_VND,
    Math.max(0, Math.floor(Number(input.monthlyBudgetVnd) || 0))
  );
  const sharePct = Math.min(
    100,
    Math.max(0, Math.floor(Number(input.revenueSharePercent) || 0))
  );
  const seed = Math.max(0, Math.floor(Number(input.seedBudgetVnd) || 0));
  const proRev = Math.max(0, Math.floor(Number(input.proRevenueMonthVnd) || 0));
  const earnedBudget = seed + Math.floor((proRev * sharePct) / 100);
  const effectiveMonthlyBudgetVnd = Math.min(hardCap, earnedBudget);

  const monthlyCommitted = Math.max(
    0,
    Math.round(Number(input.monthlyCommittedVnd) || 0)
  );
  const weeklyCommitted = Math.max(
    0,
    Math.round(Number(input.weeklyCommittedVnd) || 0)
  );
  const weeklyCap = Math.max(0, Math.floor(Number(input.weeklyCapVnd) || 0));

  const remainingMonthlyVnd = Math.max(
    0,
    effectiveMonthlyBudgetVnd - monthlyCommitted
  );
  const remainingWeeklyVnd =
    weeklyCap > 0
      ? Math.max(0, weeklyCap - weeklyCommitted)
      : remainingMonthlyVnd;

  const budgetReady =
    !input.emergencyPauseCashPrizes &&
    remainingMonthlyVnd >= cashValue &&
    (weeklyCap <= 0 || remainingWeeklyVnd >= cashValue);

  const minDays = Math.max(
    0,
    Math.floor(Number(input.minActiveDays ?? CASH_PRIZE_MIN_ACTIVE_DAYS))
  );
  const activeDays = Math.max(0, Math.floor(Number(input.activeDays30d) || 0));
  const winsMonth = Math.max(0, Math.floor(Number(input.cashWinsThisMonth) || 0));

  const userEligible =
    activeDays >= minDays && winsMonth < CASH_PRIZE_MAX_WINS_PER_MONTH;

  return {
    allowCash: budgetReady && userEligible,
    lockedByBudget: !budgetReady,
    effectiveMonthlyBudgetVnd,
    remainingMonthlyVnd,
    remainingWeeklyVnd,
  };
}

export function buildSpinResultMessage(params: {
  prizeCode: string;
  prizeLabel: string;
  prizeType: WheelPrizeType;
  valueAmount: number;
}): string {
  if (params.prizeType === "miss") {
    return params.prizeCode === "miss_2"
      ? "Chưa trúng lần này. Chúc bạn may mắn ở lượt quay tiếp theo!"
      : "Chúc bạn may mắn lần sau nhé!";
  }
  if (params.prizeType === "points") {
    return `Chúc mừng bạn nhận ngay +${params.valueAmount} Điểm Ting!`;
  }
  if (params.prizeType === "shield") {
    return `Đã cộng +${params.valueAmount} Khiên giữ chuỗi vào tài khoản!`;
  }
  if (params.prizeType === "pro_days") {
    return `Đã kích hoạt +${params.valueAmount} ngày TingVí Pro (tự cộng dồn hạn hiện tại)!`;
  }
  return `Chúc mừng bạn trúng ${params.prizeLabel}! Điền thông tin ngân hàng để nhận chuyển khoản VietQR nhé.`;
}

export function mapRewardApiErrorMessage(
  code: string | undefined,
  options?: {
    spinCost?: number;
    requiredPoints?: number;
    fallback?: string;
  }
): string {
  switch (code) {
    case "INSUFFICIENT_POINTS": {
      if (options?.requiredPoints && options.requiredPoints > 0) {
        return `Bạn cần ${options.requiredPoints.toLocaleString("vi-VN")} Điểm Ting để đổi món quà này.`;
      }
      const cost = options?.spinCost ?? DEFAULT_SPIN_COST_POINTS;
      return `Bạn cần ${cost} Điểm Ting để quay.`;
    }
    case "DAILY_LIMIT_REACHED":
      return "Bạn đã hết lượt quay hôm nay.";
    case "ALREADY_LIFETIME":
      return "Bạn đang sở hữu TingVí Pro Trọn đời rồi.";
    case "CASH_BUDGET_LOCKED":
      return "Lì xì 20.000đ tạm mở theo quỹ tháng.";
    case "NO_PRIZES_AVAILABLE":
      return "Vòng quay đang được cập nhật phần thưởng, bạn thử lại sau nhé.";
    case "RATE_LIMITED":
      return "Bạn thao tác hơi nhanh, chờ vài giây rồi thử lại nhé.";
    case "UNAUTHORIZED":
      return "Phiên đăng nhập đã hết hạn. Bạn đăng nhập lại giúp TingVí nhé.";
    default:
      if (options?.fallback) return options.fallback;
      return code ? `Lỗi hệ thống (Mã: ${code})` : "Lỗi hệ thống, bạn thử lại nhé.";
  }
}
