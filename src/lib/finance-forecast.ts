import {
  daysInMonth,
  formatISODate,
  getTodayInHoChiMinh,
} from "@/src/lib/billing-date";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import type { CycleType } from "@/types/database";

export type ForecastStatus = "surplus" | "warning" | "over" | "unset";

export interface MonthForecastInput {
  monthlyBudget: number;
  recurringMonthlyTotal: number;
  dailyExpenseThisMonth: number;
  todayISO?: string;
}

export interface MonthForecastResult {
  status: ForecastStatus;
  dayOfMonth: number;
  daysInMonth: number;
  availableForDaily: number;
  avgDailySpend: number;
  projectedBalance: number;
  runOutDay: number | null;
  message: string;
}

export interface CycleWindow {
  cycleType: CycleType;
  cycleStartISO: string;
  cycleEndISO: string;
  totalDays: number;
  remainingDays: number;
  elapsedDays: number;
}

export interface WalletDynamicAllowanceInput {
  /** Tổng số dư thực có trong tất cả các Ví */
  totalWalletBalance: number;
  /** Tổng hóa đơn dự kiến còn lại trong chu kỳ hiện tại (phần của mình) */
  upcomingCycleBills: number;
  /** Chu kỳ chi tiêu: theo tuần (weekly) hoặc theo tháng (monthly) */
  cycleType: CycleType;
  /** Ngày bắt đầu chu kỳ tháng (1..31, mặc định 1) */
  cycleStartDay?: number;
  /** Ngày hiện tại YYYY-MM-DD (mặc định giờ Việt Nam) */
  todayISO?: string;
}

export interface WalletDynamicAllowanceResult {
  /** Số tiền được tiêu hôm nay (>= 0, làm tròn gọn theo 1.000đ khi >= 1.000đ) */
  dailyAmount: number;
  /** Số tiền chưa làm tròn (>= 0) */
  rawDailyAmount: number;
  /** Số tiền thực còn lại sau khi trừ hóa đơn dự kiến trong chu kỳ (có thể âm) */
  availableAmount: number;
  /** Tổng tiền thực có trong các ví */
  totalWalletBalance: number;
  /** Tổng hóa đơn dự kiến còn lại trong chu kỳ */
  upcomingCycleBills: number;
  /** Số ngày còn lại trong chu kỳ (tính cả hôm nay, >= 1) */
  remainingDays: number;
  /** Ngày bắt đầu chu kỳ YYYY-MM-DD */
  cycleStartISO: string;
  /** Ngày kết thúc chu kỳ YYYY-MM-DD */
  cycleEndISO: string;
  /** Chu kỳ đang áp dụng */
  cycleType: CycleType;
  /** Cảm xúc Bé Ví: happy | worried | alarm */
  mood: "happy" | "worried" | "alarm";
  /** Có đang thiếu hụt so với hóa đơn sắp tới không */
  isTight: boolean;
}

function parseYearMonthDay(isoDate: string): {
  year: number;
  month: number;
  day: number;
} {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
    };
  }
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
  };
}

function addDaysUTC(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseYearMonthDay(isoDate);
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatISODate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

function diffDaysInclusive(startISO: string, endISO: string): number {
  const s = parseYearMonthDay(startISO);
  const e = parseYearMonthDay(endISO);
  const startMs = Date.UTC(s.year, s.month - 1, s.day);
  const endMs = Date.UTC(e.year, e.month - 1, e.day);
  return Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
}

/**
 * Xác định khung ngày bắt đầu/kết thúc và số ngày còn lại của chu kỳ hiện tại.
 * - `weekly`: Thứ 2 → Chủ nhật.
 * - `monthly`: Từ `cycleStartDay` (tự kẹp theo số ngày của tháng 28/29/30/31) đến ngày trước kỳ sau.
 */
export function getCycleWindow(
  cycleType: CycleType,
  cycleStartDay = 1,
  todayISO?: string
): CycleWindow {
  const today = todayISO || getTodayInHoChiMinh();
  const { year, month, day } = parseYearMonthDay(today);

  if (cycleType === "weekly") {
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    const dow = utcDate.getUTCDay(); // 0 = CN, 1 = T2 ... 6 = T7
    const offsetFromMonday = dow === 0 ? 6 : dow - 1;
    const cycleStartISO = addDaysUTC(today, -offsetFromMonday);
    const cycleEndISO = addDaysUTC(cycleStartISO, 6);
    const totalDays = 7;
    const remainingDays = Math.max(1, 7 - offsetFromMonday);
    const elapsedDays = offsetFromMonday + 1;
    return {
      cycleType,
      cycleStartISO,
      cycleEndISO,
      totalDays,
      remainingDays,
      elapsedDays,
    };
  }

  const clampedStartDay = Math.max(1, Math.min(31, Math.round(cycleStartDay || 1)));
  const thisMonthMax = daysInMonth(year, month);
  const thisMonthAnchor = Math.min(clampedStartDay, thisMonthMax);

  let cycleStartISO: string;
  let nextCycleStartISO: string;

  if (day >= thisMonthAnchor) {
    cycleStartISO = formatISODate(year, month, thisMonthAnchor);
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const nextAnchor = Math.min(
      clampedStartDay,
      daysInMonth(nextYear, nextMonth)
    );
    nextCycleStartISO = formatISODate(nextYear, nextMonth, nextAnchor);
  } else {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prevAnchor = Math.min(
      clampedStartDay,
      daysInMonth(prevYear, prevMonth)
    );
    cycleStartISO = formatISODate(prevYear, prevMonth, prevAnchor);
    nextCycleStartISO = formatISODate(year, month, thisMonthAnchor);
  }

  const cycleEndISO = addDaysUTC(nextCycleStartISO, -1);
  const totalDays = diffDaysInclusive(cycleStartISO, cycleEndISO);
  const remainingDays = diffDaysInclusive(today, cycleEndISO);
  const elapsedDays = Math.max(1, totalDays - remainingDays + 1);

  return {
    cycleType,
    cycleStartISO,
    cycleEndISO,
    totalDays,
    remainingDays,
    elapsedDays,
  };
}

/**
 * Định dạng nhãn ngữ cảnh cho số ngày còn lại của chu kỳ hiện tại trên Thẻ tiền chính.
 * - Ngày cuối chu kỳ (<= 1 ngày): `Ngày cuối chu kỳ (DD/MM)`
 * - Còn nhiều ngày: `Còn X ngày · đến hết DD/MM`
 */
export function formatCycleRemainingLabel(params: {
  remainingDays: number;
  cycleEndISO: string;
}): string {
  const days = Math.max(1, Math.round(Number(params.remainingDays) || 1));
  const match = params.cycleEndISO.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const endDdMm = match ? `${match[3]}/${match[2]}` : params.cycleEndISO;

  if (days <= 1) {
    return `Ngày cuối chu kỳ (${endDdMm})`;
  }
  return `Còn ${days} ngày · đến hết ${endDdMm}`;
}

/**
 * Công thức Tiền Thực Có (`wallet_dynamic`):
 * Hôm nay được tiêu = max(0, (Tổng tiền thực có trong các Ví - Tổng hóa đơn dự kiến còn lại trong chu kỳ) / Số ngày còn lại trong chu kỳ)
 */
export function calculateWalletDynamicAllowance(
  input: WalletDynamicAllowanceInput
): WalletDynamicAllowanceResult {
  const totalWalletBalance = Math.round(Number(input.totalWalletBalance) || 0);
  const upcomingCycleBills = Math.max(
    0,
    Math.round(Number(input.upcomingCycleBills) || 0)
  );
  const window = getCycleWindow(
    input.cycleType,
    input.cycleStartDay ?? 1,
    input.todayISO
  );

  const availableAmount = totalWalletBalance - upcomingCycleBills;
  const rawPerDay =
    availableAmount > 0 ? availableAmount / window.remainingDays : 0;
  const rawDailyAmount = Math.max(0, Math.round(rawPerDay));
  const dailyAmount =
    rawPerDay >= 1000
      ? Math.floor(rawPerDay / 1000) * 1000
      : Math.max(0, Math.round(rawPerDay));

  const isTight =
    (totalWalletBalance > 0 || upcomingCycleBills > 0) && availableAmount <= 0;

  let mood: "happy" | "worried" | "alarm" = "happy";
  if (isTight) {
    mood = "alarm";
  } else if (
    (totalWalletBalance > 0 || upcomingCycleBills > 0) &&
    dailyAmount < 30_000
  ) {
    mood = "worried";
  }

  return {
    dailyAmount,
    rawDailyAmount,
    availableAmount,
    totalWalletBalance,
    upcomingCycleBills,
    remainingDays: window.remainingDays,
    cycleStartISO: window.cycleStartISO,
    cycleEndISO: window.cycleEndISO,
    cycleType: window.cycleType,
    mood,
    isTight,
  };
}

/**
 * Cộng tổng phần của mình cho các hóa đơn đang hoạt động có ngày đến hạn nằm trong chu kỳ hiện tại (kể cả quá hạn).
 */
export function sumUpcomingCycleBills(
  items: Array<{
    status?: string;
    next_due_date: string;
    amount: number;
    split_count?: number;
    my_share?: number;
  }>,
  cycleEndISO: string
): number {
  return items.reduce((sum, item) => {
    if (item.status && item.status !== "active") return sum;
    if (!item.next_due_date || item.next_due_date > cycleEndISO) return sum;
    const share =
      typeof item.my_share === "number"
        ? item.my_share
        : Math.round(Number(item.amount || 0) / Math.max(1, Number(item.split_count || 1)));
    return sum + Math.max(0, Math.round(share));
  }, 0);
}

/**
 * Dự báo cuối tháng siêu nhẹ từ ngân sách tháng, hóa đơn định kỳ và tốc độ chi tiêu hiện tại.
 */
export function computeMonthForecast(
  input: MonthForecastInput
): MonthForecastResult {
  const todayISO = input.todayISO || getTodayInHoChiMinh();
  const { year, month, day } = parseYearMonthDay(todayISO);
  const totalMonthDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dayOfMonth = Math.max(1, Math.min(totalMonthDays, day));

  const monthlyBudget = Math.max(0, Math.round(Number(input.monthlyBudget) || 0));
  const recurringMonthlyTotal = Math.max(
    0,
    Math.round(Number(input.recurringMonthlyTotal) || 0)
  );
  const dailyExpenseThisMonth = Math.max(
    0,
    Math.round(Number(input.dailyExpenseThisMonth) || 0)
  );

  const availableForDaily = Math.max(0, monthlyBudget - recurringMonthlyTotal);

  if (monthlyBudget <= 0) {
    return {
      status: "unset",
      dayOfMonth,
      daysInMonth: totalMonthDays,
      availableForDaily: 0,
      avgDailySpend: 0,
      projectedBalance: 0,
      runOutDay: null,
      message: "✨ Đặt ngân sách tháng để Bé Ví dự báo cuối tháng nhé!",
    };
  }

  const avgDailySpend = dailyExpenseThisMonth / dayOfMonth;
  const remainingNow = availableForDaily - dailyExpenseThisMonth;

  if (remainingNow <= 0) {
    return {
      status: "over",
      dayOfMonth,
      daysInMonth: totalMonthDays,
      availableForDaily,
      avgDailySpend: Math.round(avgDailySpend),
      projectedBalance: Math.round(availableForDaily - avgDailySpend * totalMonthDays),
      runOutDay: dayOfMonth,
      message: "⚠️ Đã chạm hạn mức chi tiêu tháng này — giảm tốc chút nhé!",
    };
  }

  if (dailyExpenseThisMonth === 0) {
    return {
      status: "surplus",
      dayOfMonth,
      daysInMonth: totalMonthDays,
      availableForDaily,
      avgDailySpend: 0,
      projectedBalance: availableForDaily,
      runOutDay: null,
      message: `✨ Giữ nhịp này cuối tháng dự kiến dư +${formatShortCompactVnd(availableForDaily)}`,
    };
  }

  const projectedTotalDaily = avgDailySpend * totalMonthDays;
  const projectedBalance = Math.round(availableForDaily - projectedTotalDaily);

  if (projectedBalance < 0 && avgDailySpend > 0) {
    const daysUntilEmpty = Math.floor(remainingNow / avgDailySpend);
    const runOutDay = Math.min(
      totalMonthDays,
      Math.max(dayOfMonth, dayOfMonth + daysUntilEmpty)
    );
    return {
      status: "warning",
      dayOfMonth,
      daysInMonth: totalMonthDays,
      availableForDaily,
      avgDailySpend: Math.round(avgDailySpend),
      projectedBalance,
      runOutDay,
      message: `⚠️ Tốc độ này dễ cạn ví vào ngày ${runOutDay}`,
    };
  }

  const surplusDisplay = formatShortCompactVnd(Math.max(0, projectedBalance));
  return {
    status: "surplus",
    dayOfMonth,
    daysInMonth: totalMonthDays,
    availableForDaily,
    avgDailySpend: Math.round(avgDailySpend),
    projectedBalance,
    runOutDay: null,
    message:
      projectedBalance >= 1000
        ? `✨ Giữ nhịp này cuối tháng dự kiến dư +${surplusDisplay}`
        : "✨ Chi tiêu vừa đẹp sát ngân sách tháng này!",
  };
}

/**
 * Tạo lời thoại dễ thương khi người dùng chạm xoa đầu Bé Ví theo khung giờ & tình trạng ví.
 */
export function getMascotPetQuote(params: {
  hourVn: number;
  status: ForecastStatus;
  affection: number;
  tapCount: number;
}): string {
  const { hourVn, status, affection, tapCount } = params;

  const timeQuotes =
    hourVn < 11
      ? [
          "Chào buổi sáng! ☀️ Uống cà phê nhớ ghi 1 chạm nha!",
          "Sáng nay ăn gì ngon thế? Kể Bé Ví nghe với~ 🥐",
        ]
      : hourVn < 14
        ? [
            "Trưa rồi ăn no lấy sức nha bạn ơi! 🍜",
            "Ghi bữa trưa 3 giây là xong liền á! ✨",
          ]
        : hourVn < 18
          ? [
              "Chiều nay có trà sữa không ta? 🧋 Hihi!",
              "Xoa đầu đã quá! Bé Ví canh ví thật kỹ cho bạn 💚",
            ]
          : [
              "Tối vui vẻ nha! Hôm nay ví vẫn ngoan lắm 🌙",
              "Trước khi ngủ nhớ ngó qua sổ chi 1 xíu nhé! ⭐",
            ];

  const moodQuotes =
    status === "over" || status === "warning"
      ? [
          "Hơi nhanh tay rồi đó nha, mình hãm phanh xíu nhen! 💸",
          "Bé Ví ôm nhẹ an ủi, mai mình tiết kiệm lại nha 💛",
        ]
      : [
          `Thân thiết ${affection} tim rồi nè! Yêu bạn quá đi 💖`,
          "Bạn quản lý tiền đỉnh thật sự luôn á! 🌟",
        ];

  const pool = [...timeQuotes, ...moodQuotes];
  return pool[Math.abs(tapCount) % pool.length];
}
