import type { BillingCycle, ItemStatus, ItemType } from "@/types/database";
import {
  calculateMyShare,
  DEFAULT_REMINDER_HOUR,
  formatVND,
  parseISODate,
} from "@/src/lib/billing-date";

export interface IcsExportItem {
  id: string;
  name: string;
  category?: string | null;
  item_type: ItemType;
  amount: number;
  split_count: number;
  billing_cycle: BillingCycle;
  custom_interval_days?: number | null;
  next_due_date: string; // YYYY-MM-DD
  remind_before_days: number;
  payment_source?: string | null;
  notes?: string | null;
  status?: ItemStatus;
  group_name?: string | null;
}

export interface IcsBuildOptions {
  /** Giờ nhắc theo múi giờ Việt Nam (0..23), mặc định 8 (08:00) */
  reminderHour?: number;
  /** Ghi đè ngày sự kiện (dùng khi xuất 1 ngày dự phóng cụ thể trên Lịch tháng) */
  overrideDueDate?: string;
  now?: Date;
}

/**
 * Escape ký tự đặc biệt theo chuẩn RFC 5545 Section 3.3.11.
 */
export function escapeIcsValue(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function formatDateTimeLocal(
  isoDate: string,
  hour: number,
  minute: number = 0
): string {
  const { year, month, day } = parseISODate(isoDate);
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  const hh = String(Math.min(23, Math.max(0, Math.trunc(hour)))).padStart(
    2,
    "0"
  );
  const mm = String(Math.min(59, Math.max(0, Math.trunc(minute)))).padStart(
    2,
    "0"
  );
  return `${y}${m}${d}T${hh}${mm}00`;
}

function formatUtcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

/**
 * Sinh chuỗi RRULE chuẩn RFC 5545 cho khoản chi định kỳ.
 * Không sinh RRULE cho gói Dùng thử (Trial) để tránh lặp nhắc sau khi hủy.
 */
export function buildRRuleForItem(
  item: Pick<
    IcsExportItem,
    "item_type" | "billing_cycle" | "custom_interval_days"
  >
): string | null {
  if (item.item_type === "trial") {
    return null;
  }

  switch (item.billing_cycle) {
    case "weekly":
      return "FREQ=WEEKLY";
    case "monthly":
      return "FREQ=MONTHLY";
    case "quarterly":
      return "FREQ=MONTHLY;INTERVAL=3";
    case "yearly":
      return "FREQ=YEARLY";
    case "custom_days": {
      const days = item.custom_interval_days;
      if (typeof days === "number" && Number.isInteger(days) && days >= 1) {
        return `FREQ=DAILY;INTERVAL=${days}`;
      }
      return null;
    }
  }
}

function buildEventSummary(item: IcsExportItem, myShare: number): string {
  const tag = item.group_name?.trim()
    ? `[TingVí · ${item.group_name.trim()}]`
    : "[TingVí]";
  if (item.item_type === "trial") {
    return `${tag} Hết hạn Trial: ${item.name}`;
  }
  return `${tag} ${item.name} - Phần bạn: ${formatVND(myShare)}`;
}

function buildEventDescription(item: IcsExportItem, myShare: number): string {
  const lines: string[] = [
    `Khoản chi: ${item.name}`,
    `Phần của bạn: ${formatVND(myShare)}`,
  ];

  if (item.split_count > 1) {
    lines.push(
      `Tổng hóa đơn: ${formatVND(item.amount)} (chia ${item.split_count} người)`
    );
  }
  if (item.group_name) {
    lines.push(`Nhóm chung: ${item.group_name}`);
  }
  if (item.payment_source) {
    lines.push(`Nguồn thanh toán: ${item.payment_source}`);
  }
  if (item.notes) {
    lines.push(`Ghi chú: ${item.notes}`);
  }
  lines.push("Đồng bộ từ TingVí — Nhắc kịp hạn, ví luôn an toàn");
  return lines.join("\n");
}

/**
 * Tạo nội dung file .ics chuẩn RFC 5545 (xuống dòng CRLF \r\n, UTF-8, Asia/Ho_Chi_Minh)
 * cho 1 hoặc nhiều khoản chi TingVí.
 */
export function buildIcsCalendar(
  items: IcsExportItem[],
  options: IcsBuildOptions = {}
): string {
  const reminderHour =
    typeof options.reminderHour === "number" &&
    Number.isInteger(options.reminderHour) &&
    options.reminderHour >= 0 &&
    options.reminderHour <= 23
      ? options.reminderHour
      : DEFAULT_REMINDER_HOUR;
  const stamp = formatUtcStamp(options.now ?? new Date());

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TingVi//Calendar//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:TingVí - Lịch chi tiêu",
    "X-WR-TIMEZONE:Asia/Ho_Chi_Minh",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Ho_Chi_Minh",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0700",
    "TZOFFSETTO:+0700",
    "TZNAME:+07",
    "DTSTART:19700101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  for (const item of items) {
    if (item.status && item.status !== "active") continue;

    const dueDate = options.overrideDueDate ?? item.next_due_date;
    const myShare = calculateMyShare(item.amount, item.split_count);
    const summary = buildEventSummary(item, myShare);
    const description = buildEventDescription(item, myShare);
    const rrule = buildRRuleForItem(item);
    const dtStart = formatDateTimeLocal(dueDate, reminderHour, 0);
    const dtEnd = formatDateTimeLocal(dueDate, reminderHour, 30);
    const remindDays = Math.max(0, Math.trunc(item.remind_before_days ?? 0));
    const alarmTrigger = remindDays > 0 ? `-P${remindDays}D` : "-PT0M";

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:tingvi-${item.id}-${dueDate.replace(/-/g, "")}@tingvi.app`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${dtStart}`);
    lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsValue(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsValue(description)}`);
    if (rrule) {
      lines.push(`RRULE:${rrule}`);
    }
    lines.push("BEGIN:VALARM");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:${escapeIcsValue(summary)}`);
    lines.push(`TRIGGER:${alarmTrigger}`);
    lines.push("END:VALARM");
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function buildSingleItemIcs(
  item: IcsExportItem,
  options: IcsBuildOptions = {}
): string {
  return buildIcsCalendar([item], options);
}

/**
 * Sinh nội dung RFC 5545 `.ics` chuẩn cho Feed Lịch đăng ký tự động (Apple Calendar webcal:// & Google Calendar):
 * - Gắn `X-WR-CALNAME:TingVí`, `X-WR-TIMEZONE:Asia/Ho_Chi_Minh`, `REFRESH-INTERVAL;VALUE=DURATION:PT6H`, `X-PUBLISHED-TTL:PT6H`.
 * - Mỗi khoản chi có `UID` ổn định, `SUMMARY` dạng `[TingVí] Tên khoản · Số tiền`, `RRULE` chuẩn chu kỳ,
 *   kèm 2 `VALARM`: nhắc trước 1 ngày (`-P1D`) và đúng 8h sáng ngày đến hạn (`-PT0M`).
 */
export function buildCalendarFeedIcs(
  items: IcsExportItem[],
  options: IcsBuildOptions = {}
): string {
  const reminderHour =
    typeof options.reminderHour === "number" &&
    Number.isInteger(options.reminderHour) &&
    options.reminderHour >= 0 &&
    options.reminderHour <= 23
      ? options.reminderHour
      : DEFAULT_REMINDER_HOUR;
  const stamp = formatUtcStamp(options.now ?? new Date());

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TingVi//CalendarFeed//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:TingVí",
    "X-WR-TIMEZONE:Asia/Ho_Chi_Minh",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Ho_Chi_Minh",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0700",
    "TZOFFSETTO:+0700",
    "TZNAME:+07",
    "DTSTART:19700101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  for (const item of items) {
    if (item.status && item.status !== "active") continue;

    const dueDate = options.overrideDueDate ?? item.next_due_date;
    const myShare = calculateMyShare(item.amount, item.split_count);
    const summaryPrefix = item.group_name?.trim()
      ? `[TingVí · ${item.group_name.trim()}]`
      : "[TingVí]";
    const summary =
      item.item_type === "trial"
        ? `${summaryPrefix} Hết hạn dùng thử ${item.name} · ${formatVND(myShare)}`
        : `${summaryPrefix} ${item.name} · ${formatVND(myShare)}`;
    const description = buildEventDescription(item, myShare);
    const rrule = buildRRuleForItem(item);
    const dtStart = formatDateTimeLocal(dueDate, reminderHour, 0);
    const dtEnd = formatDateTimeLocal(dueDate, reminderHour, 30);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:tingvi-item-${item.id}@tingvi.app`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${dtStart}`);
    lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsValue(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsValue(description)}`);
    if (rrule) {
      lines.push(`RRULE:${rrule}`);
    }
    // Báo thức 1: Nhắc trước 1 ngày
    lines.push("BEGIN:VALARM");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:${escapeIcsValue(`Ngày mai đến hạn: ${item.name} (${formatVND(myShare)})`)}`);
    lines.push("TRIGGER:-P1D");
    lines.push("END:VALARM");
    // Báo thức 2: Nhắc đúng giờ sáng (mặc định 08:00) ngày đến hạn
    lines.push("BEGIN:VALARM");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:${escapeIcsValue(summary)}`);
    lines.push("TRIGGER:-PT0M");
    lines.push("END:VALARM");
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Tạo đường dẫn mở nhanh Google Calendar 1 chạm (rất tiện cho người dùng Android / Desktop).
 */
export function buildGoogleCalendarUrl(
  item: IcsExportItem,
  options: IcsBuildOptions = {}
): string {
  const dueDate = options.overrideDueDate ?? item.next_due_date;
  const reminderHour =
    typeof options.reminderHour === "number" &&
    Number.isInteger(options.reminderHour) &&
    options.reminderHour >= 0 &&
    options.reminderHour <= 23
      ? options.reminderHour
      : DEFAULT_REMINDER_HOUR;

  const myShare = calculateMyShare(item.amount, item.split_count);
  const summary = buildEventSummary(item, myShare);
  const description = buildEventDescription(item, myShare);
  const dtStart = formatDateTimeLocal(dueDate, reminderHour, 0);
  const dtEnd = formatDateTimeLocal(dueDate, reminderHour, 30);
  const rrule = buildRRuleForItem(item);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: summary,
    dates: `${dtStart}/${dtEnd}`,
    ctz: "Asia/Ho_Chi_Minh",
    details: description,
  });

  if (rrule) {
    params.set("recur", `RRULE:${rrule}`);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Kích hoạt tải tệp .ics về điện thoại / máy tính trên trình duyệt.
 */
export function triggerIcsDownload(icsContent: string, filename: string): void {
  const blob = new Blob([icsContent], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
