import { describe, expect, it } from "vitest";
import {
  buildGoogleCalendarUrl,
  buildIcsCalendar,
  buildRRuleForItem,
  buildSingleItemIcs,
  type IcsExportItem,
} from "@/src/lib/ics";

const MONTHLY_ROOM_BILL: IcsExportItem = {
  id: "item-room-1",
  name: "Tiền phòng trọ",
  category: "Nhà ở",
  item_type: "fixed_bill",
  amount: 3_000_000,
  split_count: 2,
  billing_cycle: "monthly",
  next_due_date: "2026-05-05",
  remind_before_days: 3,
  payment_source: "Chuyển khoản MB",
  notes: "Gồm tiền rác",
  status: "active",
  group_name: "Phòng 402",
};

const TRIAL_CAPCUT: IcsExportItem = {
  id: "item-trial-2",
  name: "CapCut Pro",
  category: "AI & Công cụ",
  item_type: "trial",
  amount: 199_000,
  split_count: 1,
  billing_cycle: "monthly",
  next_due_date: "2026-05-12",
  remind_before_days: 2,
  status: "active",
};

const YEARLY_INSURANCE: IcsExportItem = {
  id: "item-year-3",
  name: "Bảo hiểm xe máy",
  category: "Di chuyển",
  item_type: "fixed_bill",
  amount: 1_200_000,
  split_count: 1,
  billing_cycle: "yearly",
  next_due_date: "2026-06-15",
  remind_before_days: 7,
  status: "active",
};

const PAUSED_ITEM: IcsExportItem = {
  id: "item-paused-4",
  name: "Gói tạm dừng",
  item_type: "subscription",
  amount: 99_000,
  split_count: 1,
  billing_cycle: "monthly",
  next_due_date: "2026-05-20",
  remind_before_days: 1,
  status: "paused",
};

describe("src/lib/ics.ts — Xuất lịch RFC 5545 (.ics) & Google Calendar", () => {
  it("tạo đúng cấu trúc VCALENDAR, VTIMEZONE, VEVENT, RRULE, VALARM và xuống dòng chuẩn CRLF (\\r\\n)", () => {
    const ics = buildSingleItemIcs(MONTHLY_ROOM_BILL, {
      reminderHour: 9,
      now: new Date("2026-04-10T01:00:00.000Z"),
    });

    // Chuẩn RFC 5545 bắt buộc kết thúc dòng bằng CRLF (\r\n), không có \n đứng đơn lẻ
    expect(ics.endsWith("\r\n")).toBe(true);
    const loneLfMatches = ics.replace(/\r\n/g, "").includes("\n");
    expect(loneLfMatches).toBe(false);

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("VERSION:2.0\r\n");
    expect(ics).toContain("BEGIN:VTIMEZONE\r\n");
    expect(ics).toContain("TZID:Asia/Ho_Chi_Minh\r\n");
    expect(ics).toContain("BEGIN:VEVENT\r\n");
    expect(ics).toContain("DTSTART;TZID=Asia/Ho_Chi_Minh:20260505T090000\r\n");
    expect(ics).toContain("DTEND;TZID=Asia/Ho_Chi_Minh:20260505T093000\r\n");
    expect(ics).toContain(
      "SUMMARY:[TingVí · Phòng 402] Tiền phòng trọ - Phần bạn: 1.500.000"
    );
    expect(ics).toContain("RRULE:FREQ=MONTHLY\r\n");
    expect(ics).toContain("BEGIN:VALARM\r\n");
    expect(ics).toContain("TRIGGER:-P3D\r\n");
    expect(ics).toContain("END:VALARM\r\n");
    expect(ics).toContain("END:VEVENT\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("không sinh RRULE cho gói Dùng thử (Trial) và bỏ qua khoản không active khi xuất hàng loạt", () => {
    const ics = buildIcsCalendar(
      [MONTHLY_ROOM_BILL, TRIAL_CAPCUT, YEARLY_INSURANCE, PAUSED_ITEM],
      { reminderHour: 8 }
    );

    const eventCount = (ics.match(/BEGIN:VEVENT\r\n/g) ?? []).length;
    expect(eventCount).toBe(3); // Không tính PAUSED_ITEM

    // Tách block VEVENT của Trial để chắc chắn không có RRULE
    const events = ics.split("BEGIN:VEVENT\r\n").slice(1);
    const trialEvent = events.find((e) => e.includes("CapCut Pro"));
    expect(trialEvent).toBeDefined();
    expect(trialEvent).not.toContain("RRULE:");
    expect(trialEvent).toContain("TRIGGER:-P2D\r\n");

    const yearlyEvent = events.find((e) => e.includes("Bảo hiểm xe máy"));
    expect(yearlyEvent).toContain("RRULE:FREQ=YEARLY\r\n");
    expect(yearlyEvent).toContain("TRIGGER:-P7D\r\n");
  });

  it("buildRRuleForItem ánh xạ đúng tất cả 5 chu kỳ thanh toán", () => {
    expect(
      buildRRuleForItem({ item_type: "fixed_bill", billing_cycle: "weekly" })
    ).toBe("FREQ=WEEKLY");
    expect(
      buildRRuleForItem({ item_type: "fixed_bill", billing_cycle: "monthly" })
    ).toBe("FREQ=MONTHLY");
    expect(
      buildRRuleForItem({ item_type: "fixed_bill", billing_cycle: "quarterly" })
    ).toBe("FREQ=MONTHLY;INTERVAL=3");
    expect(
      buildRRuleForItem({ item_type: "fixed_bill", billing_cycle: "yearly" })
    ).toBe("FREQ=YEARLY");
    expect(
      buildRRuleForItem({
        item_type: "subscription",
        billing_cycle: "custom_days",
        custom_interval_days: 180,
      })
    ).toBe("FREQ=DAILY;INTERVAL=180");
    expect(
      buildRRuleForItem({ item_type: "trial", billing_cycle: "monthly" })
    ).toBeNull();
  });

  it("buildGoogleCalendarUrl sinh đường dẫn 1 chạm chuẩn cho khoản định kỳ và bỏ recur cho Trial", () => {
    const billUrl = new URL(
      buildGoogleCalendarUrl(MONTHLY_ROOM_BILL, { reminderHour: 8 })
    );
    expect(billUrl.origin + billUrl.pathname).toBe(
      "https://calendar.google.com/calendar/render"
    );
    expect(billUrl.searchParams.get("action")).toBe("TEMPLATE");
    expect(billUrl.searchParams.get("ctz")).toBe("Asia/Ho_Chi_Minh");
    expect(billUrl.searchParams.get("dates")).toBe(
      "20260505T080000/20260505T083000"
    );
    expect(billUrl.searchParams.get("recur")).toBe("RRULE:FREQ=MONTHLY");
    expect(billUrl.searchParams.get("text")).toContain("Tiền phòng trọ");

    const trialUrl = new URL(
      buildGoogleCalendarUrl(TRIAL_CAPCUT, { reminderHour: 20 })
    );
    expect(trialUrl.searchParams.get("dates")).toBe(
      "20260512T200000/20260512T203000"
    );
    expect(trialUrl.searchParams.get("recur")).toBeNull();
  });
});
