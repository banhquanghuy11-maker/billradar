import {
  daysInMonth,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";
import type { TransactionType, WalletType } from "@/types/database";

export interface WalletDTO {
  id: string;
  user_id: string;
  name: string;
  type: WalletType;
  balance: number;
  icon: string;
  color: WalletColorKey;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface TransactionDTO {
  id: string;
  user_id: string;
  wallet_id: string | null;
  wallet_name?: string | null;
  wallet_color?: WalletColorKey | null;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  occurred_at: string;
  created_at: string;
}

export type WalletColorKey =
  | "emerald"
  | "sky"
  | "pink"
  | "amber"
  | "violet"
  | "rose";

export interface TxCategoryMeta {
  id: string;
  type: TransactionType;
  label: string;
  emoji: string;
  colorHex: string;
  softBgClass: string;
  textClass: string;
}

export const EXPENSE_CATEGORIES: TxCategoryMeta[] = [
  {
    id: "food",
    type: "expense",
    label: "Ăn uống",
    emoji: "🍜",
    colorHex: "#F59E0B",
    softBgClass: "bg-[#FEF3C7] dark:bg-amber-950/60",
    textClass: "text-amber-700 dark:text-amber-300",
  },
  {
    id: "snack",
    type: "expense",
    label: "Ăn vặt",
    emoji: "🧋",
    colorHex: "#FB7185",
    softBgClass: "bg-[#FFE4EC] dark:bg-rose-950/60",
    textClass: "text-rose-700 dark:text-rose-300",
  },
  {
    id: "transport",
    type: "expense",
    label: "Di chuyển",
    emoji: "⛽",
    colorHex: "#0EA5E9",
    softBgClass: "bg-[#E0F2FE] dark:bg-sky-950/60",
    textClass: "text-sky-700 dark:text-sky-300",
  },
  {
    id: "shopping",
    type: "expense",
    label: "Mua sắm",
    emoji: "🛍️",
    colorHex: "#EC4899",
    softBgClass: "bg-[#FCE7F3] dark:bg-pink-950/60",
    textClass: "text-pink-700 dark:text-pink-300",
  },
  {
    id: "home",
    type: "expense",
    label: "Nhà cửa",
    emoji: "🏠",
    colorHex: "#8B5CF6",
    softBgClass: "bg-[#F3E8FF] dark:bg-violet-950/60",
    textClass: "text-violet-700 dark:text-violet-300",
  },
  {
    id: "entertainment",
    type: "expense",
    label: "Giải trí",
    emoji: "🎮",
    colorHex: "#6366F1",
    softBgClass: "bg-[#E0E7FF] dark:bg-indigo-950/60",
    textClass: "text-indigo-700 dark:text-indigo-300",
  },
  {
    id: "health",
    type: "expense",
    label: "Sức khỏe",
    emoji: "💊",
    colorHex: "#10B981",
    softBgClass: "bg-[#E8FBF3] dark:bg-emerald-950/60",
    textClass: "text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "other",
    type: "expense",
    label: "Khác",
    emoji: "✨",
    colorHex: "#94A3B8",
    softBgClass: "bg-muted",
    textClass: "text-slate-600 dark:text-slate-300",
  },
];

export const INCOME_CATEGORIES: TxCategoryMeta[] = [
  {
    id: "salary",
    type: "income",
    label: "Lương / Làm thêm",
    emoji: "💼",
    colorHex: "#10B981",
    softBgClass: "bg-[#E8FBF3] dark:bg-emerald-950/60",
    textClass: "text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "bonus",
    type: "income",
    label: "Thưởng / Quà",
    emoji: "🎁",
    colorHex: "#F59E0B",
    softBgClass: "bg-[#FEF3C7] dark:bg-amber-950/60",
    textClass: "text-amber-700 dark:text-amber-300",
  },
  {
    id: "other_income",
    type: "income",
    label: "Khác",
    emoji: "💸",
    colorHex: "#0EA5E9",
    softBgClass: "bg-[#E0F2FE] dark:bg-sky-950/60",
    textClass: "text-sky-700 dark:text-sky-300",
  },
];

export const ALL_TX_CATEGORIES: TxCategoryMeta[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
];

export const BALANCE_ADJUSTMENT_CATEGORY = "balance_adjustment" as const;

export const BALANCE_ADJUSTMENT_META: TxCategoryMeta = {
  id: BALANCE_ADJUSTMENT_CATEGORY,
  type: "expense",
  label: "Điều chỉnh số dư",
  emoji: "⚖️",
  colorHex: "#64748B",
  softBgClass: "bg-slate-100 dark:bg-slate-800/70",
  textClass: "text-slate-600 dark:text-slate-300",
};

export function isBalanceAdjustmentCategory(
  categoryId: string | null | undefined
): boolean {
  return categoryId === BALANCE_ADJUSTMENT_CATEGORY;
}

export function getTxCategoryMeta(
  categoryId: string | null | undefined,
  type: TransactionType = "expense"
): TxCategoryMeta {
  if (categoryId === BALANCE_ADJUSTMENT_CATEGORY) {
    return { ...BALANCE_ADJUSTMENT_META, type };
  }
  const found = ALL_TX_CATEGORIES.find((c) => c.id === categoryId);
  if (found) return found;
  return type === "income"
    ? INCOME_CATEGORIES[INCOME_CATEGORIES.length - 1]
    : EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export interface ReconcilePlan {
  currentBalance: number;
  actualBalance: number;
  delta: number;
  absDelta: number;
  type: TransactionType;
  needsAdjustment: boolean;
  category: typeof BALANCE_ADJUSTMENT_CATEGORY;
}

/**
 * Tính chênh lệch khớp số dư thực tế (actual - current) mà không làm méo biểu đồ chi tiêu.
 */
export function computeReconcilePlan(
  currentBalance: number,
  actualBalance: number
): ReconcilePlan {
  const safeCurrent = Math.round(Number(currentBalance) || 0);
  const safeActual = Math.round(Number(actualBalance) || 0);
  const delta = safeActual - safeCurrent;
  return {
    currentBalance: safeCurrent,
    actualBalance: safeActual,
    delta,
    absDelta: Math.abs(delta),
    type: delta < 0 ? "expense" : "income",
    needsAdjustment: delta !== 0,
    category: BALANCE_ADJUSTMENT_CATEGORY,
  };
}

export interface TxSummaryComputation {
  totalExpense: number;
  totalIncome: number;
  categoryTotals: Map<string, { amount: number; count: number }>;
  realTxCount: number;
}

/**
 * Tổng hợp Thu/Chi & cơ cấu danh mục cho biểu đồ — BẮT BUỘC loại trừ `balance_adjustment`
 * để các lần khớp số dư sau khi quên ghi không làm lệch báo cáo Ăn uống / Mua sắm.
 */
export function summarizeTransactionsExcludingAdjustments(
  transactions: Array<{
    type: string;
    amount: number;
    category?: string | null;
  }>
): TxSummaryComputation {
  let totalExpense = 0;
  let totalIncome = 0;
  let realTxCount = 0;
  const categoryTotals = new Map<string, { amount: number; count: number }>();

  for (const tx of transactions) {
    if (isBalanceAdjustmentCategory(tx.category)) continue;
    const amt = Math.max(0, Math.round(Number(tx.amount) || 0));
    if (amt <= 0) continue;
    realTxCount += 1;

    if (tx.type === "income") {
      totalIncome += amt;
    } else {
      totalExpense += amt;
      const catKey = tx.category || "other";
      const curr = categoryTotals.get(catKey) ?? { amount: 0, count: 0 };
      curr.amount += amt;
      curr.count += 1;
      categoryTotals.set(catKey, curr);
    }
  }

  return { totalExpense, totalIncome, categoryTotals, realTxCount };
}

/**
 * Kiểm tra giao dịch gần nhất của người dùng đã quá ngưỡng giờ (mặc định 48 giờ) hay chưa
 * để hiện 1 dòng gợi ý nhẹ "Khớp nhanh số dư trong 3 giây?".
 */
export function hasStaleTrackingGap(
  transactions: Array<{ occurred_at: string }>,
  nowMs: number = Date.now(),
  thresholdHours = 48
): boolean {
  if (!transactions || transactions.length === 0) return false;
  let latestMs = -Infinity;
  for (const tx of transactions) {
    const ms = Date.parse(tx.occurred_at);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
    }
  }
  if (!Number.isFinite(latestMs)) return false;
  return nowMs - latestMs >= thresholdHours * 60 * 60 * 1000;
}

export const DEFAULT_WALLETS_SEED: Array<{
  name: string;
  type: WalletType;
  balance: number;
  icon: string;
  color: WalletColorKey;
  is_default: boolean;
}> = [
  {
    name: "Tiền mặt",
    type: "cash",
    balance: 0,
    icon: "cash",
    color: "emerald",
    is_default: true,
  },
  {
    name: "Ngân hàng",
    type: "bank",
    balance: 0,
    icon: "bank",
    color: "sky",
    is_default: false,
  },
  {
    name: "Ví điện tử",
    type: "ewallet",
    balance: 0,
    icon: "ewallet",
    color: "pink",
    is_default: false,
  },
];

export const WALLET_COLOR_OPTIONS: Array<{
  key: WalletColorKey;
  label: string;
  emoji: string;
  cardBg: string;
  badgeBg: string;
  swatchClass: string;
}> = [
  {
    key: "emerald",
    label: "Xanh ngọc",
    emoji: "💵",
    cardBg:
      "border-emerald-200 bg-gradient-to-br from-[#E8FBF3] via-white to-white dark:border-emerald-900/70 dark:from-emerald-950/45 dark:via-card dark:to-card",
    badgeBg:
      "bg-emerald-500 text-white",
    swatchClass: "bg-emerald-500",
  },
  {
    key: "sky",
    label: "Xanh trời",
    emoji: "🏦",
    cardBg:
      "border-sky-200 bg-gradient-to-br from-[#E0F2FE] via-white to-white dark:border-sky-900/70 dark:from-sky-950/45 dark:via-card dark:to-card",
    badgeBg:
      "bg-sky-500 text-white",
    swatchClass: "bg-sky-500",
  },
  {
    key: "pink",
    label: "Hồng dâu",
    emoji: "📱",
    cardBg:
      "border-pink-200 bg-gradient-to-br from-[#FFE4EC] via-white to-white dark:border-pink-900/70 dark:from-pink-950/45 dark:via-card dark:to-card",
    badgeBg:
      "bg-rose-500 text-white",
    swatchClass: "bg-rose-400",
  },
  {
    key: "amber",
    label: "Vàng bơ",
    emoji: "🐷",
    cardBg:
      "border-amber-200 bg-gradient-to-br from-[#FEF3C7] via-white to-white dark:border-amber-900/70 dark:from-amber-950/45 dark:via-card dark:to-card",
    badgeBg:
      "bg-amber-500 text-white",
    swatchClass: "bg-amber-400",
  },
  {
    key: "violet",
    label: "Tím oải hương",
    emoji: "💳",
    cardBg:
      "border-violet-200 bg-gradient-to-br from-[#F3E8FF] via-white to-white dark:border-violet-900/70 dark:from-violet-950/45 dark:via-card dark:to-card",
    badgeBg:
      "bg-violet-500 text-white",
    swatchClass: "bg-violet-500",
  },
  {
    key: "rose",
    label: "San hô",
    emoji: "🎀",
    cardBg:
      "border-rose-200 bg-gradient-to-br from-[#FFE4E6] via-white to-white dark:border-rose-900/70 dark:from-rose-950/45 dark:via-card dark:to-card",
    badgeBg:
      "bg-rose-500 text-white",
    swatchClass: "bg-rose-500",
  },
];

export function getWalletVisual(color: string | null | undefined, type?: string) {
  const found =
    WALLET_COLOR_OPTIONS.find((c) => c.key === color) ??
    WALLET_COLOR_OPTIONS[0];
  const emoji =
    type === "bank"
      ? "🏦"
      : type === "ewallet"
        ? "📱"
        : type === "cash"
          ? "💵"
          : found.emoji;
  return { ...found, emoji };
}

export function normalizeWalletColor(raw: string | null | undefined): WalletColorKey {
  if (
    raw === "emerald" ||
    raw === "sky" ||
    raw === "pink" ||
    raw === "amber" ||
    raw === "violet" ||
    raw === "rose"
  ) {
    return raw;
  }
  return "emerald";
}

export function normalizeWalletType(raw: string | null | undefined): WalletType {
  if (raw === "cash" || raw === "bank" || raw === "ewallet" || raw === "other") {
    return raw;
  }
  return "cash";
}

export interface DailyAllowanceResult {
  /** Số tiền được tiêu mỗi ngày còn lại trong tháng (đã làm tròn đẹp, >= 0) */
  dailyAmount: number;
  /** Tổng ngân sách còn lại cho phần còn lại của tháng (có thể âm) */
  remainingBudget: number;
  /** Số ngày còn lại trong tháng tính cả hôm nay (>= 1) */
  daysRemaining: number;
  /** Tổng đã chi & dự kiến hóa đơn định kỳ tháng này */
  totalCommittedThisMonth: number;
  /** Phần trăm ngân sách đã dùng (0..200) */
  usedPercent: number;
  /** Cảm xúc Bé Ví: happy | worried | alarm */
  mood: "happy" | "worried" | "alarm";
  /** Có đang vượt ngân sách không */
  isOverBudget: boolean;
}

/**
 * Tính chỉ số "Hôm nay được tiêu":
 * (Ngân sách tháng - Tổng hóa đơn định kỳ tháng này - Tổng đã chi hằng ngày trong tháng) / Số ngày còn lại
 */
export function calculateDailyAllowance(params: {
  monthlyBudget: number;
  recurringMonthlyTotal: number;
  dailyExpenseThisMonth: number;
  todayISO?: string;
}): DailyAllowanceResult {
  const budget = Math.max(0, Math.round(params.monthlyBudget || 0));
  const recurring = Math.max(0, Math.round(params.recurringMonthlyTotal || 0));
  const dailySpent = Math.max(0, Math.round(params.dailyExpenseThisMonth || 0));

  const today = params.todayISO ?? getTodayInHoChiMinh();
  const { year, month, day } = parseISODate(today);
  const totalDays = daysInMonth(year, month);
  const daysRemaining = Math.max(1, totalDays - day + 1);

  const totalCommittedThisMonth = recurring + dailySpent;
  const remainingBudget = budget - totalCommittedThisMonth;
  const usedPercent =
    budget > 0 ? Math.round((totalCommittedThisMonth / budget) * 100) : 0;

  let dailyAmount = 0;
  if (remainingBudget > 0) {
    const raw = remainingBudget / daysRemaining;
    dailyAmount = raw >= 1000 ? Math.floor(raw / 1000) * 1000 : Math.round(raw);
  }

  const isOverBudget = remainingBudget <= 0;
  const mood: "happy" | "worried" | "alarm" =
    isOverBudget || usedPercent >= 90
      ? "alarm"
      : usedPercent >= 75
        ? "worried"
        : "happy";

  return {
    dailyAmount,
    remainingBudget,
    daysRemaining,
    totalCommittedThisMonth,
    usedPercent,
    mood,
    isOverBudget,
  };
}

/**
 * Lấy chuỗi YYYY-MM theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) của một mốc ISO hoặc Date.
 */
export function getVnMonthKey(input: string | Date = new Date()): string {
  const d = typeof input === "string" ? new Date(input) : input;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? "2027";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${y}-${m}`;
}

/**
 * Lấy chuỗi YYYY-MM-DD theo múi giờ Việt Nam của một mốc ISO.
 */
export function getVnDateKey(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}
