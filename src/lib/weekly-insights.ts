import {
  formatISODate,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";

function addDaysISO(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseISODate(isoDate);
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatISODate(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate()
  );
}
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { getTxCategoryMeta, getVnDateKey } from "@/src/lib/wallets";
import type { TransactionType } from "@/types/database";

export interface InsightTxInput {
  type: TransactionType;
  amount: number;
  category: string;
  occurred_at: string;
}

export interface InsightRecurringInput {
  name: string;
  amount: number;
  split_count?: number;
  days_left?: number;
  status?: string;
}

export interface WeeklyTopCategory {
  category: string;
  label: string;
  emoji: string;
  amount: number;
  count: number;
}

export interface WeeklyInsightResult {
  thisWeekExpense: number;
  prevWeekExpense: number;
  /** % tăng/giảm so với 7 ngày trước đó (null nếu tuần trước = 0) */
  deltaPercent: number | null;
  topCategory: WeeklyTopCategory | null;
  tone: "cheer" | "gentle" | "empty";
  message: string;
}

/**
 * Phân tích chi tiêu 7 ngày gần nhất so với 7 ngày trước đó + hóa đơn sắp đến hạn
 * để Bé Ví sinh 1 câu nhắc khéo tự nhiên, ngắn gọn (tối đa 2 dòng, 0 chi phí ngoài).
 */
export function buildWeeklyInsight(params: {
  transactions: InsightTxInput[];
  recurringItems?: InsightRecurringInput[];
  todayISO?: string;
}): WeeklyInsightResult {
  const todayISO = params.todayISO ?? getTodayInHoChiMinh();
  const thisWeekStart = addDaysISO(todayISO, -6); // 7 ngày: [today-6 .. today]
  const prevWeekStart = addDaysISO(todayISO, -13); // 7 ngày trước: [today-13 .. today-7]
  const prevWeekEnd = addDaysISO(todayISO, -7);

  let thisWeekExpense = 0;
  let prevWeekExpense = 0;
  const catMap = new Map<string, { amount: number; count: number }>();

  for (const tx of params.transactions) {
    if (tx.type !== "expense") continue;
    const amount = Math.max(0, Math.round(tx.amount || 0));
    if (amount <= 0) continue;

    const dateKey = getVnDateKey(tx.occurred_at);
    if (dateKey >= thisWeekStart && dateKey <= todayISO) {
      thisWeekExpense += amount;
      const cur = catMap.get(tx.category) ?? { amount: 0, count: 0 };
      cur.amount += amount;
      cur.count += 1;
      catMap.set(tx.category, cur);
    } else if (dateKey >= prevWeekStart && dateKey <= prevWeekEnd) {
      prevWeekExpense += amount;
    }
  }

  let topCategory: WeeklyTopCategory | null = null;
  for (const [catId, stats] of catMap.entries()) {
    if (!topCategory || stats.amount > topCategory.amount) {
      const meta = getTxCategoryMeta(catId, "expense");
      topCategory = {
        category: catId,
        label: meta.label,
        emoji: meta.emoji,
        amount: stats.amount,
        count: stats.count,
      };
    }
  }

  const deltaPercent =
    prevWeekExpense > 0
      ? Math.round(((thisWeekExpense - prevWeekExpense) / prevWeekExpense) * 100)
      : null;

  const upcomingBill = (params.recurringItems ?? [])
    .filter(
      (it) =>
        (!it.status || it.status === "active") &&
        typeof it.days_left === "number" &&
        it.days_left >= 0 &&
        it.days_left <= 7
    )
    .sort((a, b) => (a.days_left ?? 99) - (b.days_left ?? 99))[0];

  // 1. Chưa có dữ liệu chi tiêu tuần này
  if (thisWeekExpense === 0) {
    return {
      thisWeekExpense: 0,
      prevWeekExpense,
      deltaPercent,
      topCategory: null,
      tone: "empty",
      message:
        "Tuần này sổ đang sạch tinh! Bấm dấu + ghi khoản đầu tiên để Bé Ví nhận thêm 5 Xu nhé.",
    };
  }

  // 2. Chi ít hơn tuần trước >= 10% -> Khen cực nhiệt tình!
  if (deltaPercent !== null && deltaPercent <= -10) {
    const savedPct = Math.abs(deltaPercent);
    return {
      thisWeekExpense,
      prevWeekExpense,
      deltaPercent,
      topCategory,
      tone: "cheer",
      message: `Tuần này bạn chi ít hơn tuần trước ${savedPct}% — đỉnh quá, thưởng Bé Ví 1 cái mũ mới thôi!`,
    };
  }

  // 3. Có danh mục nổi bật + có hóa đơn sắp đến hạn trong 7 ngày tới
  if (
    topCategory &&
    upcomingBill &&
    (topCategory.category === "snack" ||
      topCategory.category === "shopping" ||
      topCategory.category === "entertainment")
  ) {
    const amtText = formatShortCompactVnd(topCategory.amount);
    const tipPart =
      topCategory.category === "snack"
        ? `bớt 2 ly trà sữa là dư tiền đóng ${upcomingBill.name} rồi nha!`
        : `kìm tay nhẹ một xíu là dư đóng ${upcomingBill.name} liền!`;
    return {
      thisWeekExpense,
      prevWeekExpense,
      deltaPercent,
      topCategory,
      tone: "gentle",
      message: `Tuần này ${topCategory.label} đang dẫn đầu (${amtText}), ${tipPart}`,
    };
  }

  // 4. Chi tăng mạnh so với tuần trước (>= 15%)
  if (deltaPercent !== null && deltaPercent >= 15 && topCategory) {
    const amtText = formatShortCompactVnd(topCategory.amount);
    return {
      thisWeekExpense,
      prevWeekExpense,
      deltaPercent,
      topCategory,
      tone: "gentle",
      message: `Tuần này bạn tiêu tăng ${deltaPercent}% so với tuần trước, nhiều nhất là ${topCategory.label} (${amtText}) đó nha!`,
    };
  }

  // 5. Trạng thái bình ổn hoặc tuần đầu tiên có dữ liệu
  if (topCategory) {
    const amtText = formatShortCompactVnd(topCategory.amount);
    return {
      thisWeekExpense,
      prevWeekExpense,
      deltaPercent,
      topCategory,
      tone: "cheer",
      message: `Tuần này bạn chi ${formatShortCompactVnd(thisWeekExpense)}, dẫn đầu là ${topCategory.emoji} ${topCategory.label} (${amtText}). Giữ nhịp này nha!`,
    };
  }

  return {
    thisWeekExpense,
    prevWeekExpense,
    deltaPercent,
    topCategory,
    tone: "cheer",
    message: `Tuần này bạn chi ${formatShortCompactVnd(thisWeekExpense)} — ví vẫn đang rất ổn áp!`,
  };
}
