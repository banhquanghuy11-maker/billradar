import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { formatShortCompactVnd } from "@/src/lib/piggy";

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

/**
 * Dự báo cuối tháng siêu nhẹ từ ngân sách tháng, hóa đơn định kỳ và tốc độ chi tiêu hiện tại.
 */
export function computeMonthForecast(
  input: MonthForecastInput
): MonthForecastResult {
  const todayISO = input.todayISO || getTodayInHoChiMinh();
  const { year, month, day } = parseYearMonthDay(todayISO);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dayOfMonth = Math.max(1, Math.min(daysInMonth, day));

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
      daysInMonth,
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
      daysInMonth,
      availableForDaily,
      avgDailySpend: Math.round(avgDailySpend),
      projectedBalance: Math.round(availableForDaily - avgDailySpend * daysInMonth),
      runOutDay: dayOfMonth,
      message: "⚠️ Đã chạm hạn mức chi tiêu tháng này — giảm tốc chút nhé!",
    };
  }

  if (dailyExpenseThisMonth === 0) {
    return {
      status: "surplus",
      dayOfMonth,
      daysInMonth,
      availableForDaily,
      avgDailySpend: 0,
      projectedBalance: availableForDaily,
      runOutDay: null,
      message: `✨ Giữ nhịp này cuối tháng dự kiến dư +${formatShortCompactVnd(availableForDaily)}`,
    };
  }

  const projectedTotalDaily = avgDailySpend * daysInMonth;
  const projectedBalance = Math.round(availableForDaily - projectedTotalDaily);

  if (projectedBalance < 0 && avgDailySpend > 0) {
    const daysUntilEmpty = Math.floor(remainingNow / avgDailySpend);
    const runOutDay = Math.min(daysInMonth, Math.max(dayOfMonth, dayOfMonth + daysUntilEmpty));
    return {
      status: "warning",
      dayOfMonth,
      daysInMonth,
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
    daysInMonth,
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
