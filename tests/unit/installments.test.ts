import { describe, expect, it } from "vitest";
import {
  computeNextDueDate,
  getInstallmentOverview,
  planInstallmentPayment,
  sumInstallmentsDueInMonth,
} from "@/src/lib/installments";
import { calculateDailyAllowance } from "@/src/lib/wallets";

const baseInstallment = {
  amount: 2_350_000,
  total_periods: 24,
  paid_periods: 9,
  due_day: 31,
  next_due_date: "2027-01-31",
  status: "active",
  include_in_daily_limit: true,
};

describe("installment calendar and ledger helpers", () => {
  it("clamps due day 31 correctly across February and 30-day months", () => {
    expect(computeNextDueDate(31, "2027-01-31", 1)).toBe("2027-02-28");
    expect(computeNextDueDate(31, "2028-01-31", 1)).toBe("2028-02-29");
    expect(computeNextDueDate(31, "2027-03-31", 1)).toBe("2027-04-30");
  });

  it("calculates remaining balance, progress, end date, and due state", () => {
    const overview = getInstallmentOverview(baseInstallment, "2027-01-28");
    expect(overview).toEqual({
      remainingPeriods: 15,
      remainingAmount: 35_250_000,
      progressPercent: 38,
      estimatedEndDate: "2028-03-31",
      daysUntilDue: 3,
      status: "due_soon",
    });
  });

  it("plans a single payment, grouped periods, and early settlement", () => {
    expect(planInstallmentPayment(baseInstallment, "single").paidPeriods).toBe(10);
    expect(planInstallmentPayment(baseInstallment, "multi", 3).remainingPeriods).toBe(12);
    expect(
      planInstallmentPayment(baseInstallment, "settle_all", 1, 34_000_000)
    ).toMatchObject({
      periodsCount: 15,
      actualAmount: 34_000_000,
      paidPeriods: 24,
      remainingPeriods: 0,
      nextDueDate: null,
      status: "completed",
    });
  });

  it("counts one current-month obligation only for active included plans", () => {
    const installments = [
      baseInstallment,
      { ...baseInstallment, status: "completed" },
      { ...baseInstallment, include_in_daily_limit: false },
      { ...baseInstallment, next_due_date: "2027-02-28" },
    ];
    expect(sumInstallmentsDueInMonth(installments, "2027-01")).toBe(2_350_000);
  });

  it("deducts this month's installment from the daily spending allowance", () => {
    const monthlyInstallment = sumInstallmentsDueInMonth(
      [{ ...baseInstallment, amount: 31_000 }],
      "2027-01"
    );
    const allowance = calculateDailyAllowance({
      monthlyBudget: 310_000,
      recurringMonthlyTotal: monthlyInstallment,
      dailyExpenseThisMonth: 0,
      todayISO: "2027-01-01",
    });
    expect(allowance.dailyAmount).toBe(9_000);
  });
});
