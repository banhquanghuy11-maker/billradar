import { describe, expect, it } from "vitest";
import {
  buildIcsCalendarEvent,
  buildMonthCalendarSummary,
  calculateSinkingFundPlan,
  formatCompactVND,
  getLongTermCycleMonths,
  isSinkingFundEligible,
  type CalendarProjectableItem,
} from "@/src/lib/calendar-sinking";

describe("calendar-sinking: dự phóng ngày đến hạn trên Lịch tháng & tuần nặng nhất", () => {
  const sampleItems: CalendarProjectableItem[] = [
    {
      id: "rent",
      name: "Tiền phòng trọ",
      status: "active",
      item_type: "fixed_bill",
      amount: 6_000_000,
      split_count: 4, // my_share = 1.500.000
      billing_cycle: "monthly",
      anchor_day: 31,
      next_due_date: "2026-01-31",
      group_id: "grp-1",
    },
    {
      id: "net",
      name: "Wifi phòng",
      status: "active",
      item_type: "fixed_bill",
      amount: 240_000,
      split_count: 4, // my_share = 60.000
      billing_cycle: "monthly",
      anchor_day: 5,
      next_due_date: "2026-01-05",
      group_id: "grp-1",
    },
    {
      id: "gym",
      name: "Thẻ tập gym",
      status: "active",
      item_type: "subscription",
      amount: 900_000,
      split_count: 1, // my_share = 900.000
      billing_cycle: "quarterly",
      anchor_day: 6,
      next_due_date: "2026-01-06",
      group_id: null,
    },
    {
      id: "trial-ai",
      name: "AI Pro Trial",
      status: "active",
      item_type: "trial",
      amount: 500_000,
      split_count: 1, // trial -> 0đ trong tổng tiền dự kiến
      billing_cycle: "monthly",
      anchor_day: 12,
      next_due_date: "2026-01-12",
      group_id: null,
    },
    {
      id: "paused-bill",
      name: "Gói tạm dừng",
      status: "paused",
      item_type: "subscription",
      amount: 500_000,
      split_count: 1,
      billing_cycle: "monthly",
      anchor_day: 10,
      next_due_date: "2026-01-10",
      group_id: null,
    },
  ];

  it("dự phóng chính xác tháng hiện tại, tháng kế tiếp (31/01 -> 28/02 -> 31/03) và chu kỳ theo quý", () => {
    // Tháng 2/2026: Tiền phòng neo 31 rơi vào 28/02, Wifi rơi 05/02, Gym (quarterly từ T1) không rơi T2
    const feb = buildMonthCalendarSummary(sampleItems, 2026, 2);
    expect(feb.daysMap.get("2026-02-28")?.items.map((i) => i.id)).toEqual([
      "rent",
    ]);
    expect(feb.daysMap.get("2026-02-05")?.items.map((i) => i.id)).toEqual([
      "net",
    ]);
    expect(feb.daysMap.has("2026-02-06")).toBe(false);
    // Khoản tạm dừng không xuất hiện
    expect(feb.daysMap.has("2026-02-10")).toBe(false);
    // Tổng phần bạn tháng 2 = 1.500.000 + 60.000 (không cộng trial)
    expect(feb.monthTotalMyShare).toBe(1_560_000);

    // Tháng 4/2026: Gym (quarterly: T1 -> T4) xuất hiện lại vào 06/04
    const apr = buildMonthCalendarSummary(sampleItems, 2026, 4);
    expect(apr.daysMap.get("2026-04-06")?.items.map((i) => i.id)).toEqual([
      "gym",
    ]);
  });

  it("phát hiện đúng tuần bị dồn tiền nặng nhất trong tháng và rút gọn số tiền đẹp mắt", () => {
    // Tháng 1/2026: tuần 26–31/01 có tiền phòng 1.500.000đ, tuần 05–11/01 có Wifi (60k) + Gym (900k) = 960k
    const jan = buildMonthCalendarSummary(sampleItems, 2026, 1);
    expect(jan.heaviestWeek).not.toBeNull();
    expect(jan.heaviestWeek?.label).toBe("26–31/01");
    expect(jan.heaviestWeek?.totalMyShare).toBe(1_500_000);
    expect(jan.heaviestWeek?.itemCount).toBe(1);

    expect(formatCompactVND(1_500_000)).toBe("1.5tr");
    expect(formatCompactVND(90_000)).toBe("90k");
    expect(formatCompactVND(2_000_000)).toBe("2tr");
  });

  it("sinh tệp lịch .ics chuẩn RFC 5545 để thêm vào lịch điện thoại", () => {
    const ics = buildIcsCalendarEvent({
      id: "rent",
      name: "Tiền phòng trọ",
      dueDate: "2026-02-28",
      amount: 6_000_000,
      myShare: 1_500_000,
      splitCount: 4,
      groupName: "Phòng 302",
    });

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20260228");
    expect(ics).toContain("DTEND;VALUE=DATE:20260301");
    expect(ics).toContain("[Phòng 302] Tiền phòng trọ");
    expect(ics).toContain("BEGIN:VALARM");
  });
});

describe("calendar-sinking: Quỹ gom dài kỳ (Sinking Fund)", () => {
  it("nhận diện chính xác các khoản chu kỳ >= 3 tháng đang hoạt động (loại trừ monthly, weekly, trial, paused)", () => {
    expect(getLongTermCycleMonths("quarterly")).toBe(3);
    expect(getLongTermCycleMonths("yearly")).toBe(12);
    expect(getLongTermCycleMonths("custom_days", 180)).toBe(6);
    expect(getLongTermCycleMonths("custom_days", 30)).toBe(0);

    expect(
      isSinkingFundEligible({
        status: "active",
        item_type: "fixed_bill",
        billing_cycle: "quarterly",
      })
    ).toBe(true);
    expect(
      isSinkingFundEligible({
        status: "active",
        item_type: "subscription",
        billing_cycle: "yearly",
      })
    ).toBe(true);
    expect(
      isSinkingFundEligible({
        status: "active",
        item_type: "fixed_bill",
        billing_cycle: "custom_days",
        custom_interval_days: 180,
      })
    ).toBe(true);
    expect(
      isSinkingFundEligible({
        status: "active",
        item_type: "fixed_bill",
        billing_cycle: "monthly",
      })
    ).toBe(false);
    expect(
      isSinkingFundEligible({
        status: "active",
        item_type: "trial",
        billing_cycle: "yearly",
      })
    ).toBe(false);
    expect(
      isSinkingFundEligible({
        status: "paused",
        item_type: "fixed_bill",
        billing_cycle: "yearly",
      })
    ).toBe(false);
  });

  it("tính đúng phần tiền người dùng, mức trích gợi ý mỗi tháng (Math.ceil) và không vượt quá userShare khi cộng tháng mới", () => {
    const plan = calculateSinkingFundPlan(
      {
        amount: 2_000_000,
        split_count: 2, // userShare = 1.000.000
        billing_cycle: "quarterly", // 3 tháng -> Math.ceil(1.000.000 / 3) = 333.334
        item_type: "fixed_bill",
        status: "active",
        next_due_date: "2026-04-01",
        sinking_saved_amount: 800_000,
      },
      "2026-02-01"
    );

    expect(plan.userShare).toBe(1_000_000);
    expect(plan.months).toBe(3);
    expect(plan.monthlySuggested).toBe(333_334);
    expect(plan.savedAmount).toBe(800_000);
    expect(plan.remainingToSave).toBe(200_000);
    // 800.000 + 333.334 bị chặn tối đa tại userShare = 1.000.000
    expect(plan.nextSavedAfterMonthlyTopUp).toBe(1_000_000);
    expect(plan.progressPercent).toBe(80);
    expect(plan.monthsRemaining).toBe(2);
    expect(plan.isCompleted).toBe(false);
  });
});
