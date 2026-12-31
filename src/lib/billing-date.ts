import type { BillingCycle, ItemStatus, ItemType } from "@/types/database";

export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

export const ALLOWED_REMINDER_HOURS = [7, 8, 9, 12, 18, 20, 21] as const;
export type AllowedReminderHour = (typeof ALLOWED_REMINDER_HOURS)[number];
export const DEFAULT_REMINDER_HOUR: AllowedReminderHour = 8;

/**
 * Lấy giờ hiện tại (0..23) theo múi giờ Việt Nam Asia/Ho_Chi_Minh (UTC+7).
 */
export function getCurrentHourInHoChiMinh(now: Date = new Date()): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: DEFAULT_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  });
  const hourPart = formatter
    .formatToParts(now)
    .find((p) => p.type === "hour")?.value;
  const parsed = Number(hourPart);
  if (!Number.isFinite(parsed)) return 0;
  return parsed === 24 ? 0 : parsed;
}

/**
 * Kiểm tra khung giờ nhắc của người dùng có khớp giờ hiện tại theo giờ VN không.
 * Hỗ trợ dung sai cùng khung giờ khi GitHub Actions chạy trễ vài phút trong giờ đó.
 */
export function isReminderHourMatch(
  userReminderHour: number | null | undefined,
  currentVnHour: number
): boolean {
  const effectiveHour =
    typeof userReminderHour === "number" && Number.isInteger(userReminderHour)
      ? userReminderHour
      : DEFAULT_REMINDER_HOUR;
  return effectiveHour === currentVnHour;
}

export type RadarStatus = "overdue" | "urgent" | "upcoming" | "safe";

export type SurvivalLevel = "safe" | "warning" | "danger";

export interface ParsedISODate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export interface MonthlyBurnInput {
  amount: number;
  split_count?: number | null;
  billing_cycle: BillingCycle;
  custom_interval_days?: number | null;
  item_type: ItemType;
  status: ItemStatus;
}

export interface SplitBreakdown {
  totalAmount: number;
  splitCount: number;
  myShare: number;
  perPersonShare: number;
  amountToCollect: number;
  friendsCount: number;
}

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Tháng không hợp lệ: ${month}`);
  }
  const days = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return days[month - 1];
}

export function parseISODate(dateStr: string): ParsedISODate {
  const match = ISO_DATE_REGEX.exec(dateStr.trim());
  if (!match) {
    throw new RangeError(`Ngày không đúng định dạng YYYY-MM-DD: "${dateStr}"`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12) {
    throw new RangeError(`Tháng không hợp lệ trong ngày: "${dateStr}"`);
  }

  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new RangeError(`Ngày không tồn tại trong lịch: "${dateStr}"`);
  }

  return { year, month, day };
}

export function formatISODate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(dateStr: string): string {
  const { year, month, day } = parseISODate(dateStr);
  const d = String(day).padStart(2, "0");
  const m = String(month).padStart(2, "0");
  return `${d}/${m}/${year}`;
}

export function formatVND(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(amount))}đ`;
}

/**
 * Trả về ngày hiện tại dạng YYYY-MM-DD theo múi giờ Asia/Ho_Chi_Minh (UTC+7).
 */
export function getTodayInHoChiMinh(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);

  return formatISODate(year, month, day);
}

function addDaysToISODate(dateStr: string, daysToAdd: number): string {
  const { year, month, day } = parseISODate(dateStr);
  const utcDate = new Date(Date.UTC(year, month - 1, day + daysToAdd));
  return formatISODate(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate()
  );
}

function addMonthsPreservingAnchor(
  year: number,
  month: number,
  monthsToAdd: number,
  anchorDay: number
): string {
  const clampedAnchor = Math.min(31, Math.max(1, Math.trunc(anchorDay)));
  const totalMonths = year * 12 + (month - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const targetDay = Math.min(clampedAnchor, daysInMonth(targetYear, targetMonth));

  return formatISODate(targetYear, targetMonth, targetDay);
}

/**
 * Tịnh tiến next_due_date sang kỳ tiếp theo có bảo toàn anchor_day (1..31).
 * Ví dụ monthly với anchor_day = 31: 2025-01-31 -> 2025-02-28 -> 2025-03-31.
 */
export function calculateNextDueDate(
  currentDueDate: string,
  billingCycle: BillingCycle,
  anchorDay?: number | null,
  customIntervalDays?: number | null
): string {
  const { year, month, day } = parseISODate(currentDueDate);
  const effectiveAnchor =
    typeof anchorDay === "number" && Number.isFinite(anchorDay)
      ? Math.min(31, Math.max(1, Math.trunc(anchorDay)))
      : day;

  switch (billingCycle) {
    case "weekly":
      return addDaysToISODate(currentDueDate, 7);

    case "monthly":
      return addMonthsPreservingAnchor(year, month, 1, effectiveAnchor);

    case "quarterly":
      return addMonthsPreservingAnchor(year, month, 3, effectiveAnchor);

    case "yearly":
      return addMonthsPreservingAnchor(year, month, 12, effectiveAnchor);

    case "custom_days": {
      if (
        typeof customIntervalDays !== "number" ||
        !Number.isInteger(customIntervalDays) ||
        customIntervalDays < 1
      ) {
        throw new RangeError(
          "Chu kỳ custom_days yêu cầu custom_interval_days là số nguyên >= 1."
        );
      }
      return addDaysToISODate(currentDueDate, customIntervalDays);
    }

    default: {
      const exhaustiveCheck: never = billingCycle;
      throw new Error(`Chu kỳ không được hỗ trợ: ${String(exhaustiveCheck)}`);
    }
  }
}

/**
 * Tính số ngày còn lại tới next_due_date theo múi giờ Asia/Ho_Chi_Minh.
 * Giá trị âm nghĩa là đã quá hạn.
 */
export function calculateDaysLeft(
  nextDueDate: string,
  referenceDate?: string | Date
): number {
  const due = parseISODate(nextDueDate);
  const refStr =
    typeof referenceDate === "string"
      ? referenceDate
      : getTodayInHoChiMinh(referenceDate ?? new Date());
  const ref = parseISODate(refStr);

  const dueUtc = Date.UTC(due.year, due.month - 1, due.day);
  const refUtc = Date.UTC(ref.year, ref.month - 1, ref.day);

  return Math.round((dueUtc - refUtc) / MS_PER_DAY);
}

/**
 * Phân tầng cảnh báo Radar theo SPEC.md:
 * - Overdue: days_left < 0
 * - Urgent: 0 <= days_left <= 2
 * - Upcoming: 3 <= days_left <= 7
 * - Safe: days_left > 7
 */
export function getRadarStatus(daysLeft: number): RadarStatus {
  if (daysLeft < 0) return "overdue";
  if (daysLeft <= 2) return "urgent";
  if (daysLeft <= 7) return "upcoming";
  return "safe";
}

function normalizeSplitCount(splitCount: number | null | undefined): number {
  const value = splitCount ?? 1;
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError("split_count phải là số nguyên >= 1.");
  }
  return value;
}

/**
 * Phần cá nhân phải trả: my_share = Math.round(amount / split_count).
 */
export function calculateMyShare(
  amount: number,
  splitCount: number | null | undefined = 1
): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError("Số tiền phải là số không âm.");
  }
  const normalizedSplit = normalizeSplitCount(splitCount);
  return Math.round(amount / normalizedSplit);
}

/**
 * Tổng tiền cần thu lại từ người ở ghép / dùng chung (amount - my_share).
 */
export function calculateAmountToCollect(
  amount: number,
  splitCount: number | null | undefined = 1
): number {
  const normalizedSplit = normalizeSplitCount(splitCount);
  if (normalizedSplit <= 1) return 0;

  const myShare = calculateMyShare(amount, normalizedSplit);
  return Math.max(0, Math.round(amount) - myShare);
}

export function calculateSplitBreakdown(
  amount: number,
  splitCount: number | null | undefined = 1
): SplitBreakdown {
  const normalizedSplit = normalizeSplitCount(splitCount);
  const totalAmount = Math.round(amount);
  const myShare = calculateMyShare(amount, normalizedSplit);
  const amountToCollect =
    normalizedSplit > 1 ? Math.max(0, totalAmount - myShare) : 0;

  return {
    totalAmount,
    splitCount: normalizedSplit,
    myShare,
    perPersonShare: myShare,
    amountToCollect,
    friendsCount: Math.max(0, normalizedSplit - 1),
  };
}

/**
 * Chuẩn hóa chi phí tháng cho 1 khoản (giá trị chưa làm tròn để tránh sai số tích lũy khi cộng tổng).
 * Chỉ tính cho status === 'active' và item_type !== 'trial', tính trên my_share.
 */
export function calculateMonthlyBurnRaw(item: MonthlyBurnInput): number {
  if (item.status !== "active" || item.item_type === "trial") {
    return 0;
  }

  const myShare = calculateMyShare(item.amount, item.split_count);

  switch (item.billing_cycle) {
    case "weekly":
      return (myShare * 52) / 12;
    case "monthly":
      return myShare;
    case "quarterly":
      return myShare / 3;
    case "yearly":
      return myShare / 12;
    case "custom_days": {
      const interval = item.custom_interval_days;
      if (
        typeof interval !== "number" ||
        !Number.isInteger(interval) ||
        interval < 1
      ) {
        throw new RangeError(
          "Chu kỳ custom_days yêu cầu custom_interval_days là số nguyên >= 1."
        );
      }
      return (myShare * 30) / interval;
    }
    default: {
      const exhaustiveCheck: never = item.billing_cycle;
      throw new Error(`Chu kỳ không được hỗ trợ: ${String(exhaustiveCheck)}`);
    }
  }
}

export function calculateItemMonthlyBurn(item: MonthlyBurnInput): number {
  return Math.round(calculateMonthlyBurnRaw(item));
}

export function calculateTotalMonthlyBurn(items: MonthlyBurnInput[]): number {
  const sum = items.reduce((acc, item) => acc + calculateMonthlyBurnRaw(item), 0);
  return Math.round(sum);
}

export function getSurvivalLevel(
  monthlyBurn: number,
  monthlyBudgetLimit: number
): { ratio: number; percentage: number; level: SurvivalLevel } {
  if (monthlyBudgetLimit <= 0) {
    return {
      ratio: monthlyBurn > 0 ? 1 : 0,
      percentage: monthlyBurn > 0 ? 100 : 0,
      level: monthlyBurn > 0 ? "danger" : "safe",
    };
  }

  const ratio = monthlyBurn / monthlyBudgetLimit;
  const percentage = Math.round(ratio * 100);

  if (ratio < 0.5) {
    return { ratio, percentage, level: "safe" };
  }
  if (ratio <= 0.7) {
    return { ratio, percentage, level: "warning" };
  }
  return { ratio, percentage, level: "danger" };
}

export interface VietQRUrlParams {
  bankBin: string;
  bankAccountNo: string;
  bankAccountName: string;
  amount: number;
  note: string;
}

export function buildVietQRUrl({
  bankBin,
  bankAccountNo,
  bankAccountName,
  amount,
  note,
}: VietQRUrlParams): string {
  const cleanBin = bankBin.trim();
  const cleanAcc = bankAccountNo.trim();
  const cleanAmount = Math.max(0, Math.round(amount));

  return `https://img.vietqr.io/image/${cleanBin}-${cleanAcc}-compact2.png?amount=${cleanAmount}&addInfo=${encodeURIComponent(note)}&accountName=${encodeURIComponent(bankAccountName.trim())}`;
}

export interface SplitReminderMessageParams {
  itemName: string;
  totalAmount: number;
  splitCount: number;
  perPersonAmount: number;
  dueDate: string;
  bankLabel?: string | null;
  bankAccountNo?: string | null;
  bankAccountName?: string | null;
}

export function buildSplitReminderMessage({
  itemName,
  totalAmount,
  splitCount,
  perPersonAmount,
  dueDate,
  bankLabel,
  bankAccountNo,
  bankAccountName,
}: SplitReminderMessageParams): string {
  const lines = [
    `Nhắc nhẹ đóng tiền ${itemName} kỳ hạn ${formatDisplayDate(dueDate)} nhé!`,
    `- Tổng bill: ${formatVND(totalAmount)} (chia ${splitCount} người)`,
    `- Mỗi bạn: ${formatVND(perPersonAmount)}`,
  ];

  if (bankAccountNo) {
    const bankInfo = bankLabel ? `${bankLabel} - ${bankAccountNo}` : bankAccountNo;
    lines.push(
      `- Chuyển khoản: ${bankInfo}${bankAccountName ? ` (${bankAccountName})` : ""}`
    );
  }

  lines.push(`- Nội dung CK: ${itemName}`);
  lines.push("Cảm ơn mọi người nhiều!");

  return lines.join("\n");
}

/**
 * Kiểm tra điều kiện gửi nhắc hạn theo SPEC.md:
 * Gửi khi days_left khớp remind_before_days, hoặc 1, hoặc 0 (không gửi khi đã âm).
 */
export function shouldTriggerReminder(
  daysLeft: number,
  remindBeforeDays: number
): boolean {
  if (daysLeft < 0) return false;
  return daysLeft === remindBeforeDays || daysLeft === 1 || daysLeft === 0;
}

export interface OccurrenceInput {
  next_due_date: string;
  billing_cycle: BillingCycle;
  anchor_day: number;
  custom_interval_days?: number | null;
}

/**
 * Chiếu tất cả các ngày đến hạn của 1 khoản rơi vào (year, month) từ next_due_date trở đi.
 * Dùng cho màn hình Lịch (/calendar) để hiển thị chính xác tháng hiện tại và các tháng tới.
 */
export function getItemOccurrencesInMonth(
  item: OccurrenceInput,
  year: number,
  month: number
): string[] {
  const monthStart = formatISODate(year, month, 1);
  const monthEnd = formatISODate(year, month, daysInMonth(year, month));

  if (item.next_due_date > monthEnd) {
    return [];
  }

  const results: string[] = [];
  let current = item.next_due_date;
  let guard = 0;
  const maxIterations = 500;

  while (current <= monthEnd && guard < maxIterations) {
    if (current >= monthStart && current <= monthEnd) {
      results.push(current);
    }

    const next = calculateNextDueDate(
      current,
      item.billing_cycle,
      item.anchor_day,
      item.custom_interval_days
    );

    if (next <= current) break;
    current = next;
    guard += 1;
  }

  return results;
}

