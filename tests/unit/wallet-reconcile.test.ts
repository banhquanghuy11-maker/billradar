import { describe, expect, it } from "vitest";
import {
  BALANCE_ADJUSTMENT_CATEGORY,
  computeReconcilePlan,
  hasStaleTrackingGap,
  summarizeTransactionsExcludingAdjustments,
} from "@/src/lib/wallets";
import { buildWeeklyWrapped } from "@/src/lib/weekly-wrapped";

describe("wallet-reconcile (Khớp số dư 3 giây & không làm lệch biểu đồ)", () => {
  it("tính đúng delta âm (thiếu tiền -> expense), delta dương (dư tiền -> income) và khớp 0đ", () => {
    const deficit = computeReconcilePlan(1_500_000, 1_320_000);
    expect(deficit).toMatchObject({
      delta: -180_000,
      absDelta: 180_000,
      type: "expense",
      needsAdjustment: true,
      category: BALANCE_ADJUSTMENT_CATEGORY,
    });

    const surplus = computeReconcilePlan(1_000_000, 1_250_000);
    expect(surplus).toMatchObject({
      delta: 250_000,
      absDelta: 250_000,
      type: "income",
      needsAdjustment: true,
      category: BALANCE_ADJUSTMENT_CATEGORY,
    });

    const exact = computeReconcilePlan(500_000, 500_000);
    expect(exact).toMatchObject({
      delta: 0,
      absDelta: 0,
      needsAdjustment: false,
    });
  });

  it("loại trừ hoàn toàn balance_adjustment khỏi tổng chi, tổng thu và biểu đồ danh mục", () => {
    const summary = summarizeTransactionsExcludingAdjustments([
      { type: "expense", amount: 50_000, category: "food" },
      { type: "expense", amount: 30_000, category: "snack" },
      { type: "income", amount: 1_000_000, category: "salary" },
      // Dòng khớp số dư 500k do quên ghi 3 ngày -> KHÔNG ĐƯỢC tính vào biểu đồ
      { type: "expense", amount: 500_000, category: BALANCE_ADJUSTMENT_CATEGORY },
      { type: "income", amount: 200_000, category: BALANCE_ADJUSTMENT_CATEGORY },
    ]);

    expect(summary.totalExpense).toBe(80_000);
    expect(summary.totalIncome).toBe(1_000_000);
    expect(summary.realTxCount).toBe(3);
    expect(summary.categoryTotals.has(BALANCE_ADJUSTMENT_CATEGORY)).toBe(false);
    expect(summary.categoryTotals.get("food")).toEqual({ amount: 50_000, count: 1 });
    expect(summary.categoryTotals.get("snack")).toEqual({ amount: 30_000, count: 1 });
  });

  it("loại trừ balance_adjustment khỏi Bản tin Chủ Nhật (weekly-wrapped)", () => {
    const wrapped = buildWeeklyWrapped({
      todayISO: "2027-01-03",
      transactions: [
        {
          type: "expense",
          amount: 40_000,
          category: "food",
          note: "Cơm tấm",
          occurred_at: "2027-01-03T12:00:00+07:00",
        },
        {
          type: "expense",
          amount: 900_000,
          category: BALANCE_ADJUSTMENT_CATEGORY,
          note: "Khớp số dư thực tế",
          occurred_at: "2027-01-02T10:00:00+07:00",
        },
      ],
    });

    expect(wrapped.totalSpent).toBe(40_000);
    expect(wrapped.txCountThisWeek).toBe(1);
    expect(wrapped.peakDay?.dateKey).toBe("2027-01-03");
    expect(wrapped.peakDay?.amount).toBe(40_000);
  });

  it("phát hiện chính xác khoảng trống quên ghi >= 48 giờ", () => {
    const nowMs = Date.parse("2027-01-05T12:00:00.000Z");

    expect(hasStaleTrackingGap([], nowMs, 48)).toBe(false);

    // Giao dịch mới nhất cách 20 giờ -> chưa nhắc
    expect(
      hasStaleTrackingGap(
        [{ occurred_at: "2027-01-04T16:00:00.000Z" }],
        nowMs,
        48
      )
    ).toBe(false);

    // Giao dịch mới nhất cách 50 giờ -> bật 1 dòng nhắc nhẹ
    expect(
      hasStaleTrackingGap(
        [
          { occurred_at: "2027-01-01T08:00:00.000Z" },
          { occurred_at: "2027-01-03T10:00:00.000Z" },
        ],
        nowMs,
        48
      )
    ).toBe(true);
  });
});
