import { describe, expect, it } from "vitest";
import {
  buildSplitReminderMessage,
  buildVietQRUrl,
  calculateAmountToCollect,
  calculateDaysLeft,
  calculateItemMonthlyBurn,
  calculateMyShare,
  calculateNextDueDate,
  calculateSplitBreakdown,
  calculateTotalMonthlyBurn,
  daysInMonth,
  getItemOccurrencesInMonth,
  getRadarStatus,
  getSurvivalLevel,
  getTodayInHoChiMinh,
  isLeapYear,
  shouldTriggerReminder,
  type MonthlyBurnInput,
} from "@/src/lib/billing-date";

describe("billing-date: lịch & múi giờ Asia/Ho_Chi_Minh", () => {
  it("kiểm tra năm nhuận chính xác (chia hết 4, 100, 400)", () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2025)).toBe(false);
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);
  });

  it("trả về đúng số ngày trong tháng cho năm thường và năm nhuận", () => {
    expect(daysInMonth(2025, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2025, 4)).toBe(30);
    expect(daysInMonth(2025, 1)).toBe(31);
  });

  it("chuyển đổi đúng ngày hiện tại theo múi giờ UTC+7 (Asia/Ho_Chi_Minh)", () => {
    // 16:59:59 UTC ngày 31/01 => 23:59:59 UTC+7 vẫn là 31/01
    expect(getTodayInHoChiMinh(new Date("2026-01-31T16:59:59Z"))).toBe(
      "2026-01-31"
    );
    // 17:00:00 UTC ngày 31/01 => 00:00:00 UTC+7 đã sang 01/02
    expect(getTodayInHoChiMinh(new Date("2026-01-31T17:00:00Z"))).toBe(
      "2026-02-01"
    );
    // 17:30:00 UTC ngày 31/12/2025 => 00:30:00 UTC+7 ngày 01/01/2026
    expect(getTodayInHoChiMinh(new Date("2025-12-31T17:30:00Z"))).toBe(
      "2026-01-01"
    );
  });
});

describe("billing-date: calculateNextDueDate (5 chu kỳ & bảo toàn anchor_day)", () => {
  it("monthly với anchor_day = 31 (năm thường): 31/01 -> 28/02 -> 31/03 -> 30/04 -> 31/05", () => {
    const feb = calculateNextDueDate("2025-01-31", "monthly", 31);
    expect(feb).toBe("2025-02-28");

    const mar = calculateNextDueDate(feb, "monthly", 31);
    expect(mar).toBe("2025-03-31");

    const apr = calculateNextDueDate(mar, "monthly", 31);
    expect(apr).toBe("2025-04-30");

    const may = calculateNextDueDate(apr, "monthly", 31);
    expect(may).toBe("2025-05-31");
  });

  it("monthly với anchor_day = 31 (năm nhuận 2024): 31/01 -> 29/02 -> 31/03", () => {
    const febLeap = calculateNextDueDate("2024-01-31", "monthly", 31);
    expect(febLeap).toBe("2024-02-29");

    const marLeap = calculateNextDueDate(febLeap, "monthly", 31);
    expect(marLeap).toBe("2024-03-31");
  });

  it("monthly với anchor_day = 29 và 30 qua tháng 2 năm thường & năm nhuận", () => {
    expect(calculateNextDueDate("2025-01-29", "monthly", 29)).toBe("2025-02-28");
    expect(calculateNextDueDate("2025-02-28", "monthly", 29)).toBe("2025-03-29");

    expect(calculateNextDueDate("2024-01-29", "monthly", 29)).toBe("2024-02-29");
    expect(calculateNextDueDate("2024-02-29", "monthly", 29)).toBe("2024-03-29");

    expect(calculateNextDueDate("2025-01-30", "monthly", 30)).toBe("2025-02-28");
    expect(calculateNextDueDate("2025-02-28", "monthly", 30)).toBe("2025-03-30");

    expect(calculateNextDueDate("2024-01-30", "monthly", 30)).toBe("2024-02-29");
    expect(calculateNextDueDate("2024-02-29", "monthly", 30)).toBe("2024-03-30");
  });

  it("monthly chuyển giao qua năm mới", () => {
    expect(calculateNextDueDate("2025-12-31", "monthly", 31)).toBe("2026-01-31");
    expect(calculateNextDueDate("2025-12-15", "monthly", 15)).toBe("2026-01-15");
  });

  it("weekly tịnh tiến chính xác +7 ngày qua ranh giới tháng và năm nhuận", () => {
    expect(calculateNextDueDate("2025-01-28", "weekly", 28)).toBe("2025-02-04");
    expect(calculateNextDueDate("2024-02-25", "weekly", 25)).toBe("2024-03-03");
    expect(calculateNextDueDate("2025-12-29", "weekly", 29)).toBe("2026-01-05");
  });

  it("quarterly tịnh tiến +3 tháng và phục hồi anchor_day = 31", () => {
    const q1 = calculateNextDueDate("2024-11-30", "quarterly", 31);
    expect(q1).toBe("2025-02-28");

    const q2 = calculateNextDueDate(q1, "quarterly", 31);
    expect(q2).toBe("2025-05-31");

    const qLeap = calculateNextDueDate("2023-11-30", "quarterly", 31);
    expect(qLeap).toBe("2024-02-29");
  });

  it("yearly xử lý chuẩn ngày 29/02 năm nhuận và phục hồi về 29/02 sau 4 năm", () => {
    const y2025 = calculateNextDueDate("2024-02-29", "yearly", 29);
    expect(y2025).toBe("2025-02-28");

    const y2026 = calculateNextDueDate(y2025, "yearly", 29);
    expect(y2026).toBe("2026-02-28");

    const y2027 = calculateNextDueDate(y2026, "yearly", 29);
    expect(y2027).toBe("2027-02-28");

    const y2028 = calculateNextDueDate(y2027, "yearly", 29);
    expect(y2028).toBe("2028-02-29");
  });

  it("custom_days cộng đúng số ngày tùy chỉnh và báo lỗi nếu thiếu interval hợp lệ", () => {
    expect(calculateNextDueDate("2025-01-01", "custom_days", 1, 10)).toBe(
      "2025-01-11"
    );
    expect(calculateNextDueDate("2025-02-20", "custom_days", 20, 45)).toBe(
      "2025-04-06"
    );
    expect(calculateNextDueDate("2024-02-20", "custom_days", 20, 15)).toBe(
      "2024-03-06"
    );

    expect(() =>
      calculateNextDueDate("2025-01-01", "custom_days", 1, null)
    ).toThrow();
    expect(() =>
      calculateNextDueDate("2025-01-01", "custom_days", 1, 0)
    ).toThrow();
  });
});

describe("billing-date: calculateDaysLeft & getRadarStatus", () => {
  it("tính đúng số ngày còn lại theo ngày tham chiếu & múi giờ Asia/Ho_Chi_Minh", () => {
    expect(calculateDaysLeft("2026-03-10", "2026-03-15")).toBe(-5);
    expect(calculateDaysLeft("2026-03-15", "2026-03-15")).toBe(0);
    expect(calculateDaysLeft("2026-03-17", "2026-03-15")).toBe(2);
    expect(calculateDaysLeft("2026-03-22", "2026-03-15")).toBe(7);

    // 18:00 UTC ngày 14/03 = 01:00 UTC+7 ngày 15/03 => đến hạn 15/03 thì days_left = 0
    expect(
      calculateDaysLeft("2026-03-15", new Date("2026-03-14T18:00:00Z"))
    ).toBe(0);
  });

  it("phân tầng trạng thái Radar đúng ngưỡng SPEC.md", () => {
    expect(getRadarStatus(-10)).toBe("overdue");
    expect(getRadarStatus(-1)).toBe("overdue");
    expect(getRadarStatus(0)).toBe("urgent");
    expect(getRadarStatus(1)).toBe("urgent");
    expect(getRadarStatus(2)).toBe("urgent");
    expect(getRadarStatus(3)).toBe("upcoming");
    expect(getRadarStatus(7)).toBe("upcoming");
    expect(getRadarStatus(8)).toBe("safe");
    expect(getRadarStatus(30)).toBe("safe");
  });
});

describe("billing-date: chia tiền (split bill) & chuẩn hóa chi phí tháng", () => {
  it("tính đúng my_share và tiền cần thu lại khi split_count = 1 và > 1", () => {
    expect(calculateMyShare(3000000, 1)).toBe(3000000);
    expect(calculateAmountToCollect(3000000, 1)).toBe(0);

    expect(calculateMyShare(260000, 4)).toBe(65000);
    expect(calculateAmountToCollect(260000, 4)).toBe(195000);

    // Kiểm tra làm tròn khi chia không hết (100.000 / 3 = 33.333, thu lại 66.667)
    const breakdown = calculateSplitBreakdown(100000, 3);
    expect(breakdown.myShare).toBe(33333);
    expect(breakdown.amountToCollect).toBe(66667);
    expect(breakdown.myShare + breakdown.amountToCollect).toBe(100000);
    expect(breakdown.friendsCount).toBe(2);
  });

  it("tính đúng monthly_burn cho cả 5 loại chu kỳ dựa trên my_share", () => {
    const weekly: MonthlyBurnInput = {
      amount: 240000,
      split_count: 2, // my_share = 120000 -> 120000 * 52 / 12 = 520000
      billing_cycle: "weekly",
      item_type: "fixed_bill",
      status: "active",
    };
    const monthly: MonthlyBurnInput = {
      amount: 3000000,
      split_count: 2, // my_share = 1500000
      billing_cycle: "monthly",
      item_type: "fixed_bill",
      status: "active",
    };
    const quarterly: MonthlyBurnInput = {
      amount: 900000,
      split_count: 3, // my_share = 300000 -> / 3 = 100000
      billing_cycle: "quarterly",
      item_type: "subscription",
      status: "active",
    };
    const yearly: MonthlyBurnInput = {
      amount: 1200000,
      split_count: 1, // my_share = 1200000 -> / 12 = 100000
      billing_cycle: "yearly",
      item_type: "subscription",
      status: "active",
    };
    const customDays: MonthlyBurnInput = {
      amount: 300000,
      split_count: 3, // my_share = 100000 -> * 30 / 15 = 200000
      billing_cycle: "custom_days",
      custom_interval_days: 15,
      item_type: "subscription",
      status: "active",
    };

    expect(calculateItemMonthlyBurn(weekly)).toBe(520000);
    expect(calculateItemMonthlyBurn(monthly)).toBe(1500000);
    expect(calculateItemMonthlyBurn(quarterly)).toBe(100000);
    expect(calculateItemMonthlyBurn(yearly)).toBe(100000);
    expect(calculateItemMonthlyBurn(customDays)).toBe(200000);

    expect(
      calculateTotalMonthlyBurn([weekly, monthly, quarterly, yearly, customDays])
    ).toBe(2420000);
  });

  it("loại trừ gói trial và các khoản paused/cancelled khỏi monthly_burn", () => {
    const items: MonthlyBurnInput[] = [
      {
        amount: 500000,
        split_count: 1,
        billing_cycle: "monthly",
        item_type: "trial",
        status: "active",
      },
      {
        amount: 400000,
        split_count: 1,
        billing_cycle: "monthly",
        item_type: "subscription",
        status: "paused",
      },
      {
        amount: 300000,
        split_count: 1,
        billing_cycle: "monthly",
        item_type: "fixed_bill",
        status: "cancelled",
      },
      {
        amount: 200000,
        split_count: 2,
        billing_cycle: "monthly",
        item_type: "subscription",
        status: "active",
      },
    ];

    expect(calculateTotalMonthlyBurn(items)).toBe(100000);
  });

  it("phân loại đúng Survival Meter (< 50% safe, 50-70% warning, > 70% danger)", () => {
    expect(getSurvivalLevel(2000000, 5000000).level).toBe("safe");
    expect(getSurvivalLevel(2500000, 5000000).level).toBe("warning");
    expect(getSurvivalLevel(3500000, 5000000).level).toBe("warning");
    expect(getSurvivalLevel(3600000, 5000000).level).toBe("danger");
  });

  it("tạo đúng URL ảnh VietQR và tin nhắn nhắc đóng tiền Zalo", () => {
    const qrUrl = buildVietQRUrl({
      bankBin: "970422",
      bankAccountNo: "0123456789",
      bankAccountName: "NGUYEN VAN A",
      amount: 65000,
      note: "Spotify T03",
    });

    expect(qrUrl).toBe(
      "https://img.vietqr.io/image/970422-0123456789-compact2.png?amount=65000&addInfo=Spotify%20T03&accountName=NGUYEN%20VAN%20A"
    );

    const msg = buildSplitReminderMessage({
      itemName: "YouTube Premium",
      totalAmount: 260000,
      splitCount: 4,
      perPersonAmount: 65000,
      dueDate: "2026-04-15",
      bankLabel: "MB Bank",
      bankAccountNo: "0123456789",
      bankAccountName: "NGUYEN VAN A",
    });

    expect(msg).toContain("YouTube Premium");
    expect(msg).toContain("15/04/2026");
    expect(msg).toContain("MB Bank - 0123456789");
  });

  it("kiểm tra điều kiện gửi nhắc hạn Cron (remind_before_days, 1, 0)", () => {
    expect(shouldTriggerReminder(3, 3)).toBe(true);
    expect(shouldTriggerReminder(2, 3)).toBe(false);
    expect(shouldTriggerReminder(1, 3)).toBe(true);
    expect(shouldTriggerReminder(0, 3)).toBe(true);
    expect(shouldTriggerReminder(-1, 3)).toBe(false);
    expect(shouldTriggerReminder(5, 5)).toBe(true);
  });

  it("chiếu đúng các ngày đến hạn trong tháng trên Lịch (/calendar)", () => {
    // Khoản monthly anchor_day=31 bắt đầu 31/01/2025 -> tháng 2 là 28/02, tháng 3 là 31/03
    const monthly31 = {
      next_due_date: "2025-01-31",
      billing_cycle: "monthly" as const,
      anchor_day: 31,
    };
    expect(getItemOccurrencesInMonth(monthly31, 2025, 2)).toEqual([
      "2025-02-28",
    ]);
    expect(getItemOccurrencesInMonth(monthly31, 2025, 3)).toEqual([
      "2025-03-31",
    ]);
    expect(getItemOccurrencesInMonth(monthly31, 2024, 12)).toEqual([]);

    // Khoản weekly trong tháng 3/2025
    const weekly = {
      next_due_date: "2025-03-03",
      billing_cycle: "weekly" as const,
      anchor_day: 3,
    };
    expect(getItemOccurrencesInMonth(weekly, 2025, 3)).toEqual([
      "2025-03-03",
      "2025-03-10",
      "2025-03-17",
      "2025-03-24",
      "2025-03-31",
    ]);
  });
});
