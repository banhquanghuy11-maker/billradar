import { describe, expect, it } from "vitest";
import {
  computeMonthForecast,
  getMascotPetQuote,
} from "@/src/lib/finance-forecast";

describe("computeMonthForecast", () => {
  it("trả về trạng thái unset khi chưa đặt ngân sách tháng", () => {
    const res = computeMonthForecast({
      monthlyBudget: 0,
      recurringMonthlyTotal: 0,
      dailyExpenseThisMonth: 0,
      todayISO: "2026-06-10",
    });
    expect(res.status).toBe("unset");
    expect(res.runOutDay).toBeNull();
  });

  it("dự báo dư cuối tháng khi tốc độ chi tiêu an toàn", () => {
    // Tháng 6 có 30 ngày, ngày 10 đã chi 600k => TB 60k/ngày => cả tháng 1.8tr
    // Ngân sách 5tr - định kỳ 2tr = 3tr khả dụng => dự kiến dư +1.2tr
    const res = computeMonthForecast({
      monthlyBudget: 5_000_000,
      recurringMonthlyTotal: 2_000_000,
      dailyExpenseThisMonth: 600_000,
      todayISO: "2026-06-10",
    });

    expect(res.status).toBe("surplus");
    expect(res.daysInMonth).toBe(30);
    expect(res.projectedBalance).toBe(1_200_000);
    expect(res.runOutDay).toBeNull();
    expect(res.message).toContain("dự kiến dư");
  });

  it("cảnh báo ngày cạn ví khi tốc độ chi vượt quá khả dụng", () => {
    // Tháng 6 (30 ngày), khả dụng 3tr, ngày 10 đã chi 1.5tr (TB 150k/ngày)
    // Còn lại 1.5tr => còn 10 ngày => cạn ví ngày 20
    const res = computeMonthForecast({
      monthlyBudget: 5_000_000,
      recurringMonthlyTotal: 2_000_000,
      dailyExpenseThisMonth: 1_500_000,
      todayISO: "2026-06-10",
    });

    expect(res.status).toBe("warning");
    expect(res.runOutDay).toBe(20);
    expect(res.projectedBalance).toBeLessThan(0);
    expect(res.message).toContain("ngày 20");
  });

  it("báo over khi đã chi vượt khả dụng hiện tại", () => {
    const res = computeMonthForecast({
      monthlyBudget: 3_000_000,
      recurringMonthlyTotal: 1_000_000,
      dailyExpenseThisMonth: 2_200_000,
      todayISO: "2026-06-12",
    });

    expect(res.status).toBe("over");
    expect(res.runOutDay).toBe(12);
    expect(res.message).toContain("chạm hạn mức");
  });

  it("xử lý tháng chưa chi đồng nào (dailyExpense = 0)", () => {
    const res = computeMonthForecast({
      monthlyBudget: 4_000_000,
      recurringMonthlyTotal: 1_000_000,
      dailyExpenseThisMonth: 0,
      todayISO: "2026-02-01",
    });

    expect(res.status).toBe("surplus");
    expect(res.daysInMonth).toBe(28);
    expect(res.projectedBalance).toBe(3_000_000);
  });
});

describe("getMascotPetQuote", () => {
  it("trả về lời thoại dễ thương theo khung giờ và lượt chạm", () => {
    const morning = getMascotPetQuote({
      hourVn: 8,
      status: "surplus",
      affection: 15,
      tapCount: 0,
    });
    const evening = getMascotPetQuote({
      hourVn: 21,
      status: "warning",
      affection: 20,
      tapCount: 2,
    });

    expect(morning.length).toBeGreaterThan(5);
    expect(evening.length).toBeGreaterThan(5);
    expect(morning).not.toBe(evening);
  });
});
