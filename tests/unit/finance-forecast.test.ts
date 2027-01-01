import { describe, expect, it } from "vitest";
import {
  calculateWalletDynamicAllowance,
  computeMonthForecast,
  formatCycleRemainingLabel,
  getCycleWindow,
  getMascotPetQuote,
  sumUpcomingCycleBills,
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

describe("getCycleWindow & calculateWalletDynamicAllowance (wallet_dynamic)", () => {
  it("tính chu kỳ tuần (Thứ 2 → Chủ nhật) và chia đều số ngày còn lại", () => {
    // 2027-01-06 là Thứ 4 => còn T4, T5, T6, T7, CN = 5 ngày
    const win = getCycleWindow("weekly", 1, "2027-01-06");
    expect(win.cycleStartISO).toBe("2027-01-04");
    expect(win.cycleEndISO).toBe("2027-01-10");
    expect(win.remainingDays).toBe(5);

    // Ví có 1.200.000đ, hóa đơn sắp tới trong tuần 200.000đ => khả dụng 1.000.000đ / 5 ngày = 200.000đ/ngày
    const res = calculateWalletDynamicAllowance({
      totalWalletBalance: 1_200_000,
      upcomingCycleBills: 200_000,
      cycleType: "weekly",
      todayISO: "2027-01-06",
    });

    expect(res.availableAmount).toBe(1_000_000);
    expect(res.remainingDays).toBe(5);
    expect(res.dailyAmount).toBe(200_000);
    expect(res.mood).toBe("happy");
    expect(res.isTight).toBe(false);
  });

  it("tăng ngay hạn mức Hôm nay được tiêu khi người dùng ghi thêm Thu nhập", () => {
    const before = calculateWalletDynamicAllowance({
      totalWalletBalance: 500_000,
      upcomingCycleBills: 0,
      cycleType: "weekly",
      todayISO: "2027-01-06", // 5 ngày còn lại
    });
    const afterIncome = calculateWalletDynamicAllowance({
      totalWalletBalance: 1_500_000, // +1tr gia đình cho / làm thêm
      upcomingCycleBills: 0,
      cycleType: "weekly",
      todayISO: "2027-01-06",
    });

    expect(before.dailyAmount).toBe(100_000);
    expect(afterIncome.dailyAmount).toBe(300_000);
  });

  it("xử lý chuẩn chu kỳ tháng theo ngày nhận lương (cycleStartDay = 25 & ngày 31 rơi tháng 2)", () => {
    // Payday ngày 25, hôm nay 10/02 => chu kỳ 25/01 → 24/02 (còn 15 ngày: 10..24)
    const payWin = getCycleWindow("monthly", 25, "2027-02-10");
    expect(payWin.cycleStartISO).toBe("2027-01-25");
    expect(payWin.cycleEndISO).toBe("2027-02-24");
    expect(payWin.remainingDays).toBe(15);

    // Anchor ngày 31, năm 2027 (không nhuận), hôm nay 28/02 => kẹp sang 28/02 → 30/03
    const endMonthWin = getCycleWindow("monthly", 31, "2027-02-28");
    expect(endMonthWin.cycleStartISO).toBe("2027-02-28");
    expect(endMonthWin.cycleEndISO).toBe("2027-03-30");
    expect(endMonthWin.remainingDays).toBe(31);
  });

  it("kẹp Hôm nay được tiêu về 0 và chuyển mood alarm khi hóa đơn vượt tiền trong ví", () => {
    const res = calculateWalletDynamicAllowance({
      totalWalletBalance: 1_000_000,
      upcomingCycleBills: 2_500_000,
      cycleType: "monthly",
      cycleStartDay: 1,
      todayISO: "2027-01-20",
    });

    expect(res.availableAmount).toBe(-1_500_000);
    expect(res.dailyAmount).toBe(0);
    expect(res.rawDailyAmount).toBe(0);
    expect(res.isTight).toBe(true);
    expect(res.mood).toBe("alarm");
  });

  it("sumUpcomingCycleBills cộng đúng phần chia của hóa đơn active trong chu kỳ", () => {
    const total = sumUpcomingCycleBills(
      [
        {
          status: "active",
          next_due_date: "2027-01-08",
          amount: 3_000_000,
          split_count: 2,
        }, // 1.5tr (trong tuần)
        {
          status: "active",
          next_due_date: "2027-01-02",
          amount: 200_000,
          split_count: 1,
        }, // 200k (quá hạn -> vẫn tính)
        {
          status: "paused",
          next_due_date: "2027-01-07",
          amount: 500_000,
          split_count: 1,
        }, // paused -> bỏ qua
        {
          status: "active",
          next_due_date: "2027-01-25",
          amount: 900_000,
          split_count: 1,
        }, // ngoài tuần -> bỏ qua
      ],
      "2027-01-10"
    );

    expect(total).toBe(1_700_000);
  });

  it("formatCycleRemainingLabel hiển thị rõ ngữ cảnh chu kỳ và ngày cuối chu kỳ", () => {
    expect(
      formatCycleRemainingLabel({
        remainingDays: 12,
        cycleEndISO: "2027-01-31",
      })
    ).toBe("Còn 12 ngày · đến hết 31/01");

    expect(
      formatCycleRemainingLabel({
        remainingDays: 1,
        cycleEndISO: "2027-02-24",
      })
    ).toBe("Ngày cuối chu kỳ (24/02)");

    expect(
      formatCycleRemainingLabel({
        remainingDays: 0,
        cycleEndISO: "2027-01-10",
      })
    ).toBe("Ngày cuối chu kỳ (10/01)");
  });
});
