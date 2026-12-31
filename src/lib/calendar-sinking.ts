import type { BillingCycle, ItemStatus, ItemType } from "@/types/database";
import {
  calculateDaysLeft,
  calculateMyShare,
  daysInMonth,
  formatISODate,
  formatVND,
  getItemOccurrencesInMonth,
  parseISODate,
  type OccurrenceInput,
} from "@/src/lib/billing-date";

/**
 * Rút gọn số tiền cho ô lịch nhỏ gọn (vd: 1.500.000 -> "1.5tr", 90.000 -> "90k").
 */
export function formatCompactVND(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  if (rounded === 0) return "0đ";
  if (rounded >= 1_000_000) {
    const tr = rounded / 1_000_000;
    const formatted = Number.isInteger(tr)
      ? String(tr)
      : Number(tr.toFixed(1)).toString();
    return `${formatted}tr`;
  }
  if (rounded >= 1_000) {
    return `${Math.round(rounded / 1_000)}k`;
  }
  return `${rounded}đ`;
}

export interface CalendarProjectableItem extends OccurrenceInput {
  id: string;
  name: string;
  status: ItemStatus;
  item_type: ItemType;
  amount: number;
  split_count: number;
  group_id?: string | null;
}

export interface CalendarWeekSummary {
  weekIndex: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  label: string; // vd: "01–07/01"
  itemCount: number;
  totalMyShare: number;
}

export interface CalendarDayBucket<T> {
  dateStr: string;
  day: number;
  items: T[];
  totalMyShare: number;
}

export interface MonthCalendarSummary<T> {
  year: number;
  month: number;
  daysMap: Map<string, CalendarDayBucket<T>>;
  monthTotalMyShare: number;
  monthOccurrencesCount: number;
  weeks: CalendarWeekSummary[];
  heaviestWeek: CalendarWeekSummary | null;
}

/**
 * Dự phóng toàn bộ ngày đến hạn của các khoản đang hoạt động trong (year, month),
 * gom theo từng ngày và tự động tìm tuần bị dồn tiền nặng nhất trong tháng (theo lưới T2 -> CN).
 */
export function buildMonthCalendarSummary<T extends CalendarProjectableItem>(
  items: T[],
  year: number,
  month: number
): MonthCalendarSummary<T> {
  const daysMap = new Map<string, CalendarDayBucket<T>>();
  let monthTotalMyShare = 0;
  let monthOccurrencesCount = 0;

  for (const item of items) {
    if (item.status !== "active") continue;
    const dates = getItemOccurrencesInMonth(item, year, month);
    const share =
      item.item_type === "trial"
        ? 0
        : calculateMyShare(item.amount, item.split_count);

    for (const dateStr of dates) {
      const { day } = parseISODate(dateStr);
      const existing = daysMap.get(dateStr) ?? {
        dateStr,
        day,
        items: [],
        totalMyShare: 0,
      };
      existing.items.push(item);
      existing.totalMyShare += share;
      daysMap.set(dateStr, existing);

      monthTotalMyShare += share;
      monthOccurrencesCount += 1;
    }
  }

  // Xây dựng các tuần T2 -> CN trong tháng để phát hiện tuần nặng tiền nhất
  const totalDays = daysInMonth(year, month);
  const firstWeekdayUtc = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=CN..6=T7
  const leadingBlanks = (firstWeekdayUtc + 6) % 7; // 0=T2..6=CN

  const weeks: CalendarWeekSummary[] = [];
  const mm = String(month).padStart(2, "0");

  let dayCursor = 1;
  let weekIdx = 0;
  while (dayCursor <= totalDays) {
    const slotsInThisWeek = weekIdx === 0 ? 7 - leadingBlanks : 7;
    const startDay = dayCursor;
    const endDay = Math.min(totalDays, startDay + slotsInThisWeek - 1);

    let weekTotal = 0;
    let weekCount = 0;
    for (let d = startDay; d <= endDay; d += 1) {
      const key = formatISODate(year, month, d);
      const bucket = daysMap.get(key);
      if (bucket) {
        weekTotal += bucket.totalMyShare;
        weekCount += bucket.items.length;
      }
    }

    const startD = String(startDay).padStart(2, "0");
    const endD = String(endDay).padStart(2, "0");
    const label =
      startDay === endDay ? `${startD}/${mm}` : `${startD}–${endD}/${mm}`;

    weeks.push({
      weekIndex: weekIdx,
      startDate: formatISODate(year, month, startDay),
      endDate: formatISODate(year, month, endDay),
      label,
      itemCount: weekCount,
      totalMyShare: weekTotal,
    });

    dayCursor = endDay + 1;
    weekIdx += 1;
  }

  let heaviestWeek: CalendarWeekSummary | null = null;
  for (const w of weeks) {
    if (w.totalMyShare <= 0) continue;
    if (
      !heaviestWeek ||
      w.totalMyShare > heaviestWeek.totalMyShare ||
      (w.totalMyShare === heaviestWeek.totalMyShare &&
        w.itemCount > heaviestWeek.itemCount)
    ) {
      heaviestWeek = w;
    }
  }

  return {
    year,
    month,
    daysMap,
    monthTotalMyShare,
    monthOccurrencesCount,
    weeks,
    heaviestWeek,
  };
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Tạo nội dung file .ics (RFC 5545) để thêm sự kiện nhắc hạn vào Lịch iPhone / Google Calendar.
 */
export function buildIcsCalendarEvent(params: {
  id: string;
  name: string;
  dueDate: string; // YYYY-MM-DD
  amount: number;
  myShare: number;
  splitCount: number;
  groupName?: string | null;
  paymentSource?: string | null;
  notes?: string | null;
}): string {
  const { year, month, day } = parseISODate(params.dueDate);
  const startCompact = `${String(year).padStart(4, "0")}${String(month).padStart(2, "0")}${String(day).padStart(2, "0")}`;
  const nextUtc = new Date(Date.UTC(year, month - 1, day + 1));
  const endCompact = `${String(nextUtc.getUTCFullYear()).padStart(4, "0")}${String(nextUtc.getUTCMonth() + 1).padStart(2, "0")}${String(nextUtc.getUTCDate()).padStart(2, "0")}`;

  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const prefix = params.groupName ? `[${params.groupName}] ` : "[TingVí] ";
  const summary = `${prefix}${params.name} (${formatVND(params.myShare)})`;

  const descLines = [
    `Khoản chi: ${params.name}`,
    `Phần của bạn: ${formatVND(params.myShare)}`,
  ];
  if (params.splitCount > 1) {
    descLines.push(
      `Tổng hóa đơn: ${formatVND(params.amount)} (chia ${params.splitCount} người)`
    );
  }
  if (params.paymentSource) {
    descLines.push(`Nguồn thanh toán: ${params.paymentSource}`);
  }
  if (params.notes) {
    descLines.push(`Ghi chú: ${params.notes}`);
  }
  descLines.push("Tạo từ TingVí — Nhắc kịp hạn, ví luôn an toàn");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TingVi//Calendar//VI",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:tingvi-${params.id}-${startCompact}@tingvi.app`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART;VALUE=DATE:${startCompact}`,
    `DTEND;VALUE=DATE:${endCompact}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descLines.join("\n"))}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(summary)}`,
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

// =============================================================================
// QUỸ GOM DÀI KỲ (SINKING FUND) — CHO CÁC KHOẢN CHU KỲ >= 3 THÁNG
// =============================================================================

export interface SinkingFundInput {
  amount: number;
  split_count: number;
  billing_cycle: BillingCycle;
  custom_interval_days?: number | null;
  item_type: ItemType;
  status: ItemStatus;
  next_due_date: string;
  sinking_saved_amount?: number | null;
}

export interface SinkingFundPlan {
  userShare: number;
  months: number;
  monthlySuggested: number;
  savedAmount: number;
  remainingToSave: number;
  nextSavedAfterMonthlyTopUp: number;
  daysLeft: number;
  monthsRemaining: number;
  progressPercent: number;
  isCompleted: boolean;
}

/**
 * Quy đổi chu kỳ sang số tháng để nhận diện khoản dài kỳ (>= 3 tháng):
 * - quarterly -> 3 tháng
 * - yearly -> 12 tháng
 * - custom_days >= 85 ngày (vd: 90 ngày = 3 tháng, 180 ngày = 6 tháng, 365 ngày = 12 tháng) -> làm tròn theo 30 ngày
 */
export function getLongTermCycleMonths(
  billingCycle: BillingCycle,
  customIntervalDays?: number | null
): number {
  switch (billingCycle) {
    case "quarterly":
      return 3;
    case "yearly":
      return 12;
    case "custom_days": {
      if (
        typeof customIntervalDays === "number" &&
        Number.isFinite(customIntervalDays) &&
        customIntervalDays >= 85
      ) {
        return Math.max(3, Math.round(customIntervalDays / 30));
      }
      return 0;
    }
    case "monthly":
      return 1;
    case "weekly":
      return 0;
  }
}

/**
 * Kiểm tra khoản chi có thuộc diện "Quỹ gom dài kỳ" hay không:
 * đang hoạt động, không phải gói dùng thử (trial), và chu kỳ từ 3 tháng trở lên.
 */
export function isSinkingFundEligible(
  item: Pick<
    SinkingFundInput,
    "status" | "item_type" | "billing_cycle" | "custom_interval_days"
  >
): boolean {
  if (item.status !== "active" || item.item_type === "trial") return false;
  return (
    getLongTermCycleMonths(item.billing_cycle, item.custom_interval_days) >= 3
  );
}

/**
 * Tính toàn bộ kế hoạch Quỹ gom dài kỳ cho 1 khoản chi:
 * - userShare = Math.round(amount / split_count)
 * - monthlySuggested = Math.ceil(userShare / months)
 * - nextSavedAfterMonthlyTopUp không bao giờ vượt quá userShare
 */
export function calculateSinkingFundPlan(
  item: SinkingFundInput,
  referenceDate?: string | Date
): SinkingFundPlan {
  const userShare = calculateMyShare(item.amount, item.split_count);
  const months = Math.max(
    3,
    getLongTermCycleMonths(item.billing_cycle, item.custom_interval_days)
  );
  const monthlySuggested = userShare > 0 ? Math.ceil(userShare / months) : 0;
  const savedAmount = Math.max(
    0,
    Math.round(Number(item.sinking_saved_amount ?? 0))
  );
  const remainingToSave = Math.max(0, userShare - savedAmount);
  const nextSavedAfterMonthlyTopUp = Math.min(
    userShare,
    savedAmount + monthlySuggested
  );
  const daysLeft = calculateDaysLeft(item.next_due_date, referenceDate);
  const monthsRemaining =
    daysLeft <= 0 ? 0 : Math.max(1, Math.ceil(daysLeft / 30));
  const progressPercent =
    userShare > 0
      ? Math.min(100, Math.round((savedAmount / userShare) * 100))
      : 100;

  return {
    userShare,
    months,
    monthlySuggested,
    savedAmount,
    remainingToSave,
    nextSavedAfterMonthlyTopUp,
    daysLeft,
    monthsRemaining,
    progressPercent,
    isCompleted: userShare > 0 && savedAmount >= userShare,
  };
}
