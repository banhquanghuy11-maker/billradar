import { afterEach, describe, expect, it } from "vitest";
import {
  isCalendarFeedSecretConfigured,
  signCalendarFeedToken,
  verifyCalendarFeedToken,
} from "@/src/lib/calendar-token";
import { buildCalendarFeedIcs } from "@/src/lib/ics";
import {
  normalizeTransferCodeKey,
  parseVcbNotificationText,
} from "@/src/lib/vcb-parser";

const ORIGINAL_ENV = {
  CALENDAR_FEED_SECRET: process.env.CALENDAR_FEED_SECRET,
  ADMIN_ACTION_SECRET: process.env.ADMIN_ACTION_SECRET,
  CRON_SECRET: process.env.CRON_SECRET,
};

afterEach(() => {
  for (const [key, val] of Object.entries(ORIGINAL_ENV)) {
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
});

describe("calendar-token (HMAC-SHA256)", () => {
  const TEST_SECRET = "tingvi-super-secret-key-2026";
  const USER_ID = "11111111-2222-4333-8444-555555555555";

  it("ký và xác thực thành công token cho userId", () => {
    const token = signCalendarFeedToken(USER_ID, { secret: TEST_SECRET });
    expect(token.split(".")).toHaveLength(2);

    const verified = verifyCalendarFeedToken(token, { secret: TEST_SECRET });
    expect(verified).toEqual({ valid: true, userId: USER_ID });
  });

  it("từ chối token bị sửa payload, sửa chữ ký hoặc sai secret", () => {
    const token = signCalendarFeedToken(USER_ID, { secret: TEST_SECRET });
    const [payloadPart, sigPart] = token.split(".");

    // Sai chữ ký
    const flippedSig = `${sigPart.slice(0, -1)}${sigPart.endsWith("A") ? "B" : "A"}`;
    expect(
      verifyCalendarFeedToken(`${payloadPart}.${flippedSig}`, {
        secret: TEST_SECRET,
      })
    ).toEqual({ valid: false });

    // Sửa payload
    const fakePayload = Buffer.from(
      JSON.stringify({ uid: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", v: 1 })
    ).toString("base64url");
    expect(
      verifyCalendarFeedToken(`${fakePayload}.${sigPart}`, {
        secret: TEST_SECRET,
      })
    ).toEqual({ valid: false });

    // Sai secret
    expect(
      verifyCalendarFeedToken(token, { secret: "wrong-secret" })
    ).toEqual({ valid: false });

    // Rỗng / sai định dạng
    expect(verifyCalendarFeedToken("", { secret: TEST_SECRET })).toEqual({
      valid: false,
    });
    expect(verifyCalendarFeedToken("abc", { secret: TEST_SECRET })).toEqual({
      valid: false,
    });
  });

  it("ưu tiên đọc secret theo thứ tự CALENDAR_FEED_SECRET > ADMIN_ACTION_SECRET > CRON_SECRET và báo lỗi nếu thiếu cả 3", () => {
    delete process.env.CALENDAR_FEED_SECRET;
    delete process.env.ADMIN_ACTION_SECRET;
    delete process.env.CRON_SECRET;

    expect(isCalendarFeedSecretConfigured()).toBe(false);
    expect(() => signCalendarFeedToken(USER_ID)).toThrow();

    process.env.CRON_SECRET = "cron-only-secret";
    expect(isCalendarFeedSecretConfigured()).toBe(true);
    const tCron = signCalendarFeedToken(USER_ID);
    expect(verifyCalendarFeedToken(tCron, { secret: "cron-only-secret" })).toEqual({
      valid: true,
      userId: USER_ID,
    });

    process.env.ADMIN_ACTION_SECRET = "admin-action-secret";
    const tAdmin = signCalendarFeedToken(USER_ID);
    expect(
      verifyCalendarFeedToken(tAdmin, { secret: "admin-action-secret" })
    ).toEqual({ valid: true, userId: USER_ID });

    process.env.CALENDAR_FEED_SECRET = "calendar-feed-secret";
    const tCal = signCalendarFeedToken(USER_ID);
    expect(
      verifyCalendarFeedToken(tCal, { secret: "calendar-feed-secret" })
    ).toEqual({ valid: true, userId: USER_ID });
  });
});

describe("buildCalendarFeedIcs (RFC 5545 Feed)", () => {
  it("sinh chuẩn VCALENDAR, VEVENT, RRULE, 2 VALARM (-P1D & -PT0M) và chuẩn CRLF", () => {
    const ics = buildCalendarFeedIcs(
      [
        {
          id: "item-1",
          name: "Tiền phòng trọ",
          item_type: "fixed_bill",
          amount: 3_000_000,
          split_count: 2,
          billing_cycle: "monthly",
          next_due_date: "2026-05-05",
          remind_before_days: 3,
          status: "active",
          group_name: "Phòng 302",
        },
        {
          id: "item-2",
          name: "CapCut Pro",
          item_type: "trial",
          amount: 199_000,
          split_count: 1,
          billing_cycle: "monthly",
          next_due_date: "2026-05-10",
          remind_before_days: 2,
          status: "active",
        },
        {
          id: "item-paused",
          name: "Khoản tạm dừng",
          item_type: "subscription",
          amount: 50_000,
          split_count: 1,
          billing_cycle: "monthly",
          next_due_date: "2026-05-12",
          remind_before_days: 1,
          status: "paused",
        },
      ],
      { reminderHour: 8, now: new Date("2026-05-01T00:00:00.000Z") }
    );

    // Đảm bảo chuẩn CRLF tuyệt đối (không có LF lẻ)
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");

    // Header chuẩn Feed đăng ký
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("X-WR-CALNAME:TingVí\r\n");
    expect(ics).toContain("X-WR-TIMEZONE:Asia/Ho_Chi_Minh\r\n");
    expect(ics).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT6H\r\n");
    expect(ics).toContain("X-PUBLISHED-TTL:PT6H\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");

    // Chỉ có 2 VEVENT (bỏ qua khoản paused)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:tingvi-item-item-1@tingvi.app\r\n");
    expect(ics).toContain("UID:tingvi-item-item-2@tingvi.app\r\n");
    expect(ics).not.toContain("item-paused");

    // Định kỳ có RRULE, gói dùng thử không có RRULE
    expect(ics).toContain("RRULE:FREQ=MONTHLY\r\n");
    expect(ics.match(/RRULE:/g)).toHaveLength(1);

    // Mỗi VEVENT có đúng 2 VALARM (-P1D và -PT0M) => tổng cộng 4 VALARM
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(4);
    expect(ics.match(/TRIGGER:-P1D/g)).toHaveLength(2);
    expect(ics.match(/TRIGGER:-PT0M/g)).toHaveLength(2);

    // SUMMARY chứa [TingVí] và số tiền phần bạn
    expect(ics).toContain("SUMMARY:[TingVí · Phòng 302] Tiền phòng trọ");
    expect(ics).toContain("1.500.000");
  });
});

describe("parseVcbNotificationText (MacroDroid / VCB)", () => {
  it("trích xuất chuẩn số tiền ghi có và mã chuyển khoản từ tin nhắn VCB", () => {
    const parsed = parseVcbNotificationText(
      "SD TK 1025765518 +10,000VND luc 10:15 01/05/2026. SD 5,200,000VND. ND: TINGVI PRO 8K4P2M"
    );
    expect(parsed.amount).toBe(10_000);
    expect(parsed.transferCode).toBe("TINGVI PRO 8K4P2M");
    expect(normalizeTransferCodeKey(parsed.transferCode)).toBe("TINGVIPRO8K4P2M");
  });

  it("nhận diện mã viết liền không dấu cách và số tiền ngăn cách dấu chấm", () => {
    const parsed = parseVcbNotificationText(
      "VCB: Tai khoan nhan +5.000 VND. Noi dung: TINGVIPRO9A2B3C"
    );
    expect(parsed.amount).toBe(5_000);
    expect(parsed.transferCode).toBe("TINGVI PRO 9A2B3C");
  });

  it("trả về null an toàn khi nội dung không liên quan", () => {
    const parsed = parseVcbNotificationText("Khuyen mai VCB Digibank thang 5");
    expect(parsed.amount).toBeNull();
    expect(parsed.transferCode).toBeNull();
  });
});
