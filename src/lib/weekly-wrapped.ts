import { formatVND, getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { getMascotEvolution, type MascotStageLevel } from "@/src/lib/mascot-evolution";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import {
  getTxCategoryMeta,
  getVnDateKey,
  isBalanceAdjustmentCategory,
} from "@/src/lib/wallets";

export interface WeeklyTxInput {
  type: string;
  amount: number;
  category: string;
  note: string | null;
  occurred_at: string;
}

export interface SilentLeakInsight {
  key: string;
  label: string;
  emoji: string;
  count: number;
  totalAmount: number;
  sharePercent: number;
  summaryText: string;
  privateSummaryText: string;
}

export interface PeakDayInsight {
  dateKey: string;
  weekdayLabel: string;
  amount: number;
  ratioVsAverage: number;
  summaryText: string;
  privateSummaryText: string;
}

export interface WeeklyWrappedDTO {
  weekRangeLabel: string;
  totalSpent: number;
  totalIncome: number;
  prevWeekSpent: number;
  txCountThisWeek: number;
  percentChangeVsLastWeek: number | null;
  silentLeak: SilentLeakInsight | null;
  peakDay: PeakDayInsight | null;
  discipline: {
    streakCount: number;
    safeDaysCount: number;
    mascotStage: MascotStageLevel;
    mascotTitle: string;
    mascotBadgeEmoji: string;
    mascotXp: number;
    wittyQuote: string;
  };
  referralCode: string | null;
  displayName: string;
}

function stripAccents(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function shiftDateISO(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function formatDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  return `${d}/${m}`;
}

function getVietnameseWeekday(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const map: Record<number, string> = {
    0: "Chủ Nhật",
    1: "Thứ 2",
    2: "Thứ 3",
    3: "Thứ 4",
    4: "Thứ 5",
    5: "Thứ 6",
    6: "Thứ 7",
  };
  return map[dow] ?? "Trong tuần";
}

/**
 * Kiểm tra hôm nay có phải Chủ Nhật (0) hoặc Thứ Hai (1) theo giờ Việt Nam không
 * (để hiện chip "📊 Bản tin tuần" tinh tế trên Trang chủ).
 */
export function isSundayOrMonday(todayISO: string = getTodayInHoChiMinh()): boolean {
  const [y, m, d] = todayISO.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 || dow === 1;
}

const LEAK_BUCKETS: Array<{
  key: string;
  label: string;
  emoji: string;
  keywords: string[];
  categories?: string[];
}> = [
  {
    key: "coffee_tea",
    label: "Trà sữa & Cà phê",
    emoji: "🧋",
    keywords: [
      "tra sua",
      "ca phe",
      "cafe",
      "coffee",
      "tra dao",
      "tra chanh",
      "tra da",
      "matcha",
      "highland",
      "phuc long",
      "katinat",
      "mixue",
    ],
  },
  {
    key: "snacks",
    label: "Ăn vặt & Nước ngọt",
    emoji: "🍿",
    keywords: [
      "an vat",
      "banh trang",
      "kem",
      "che",
      "snack",
      "sting",
      "nuoc ngot",
      "banh ngot",
    ],
    categories: ["snack"],
  },
  {
    key: "delivery_rides",
    label: "Ship đồ & Xe công nghệ",
    emoji: "🛵",
    keywords: ["ship", "grab", "xanh sm", "gojek", "be", "taxi"],
  },
  {
    key: "impulse_shop",
    label: "Mua sắm lặt vặt",
    emoji: "🛍️",
    keywords: ["shopee", "lazada", "tiktok", "tiki"],
    categories: ["shopping"],
  },
];

function detectLeakBucket(tx: WeeklyTxInput): {
  key: string;
  label: string;
  emoji: string;
} {
  const normNote = stripAccents(tx.note || "");
  for (const b of LEAK_BUCKETS) {
    if (b.keywords.some((kw) => normNote.includes(kw))) {
      return { key: b.key, label: b.label, emoji: b.emoji };
    }
  }
  for (const b of LEAK_BUCKETS) {
    if (b.categories?.includes(tx.category)) {
      return { key: b.key, label: b.label, emoji: b.emoji };
    }
  }
  const meta = getTxCategoryMeta(tx.category, "expense");
  return { key: `cat:${meta.id}`, label: meta.label, emoji: meta.emoji };
}

/**
 * Bộ phân tích "Bản tin Chủ Nhật" 7 ngày gần nhất so với 7 ngày trước đó (0đ AI).
 */
export function buildWeeklyWrapped(params: {
  transactions: WeeklyTxInput[];
  todayISO?: string;
  dailyBudgetLimit?: number;
  streakCount?: number;
  mascotXp?: number;
  referralCode?: string | null;
  displayName?: string;
}): WeeklyWrappedDTO {
  const todayISO = params.todayISO ?? getTodayInHoChiMinh();
  const thisWeekStart = shiftDateISO(todayISO, -6); // 7 ngày gần nhất tính cả hôm nay
  const prevWeekStart = shiftDateISO(todayISO, -13);
  const prevWeekEnd = shiftDateISO(todayISO, -7);

  const thisWeekDays = new Set<string>();
  for (let i = 0; i < 7; i += 1) {
    thisWeekDays.add(shiftDateISO(thisWeekStart, i));
  }

  let totalSpent = 0;
  let totalIncome = 0;
  let prevWeekSpent = 0;
  const thisWeekExpenses: Array<WeeklyTxInput & { dateKey: string }> = [];
  const spentByDay = new Map<string, number>();

  for (const day of thisWeekDays) {
    spentByDay.set(day, 0);
  }

  for (const tx of params.transactions) {
    if (isBalanceAdjustmentCategory(tx.category)) continue;
    const amount = Math.max(0, Math.round(Number(tx.amount) || 0));
    if (amount <= 0) continue;
    const dateKey = getVnDateKey(tx.occurred_at);

    if (dateKey >= thisWeekStart && dateKey <= todayISO) {
      if (tx.type === "income") {
        totalIncome += amount;
      } else {
        totalSpent += amount;
        thisWeekExpenses.push({ ...tx, amount, dateKey });
        spentByDay.set(dateKey, (spentByDay.get(dateKey) ?? 0) + amount);
      }
    } else if (dateKey >= prevWeekStart && dateKey <= prevWeekEnd) {
      if (tx.type !== "income") {
        prevWeekSpent += amount;
      }
    }
  }

  const percentChangeVsLastWeek =
    prevWeekSpent > 0
      ? Math.round(((totalSpent - prevWeekSpent) / prevWeekSpent) * 100)
      : null;

  // 1. Phát hiện "Kẻ hút máu âm thầm" (khoản nhỏ lặp >= 2 lần hoặc chiếm tỷ trọng lớn trong ăn vặt/đồ uống)
  const leakMap = new Map<
    string,
    { label: string; emoji: string; count: number; totalAmount: number }
  >();
  for (const tx of thisWeekExpenses) {
    const bucket = detectLeakBucket(tx);
    const cur = leakMap.get(bucket.key) ?? {
      label: bucket.label,
      emoji: bucket.emoji,
      count: 0,
      totalAmount: 0,
    };
    cur.count += 1;
    cur.totalAmount += tx.amount;
    leakMap.set(bucket.key, cur);
  }

  // Ưu tiên nhóm rò rỉ lặp >= 2 lần, nếu không có thì chọn nhóm chi nhiều nhất tuần
  const leakCandidates = Array.from(leakMap.entries()).map(([key, val]) => ({
    key,
    ...val,
  }));
  const repeatedLeaks = leakCandidates
    .filter((c) => c.count >= 2)
    .sort((a, b) => {
      // Ưu tiên các bucket rò rỉ tiền lẻ (trà sữa/ăn vặt/ship) nếu cùng có >= 2 lần
      const aIsLeak = !a.key.startsWith("cat:") ? 1 : 0;
      const bIsLeak = !b.key.startsWith("cat:") ? 1 : 0;
      if (aIsLeak !== bIsLeak) return bIsLeak - aIsLeak;
      return b.totalAmount - a.totalAmount;
    });

  const topLeakRaw =
    repeatedLeaks[0] ??
    leakCandidates.sort((a, b) => b.totalAmount - a.totalAmount)[0] ??
    null;

  const silentLeak: SilentLeakInsight | null =
    topLeakRaw && totalSpent > 0
      ? (() => {
          const sharePercent = Math.max(
            1,
            Math.round((topLeakRaw.totalAmount / totalSpent) * 100)
          );
          return {
            key: topLeakRaw.key,
            label: topLeakRaw.label,
            emoji: topLeakRaw.emoji,
            count: topLeakRaw.count,
            totalAmount: topLeakRaw.totalAmount,
            sharePercent,
            summaryText: `${topLeakRaw.label}: ${topLeakRaw.count} lần · ${formatVND(topLeakRaw.totalAmount)} (${sharePercent}% chi tuần này)`,
            privateSummaryText: `${topLeakRaw.label}: ${topLeakRaw.count} lần (${sharePercent}% tổng chi tuần)`,
          };
        })()
      : null;

  // 2. Ngày "vung tay" nhất tuần
  let peakDateKey: string | null = null;
  let peakAmount = 0;
  for (const [day, amt] of spentByDay.entries()) {
    if (amt > peakAmount) {
      peakAmount = amt;
      peakDateKey = day;
    }
  }

  let peakDay: PeakDayInsight | null = null;
  if (peakDateKey && peakAmount > 0) {
    const otherTotal = totalSpent - peakAmount;
    const otherActiveDays = Array.from(spentByDay.entries()).filter(
      ([d, amt]) => d !== peakDateKey && amt > 0
    ).length;
    const avgOther =
      otherActiveDays > 0 ? otherTotal / otherActiveDays : totalSpent / 7;
    const ratio =
      avgOther > 0
        ? Math.round((peakAmount / avgOther) * 10) / 10
        : 1;
    const weekday = getVietnameseWeekday(peakDateKey);
    const ratioStr = String(ratio).replace(".", ",");
    peakDay = {
      dateKey: peakDateKey,
      weekdayLabel: weekday,
      amount: peakAmount,
      ratioVsAverage: ratio,
      summaryText:
        ratio >= 1.3
          ? `${weekday} tiêu ${formatShortCompactVnd(peakAmount)} — gấp ${ratioStr} lần ngày thường`
          : `${weekday} là ngày chi cao nhất (${formatShortCompactVnd(peakAmount)})`,
      privateSummaryText:
        ratio >= 1.3
          ? `${weekday} là ngày "vung tay" nhất — gấp ${ratioStr} lần ngày thường`
          : `${weekday} là ngày hoạt động sôi nổi nhất tuần`,
    };
  }

  // 3. Điểm sáng kỷ luật & Câu nhận xét dí dỏm của Bé Ví
  const dailyLimit = Math.max(50_000, Math.round(params.dailyBudgetLimit ?? 150_000));
  let safeDaysCount = 0;
  for (const amt of spentByDay.values()) {
    if (amt <= dailyLimit) safeDaysCount += 1;
  }

  const evo = getMascotEvolution(params.mascotXp ?? 0);
  const streakCount = Math.max(0, Math.floor(params.streakCount ?? 0));

  let wittyQuote = "Tuần mới giữ vững phong độ cùng Bé Ví nha!";
  if (totalSpent === 0) {
    wittyQuote = "Tuần này ví êm ru! Nhớ chạm + ghi chi tiêu mỗi ngày nhé!";
  } else if (percentChangeVsLastWeek !== null && percentChangeVsLastWeek <= -15) {
    wittyQuote = `Quá đỉnh! Tiết kiệm hơn tuần trước ${Math.abs(percentChangeVsLastWeek)}% luôn!`;
  } else if (percentChangeVsLastWeek !== null && percentChangeVsLastWeek >= 20) {
    wittyQuote = "Tuần rồi hơi mạnh tay xíu, tuần sau Bé Ví phanh phụ cho!";
  } else if (streakCount >= 7) {
    wittyQuote = `Kỷ luật thép ${streakCount} ngày liền — xứng danh ${evo.title}!`;
  } else if (safeDaysCount >= 5) {
    wittyQuote = `${safeDaysCount}/7 ngày nằm gọn trong hạn mức — rất đáng tự hào!`;
  }

  return {
    weekRangeLabel: `${formatDayMonth(thisWeekStart)} – ${formatDayMonth(todayISO)}`,
    totalSpent,
    totalIncome,
    prevWeekSpent,
    txCountThisWeek: thisWeekExpenses.length,
    percentChangeVsLastWeek,
    silentLeak,
    peakDay,
    discipline: {
      streakCount,
      safeDaysCount,
      mascotStage: evo.stage,
      mascotTitle: evo.title,
      mascotBadgeEmoji: evo.badgeEmoji,
      mascotXp: evo.currentXp,
      wittyQuote,
    },
    referralCode: params.referralCode ?? null,
    displayName: params.displayName?.trim() || "Bạn",
  };
}
