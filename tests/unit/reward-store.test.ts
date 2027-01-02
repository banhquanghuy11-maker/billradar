import { describe, expect, it } from "vitest";
import {
  buildOrderedWheelSlices,
  CANONICAL_WHEEL_SLICES,
  computeWheelTargetRotation,
  evaluateCashBudgetAllowance,
  mapRewardApiErrorMessage,
  REDEEM_CATALOG,
} from "@/src/lib/reward-store";

describe("reward-store (Cửa hàng Điểm Ting rebuilt)", () => {
  it("định nghĩa chuẩn 8 ô vòng quay (tổng weight = 100) và 4 món đổi quà chuẩn", () => {
    expect(CANONICAL_WHEEL_SLICES).toHaveLength(8);
    expect(
      CANONICAL_WHEEL_SLICES.reduce((sum, s) => sum + s.weight, 0)
    ).toBe(100);
    expect(
      CANONICAL_WHEEL_SLICES.map((s) => [
        s.code,
        s.prize_type,
        s.value_amount,
        s.weight,
        s.color_hex,
      ])
    ).toEqual([
      ["miss_1", "miss", 0, 20, "#F1F5F9"],
      ["points_15", "points", 15, 25, "#10B981"],
      ["shield_1x", "shield", 1, 12, "#0D9488"],
      ["pro_7d", "pro_days", 7, 10, "#3730A3"],
      ["miss_2", "miss", 0, 15, "#E2E8F0"],
      ["points_30", "points", 30, 12, "#047857"],
      ["pro_30d", "pro_days", 30, 4, "#1E293B"],
      ["cash_20k", "cash_bank", 20000, 2, "#D97706"],
    ]);

    expect(REDEEM_CATALOG.map((item) => [item.code, item.points])).toEqual([
      ["streak_freeze_1x", 80],
      ["pro_7d", 300],
      ["pro_30d", 1000],
      ["cash_20k", 1200],
    ]);
  });

  it("tính đúng góc xoay cộng dồn đưa chính tâm bất kỳ ô nào về đỉnh 12 giờ", () => {
    let angle = 0;
    for (let idx = 0; idx < 8; idx += 1) {
      const next = computeWheelTargetRotation(angle, idx, 8, 5);
      expect(next - angle).toBeGreaterThanOrEqual(5 * 360);
      // Tâm ô idx ở idx * 45°; sau khi xoay thuận chiều kim đồng hồ thêm `next` độ phải về 0° (12 giờ)
      expect((idx * 45 + next) % 360).toBe(0);
      angle = next;
    }
  });

  it("chuẩn hóa dòng wheel_prizes trực tiếp từ tên cột Singapore", () => {
    const slices = buildOrderedWheelSlices([
      {
        code: "cash_20k",
        label: "Lì xì 20.000đ",
        short_label: "Lì xì 20K",
        prize_type: "cash_bank",
        value_amount: 20000,
        weight: 3,
        monthly_limit: 2,
        remaining_stock: 1,
        stock_month: "2027-01",
        requires_payout: true,
        min_active_days: 7,
        color_hex: "#D97706",
        is_active: true,
        sort_order: 8,
      },
    ]);
    expect(slices).toHaveLength(8);
    expect(slices[7]?.code).toBe("cash_20k");
    expect(slices[7]?.weight).toBe(3);
    expect(slices[7]?.remaining_stock).toBe(1);
  });

  it("khóa lỗ tuyệt đối ở server khi doanh thu Pro = 0, chạm trần 50k hoặc chưa đủ ngày hoạt động", () => {
    // Doanh thu Pro = 0 -> allowCash = false (0đ rủi ro)
    const zeroRev = evaluateCashBudgetAllowance({
      monthlyBudgetVnd: 50_000,
      revenueSharePercent: 50,
      seedBudgetVnd: 0,
      weeklyCapVnd: 20_000,
      emergencyPauseCashPrizes: false,
      proRevenueMonthVnd: 0,
      monthlyCommittedVnd: 0,
      weeklyCommittedVnd: 0,
      activeDays30d: 14,
      cashWinsThisMonth: 0,
    });
    expect(zeroRev.allowCash).toBe(false);
    expect(zeroRev.lockedByBudget).toBe(true);

    // Doanh thu Pro = 40.000đ (50% = 20.000đ) + user đạt 7 ngày -> allowCash = true
    const opened = evaluateCashBudgetAllowance({
      monthlyBudgetVnd: 50_000,
      revenueSharePercent: 50,
      seedBudgetVnd: 0,
      weeklyCapVnd: 20_000,
      emergencyPauseCashPrizes: false,
      proRevenueMonthVnd: 40_000,
      monthlyCommittedVnd: 0,
      weeklyCommittedVnd: 0,
      activeDays30d: 7,
      cashWinsThisMonth: 0,
    });
    expect(opened.allowCash).toBe(true);
    expect(opened.effectiveMonthlyBudgetVnd).toBe(20_000);

    // User mới (< 7 ngày hoạt động) -> allowCash = false dù quỹ đã mở
    const tooNew = evaluateCashBudgetAllowance({
      monthlyBudgetVnd: 50_000,
      revenueSharePercent: 50,
      seedBudgetVnd: 0,
      weeklyCapVnd: 20_000,
      emergencyPauseCashPrizes: false,
      proRevenueMonthVnd: 200_000,
      monthlyCommittedVnd: 0,
      weeklyCommittedVnd: 0,
      activeDays30d: 3,
      cashWinsThisMonth: 0,
    });
    expect(tooNew.allowCash).toBe(false);
    expect(tooNew.effectiveMonthlyBudgetVnd).toBe(50_000); // bị khóa cứng trần 50k
  });

  it("chuyển mã lỗi API sang tiếng Việt rõ ràng và không lộ SQL", () => {
    expect(
      mapRewardApiErrorMessage("INSUFFICIENT_POINTS", { spinCost: 20 })
    ).toBe("Bạn cần 20 Điểm Ting để quay.");
    expect(mapRewardApiErrorMessage("DAILY_LIMIT_REACHED")).toBe(
      "Bạn đã hết lượt quay hôm nay."
    );
    expect(mapRewardApiErrorMessage("CASH_BUDGET_LOCKED")).toBe(
      "Lì xì 20.000đ tạm mở theo quỹ tháng."
    );
    expect(mapRewardApiErrorMessage("RPC_ERROR")).toBe(
      "Lỗi hệ thống (Mã: RPC_ERROR)"
    );
  });
});
