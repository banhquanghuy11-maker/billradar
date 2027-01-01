import { describe, expect, it } from "vitest";
import { buildWeeklyInsight } from "@/src/lib/weekly-insights";

describe("buildWeeklyInsight (Bé Ví nhắc khéo hằng tuần)", () => {
  const TODAY = "2027-01-15";

  it("trả về câu động viên khi chưa có dữ liệu chi tiêu tuần này", () => {
    const res = buildWeeklyInsight({
      transactions: [],
      todayISO: TODAY,
    });

    expect(res.thisWeekExpense).toBe(0);
    expect(res.topCategory).toBeNull();
    expect(res.tone).toBe("empty");
    expect(res.message).toContain("5 Xu");
  });

  it("tính đúng % giảm so với tuần trước và khen tặng", () => {
    const res = buildWeeklyInsight({
      transactions: [
        // Tuần này (09/01..15/01): tổng 400k
        {
          type: "expense",
          amount: 400_000,
          category: "food",
          occurred_at: "2027-01-14T05:00:00.000Z",
        },
        // Thu nhập (không tính vào tổng chi)
        {
          type: "income",
          amount: 3_000_000,
          category: "salary",
          occurred_at: "2027-01-14T06:00:00.000Z",
        },
        // Tuần trước (02/01..08/01): tổng 500k -> giảm 20%
        {
          type: "expense",
          amount: 500_000,
          category: "food",
          occurred_at: "2027-01-05T05:00:00.000Z",
        },
      ],
      todayISO: TODAY,
    });

    expect(res.thisWeekExpense).toBe(400_000);
    expect(res.prevWeekExpense).toBe(500_000);
    expect(res.deltaPercent).toBe(-20);
    expect(res.tone).toBe("cheer");
    expect(res.message).toContain("20%");
  });

  it("chọn đúng danh mục chi cao nhất và gắn với hóa đơn sắp đến hạn", () => {
    const res = buildWeeklyInsight({
      transactions: [
        {
          type: "expense",
          amount: 100_000,
          category: "food",
          occurred_at: "2027-01-13T05:00:00.000Z",
        },
        {
          type: "expense",
          amount: 120_000,
          category: "snack",
          occurred_at: "2027-01-14T05:00:00.000Z",
        },
        {
          type: "expense",
          amount: 120_000,
          category: "snack",
          occurred_at: "2027-01-15T05:00:00.000Z",
        },
      ],
      recurringItems: [
        {
          name: "Gói 4G",
          amount: 90_000,
          days_left: 2,
          status: "active",
        },
      ],
      todayISO: TODAY,
    });

    expect(res.topCategory?.category).toBe("snack");
    expect(res.topCategory?.amount).toBe(240_000);
    expect(res.tone).toBe("gentle");
    expect(res.message).toContain("Ăn vặt");
    expect(res.message).toContain("Gói 4G");
  });

  it("cảnh báo nhẹ khi chi tiêu tuần này tăng >= 15% so với tuần trước", () => {
    const res = buildWeeklyInsight({
      transactions: [
        {
          type: "expense",
          amount: 600_000,
          category: "shopping",
          occurred_at: "2027-01-14T05:00:00.000Z",
        },
        {
          type: "expense",
          amount: 400_000,
          category: "food",
          occurred_at: "2027-01-04T05:00:00.000Z",
        },
      ],
      todayISO: TODAY,
    });

    expect(res.deltaPercent).toBe(50);
    expect(res.topCategory?.category).toBe("shopping");
    expect(res.tone).toBe("gentle");
    expect(res.message).toContain("50%");
    expect(res.message).toContain("Mua sắm");
  });
});
