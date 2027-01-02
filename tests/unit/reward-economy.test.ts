import { describe, expect, it } from "vitest";
import {
  isRealPrizeType,
  pickWeightedWheelPrize,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import {
  applyRewardBudgetCircuitBreaker,
  computeEffectiveMonthlyBudgetVnd,
  computeMonthlyBudgetUsage,
  sumUnclaimedPayoutPrizes,
} from "@/src/lib/reward-economy";

function makePrize(overrides: Partial<WheelPrizeDTO>): WheelPrizeDTO {
  return {
    id: overrides.id ?? "p-1",
    code: overrides.code ?? "code",
    name: overrides.name ?? "Quà",
    short_label: overrides.short_label ?? "Quà",
    emoji: overrides.emoji ?? "🎁",
    color: overrides.color ?? "#F59E0B",
    reward_type: overrides.reward_type ?? "points",
    reward_value: overrides.reward_value ?? 10,
    weight: overrides.weight ?? 20,
    monthly_limit: overrides.monthly_limit ?? null,
    remaining_stock: overrides.remaining_stock ?? null,
    stock_month: overrides.stock_month ?? "2027-01",
    min_active_days: overrides.min_active_days ?? 0,
    sort_order: overrides.sort_order ?? 1,
    is_active: overrides.is_active ?? true,
  };
}

const SAMPLE_WHEEL: WheelPrizeDTO[] = [
  makePrize({
    id: "p-cash",
    code: "coffee_20k",
    name: "Cà phê 20k",
    reward_type: "cash_bank",
    reward_value: 20_000,
    weight: 40, // cố tình đặt trọng số cao để kiểm chứng cầu dao cắt 100%
    monthly_limit: 5,
    remaining_stock: 5,
  }),
  makePrize({
    id: "p-card",
    code: "card_10k",
    name: "Thẻ cào 10k",
    reward_type: "phone_card",
    reward_value: 10_000,
    weight: 40,
    monthly_limit: 10,
    remaining_stock: 10,
  }),
  makePrize({
    id: "p-pro",
    code: "pro_3d",
    name: "Pro 3 ngày",
    reward_type: "pro_days",
    reward_value: 3,
    weight: 10,
  }),
  makePrize({
    id: "p-shield",
    code: "shield_1",
    name: "Khiên giữ chuỗi",
    reward_type: "shield",
    reward_value: 1,
    weight: 5,
  }),
  makePrize({
    id: "p-pts",
    code: "pts_20",
    name: "Hoàn 20 điểm",
    reward_type: "points",
    reward_value: 20,
    weight: 5,
  }),
  makePrize({
    id: "p-miss-1",
    code: "miss_1",
    name: "Chúc may mắn lần sau",
    reward_type: "miss",
    reward_value: 0,
    weight: 25,
  }),
];

const BASE_BUDGET = {
  monthlyBudgetVnd: 50_000,
  revenueSharePercent: 50,
  seedBudgetVnd: 0,
  proRevenueMonthVnd: 0,
  spentVnd: 0,
  pendingVnd: 0,
  weeklyCapVnd: 20_000,
  weeklySpentVnd: 0,
  weeklyPendingVnd: 0,
  emergencyPauseCashPrizes: false,
};

function applyBudget(
  overrides: Partial<typeof BASE_BUDGET> = {}
) {
  const params = { ...BASE_BUDGET, ...overrides };
  const effectiveMonthlyBudgetVnd = computeEffectiveMonthlyBudgetVnd({
    monthlyBudgetVnd: params.monthlyBudgetVnd,
    proRevenueMonthVnd: params.proRevenueMonthVnd,
    revenueSharePercent: params.revenueSharePercent,
    seedBudgetVnd: params.seedBudgetVnd,
  });
  return {
    effectiveMonthlyBudgetVnd,
    ...applyRewardBudgetCircuitBreaker(SAMPLE_WHEEL, {
      effectiveMonthlyBudgetVnd,
      spentVnd: params.spentVnd,
      pendingVnd: params.pendingVnd,
      weeklyCapVnd: params.weeklyCapVnd,
      weeklySpentVnd: params.weeklySpentVnd,
      weeklyPendingVnd: params.weeklyPendingVnd,
      emergencyPauseCashPrizes: params.emergencyPauseCashPrizes,
    }),
  };
}

describe("applyRewardBudgetCircuitBreaker (Khóa lỗ quỹ thưởng)", () => {
  it("không mở quà thật khi chưa có doanh thu Pro và không có quỹ mồi", () => {
    const res = applyBudget();

    expect(res.effectiveMonthlyBudgetVnd).toBe(0);
    expect(res.blockedCashCount).toBe(2);
    expect(res.allowedPrizes.every((p) => !isRealPrizeType(p.reward_type))).toBe(
      true
    );
  });

  it("chỉ cho quay Card 10k khi doanh thu 20k trích 50%, khóa Cà phê 20k", () => {
    const res = applyBudget({ proRevenueMonthVnd: 20_000 });

    expect(res.effectiveMonthlyBudgetVnd).toBe(10_000);
    expect(res.allowedPrizes.some((p) => p.code === "card_10k")).toBe(true);
    expect(res.allowedPrizes.some((p) => p.code === "coffee_20k")).toBe(false);
  });

  it("không vượt trần cứng 50k dù doanh thu Pro đạt 200k", () => {
    const res = applyBudget({ proRevenueMonthVnd: 200_000 });

    expect(res.effectiveMonthlyBudgetVnd).toBe(50_000);
  });

  it("khóa toàn bộ quà thật khi đã chạm trần tuần dù quỹ tháng còn", () => {
    const res = applyBudget({
      proRevenueMonthVnd: 200_000,
      weeklySpentVnd: 20_000,
    });

    expect(res.effectiveMonthlyBudgetVnd).toBe(50_000);
    expect(res.allowedPrizes.every((p) => !isRealPrizeType(p.reward_type))).toBe(
      true
    );
    expect(res.weeklyUsedVnd).toBe(20_000);
  });

  it("cắt quà thật khi bật Khóa khẩn cấp và giữ lại ô ảo + ô miss", () => {
    const res = applyBudget({
      proRevenueMonthVnd: 200_000,
      emergencyPauseCashPrizes: true,
    });

    expect(res.blockedCashCount).toBe(2);
    expect(res.allowedPrizes).toHaveLength(4);
    expect(res.allowedPrizes.some((p) => p.reward_type === "miss")).toBe(true);
  });

  it("không vượt phần ngân sách tháng còn lại sau chi và khoản đang chờ", () => {
    const res = applyBudget({
      proRevenueMonthVnd: 100_000,
      spentVnd: 35_000,
      pendingVnd: 5_000,
    });

    expect(res.effectiveMonthlyBudgetVnd).toBe(50_000);
    expect(res.remainingBudgetVnd).toBe(10_000);
    expect(res.blockedCashCount).toBe(1);
    expect(res.allowedPrizes.some((p) => p.code === "coffee_20k")).toBe(false);
    expect(res.allowedPrizes.some((p) => p.code === "card_10k")).toBe(true);
  });

  it("chuyển xác suất sang quà 0đ khi mọi ô thật bị khóa", () => {
    const res = applyBudget({
      proRevenueMonthVnd: 200_000,
      weeklySpentVnd: 20_000,
    });

    for (let i = 0; i < 100; i += 1) {
      const picked = pickWeightedWheelPrize(
        res.allowedPrizes,
        30,
        () => i / 100
      );
      expect(picked).not.toBeNull();
      expect(isRealPrizeType(picked!.reward_type)).toBe(false);
    }
  });
});

describe("computeMonthlyBudgetUsage (Trạng thái ngân sách quỹ thưởng)", () => {
  it("tính đúng phần trăm và màu cảnh báo safe / warning / danger", () => {
    expect(
      computeMonthlyBudgetUsage({
        monthlyBudgetVnd: 200_000,
        spentVnd: 80_000,
        pendingVnd: 20_000,
      })
    ).toEqual({
      committedVnd: 100_000,
      remainingVnd: 100_000,
      usedPercent: 50,
      tone: "safe",
    });

    expect(
      computeMonthlyBudgetUsage({
        monthlyBudgetVnd: 200_000,
        spentVnd: 130_000,
        pendingVnd: 30_000,
      })
    ).toEqual({
      committedVnd: 160_000,
      remainingVnd: 40_000,
      usedPercent: 80,
      tone: "warning",
    });

    expect(
      computeMonthlyBudgetUsage({
        monthlyBudgetVnd: 200_000,
        spentVnd: 190_000,
        pendingVnd: 20_000,
      })
    ).toEqual({
      committedVnd: 210_000,
      remainingVnd: 0,
      usedPercent: 100,
      tone: "danger",
    });
  });

});

describe("sumUnclaimedPayoutPrizes (dự trữ quà thật chưa gửi yêu cầu)", () => {
  it("tính lượt trúng chưa claim vào quỹ tháng/tuần nhưng không đếm lại lượt đã claim", () => {
    expect(
      sumUnclaimedPayoutPrizes(
        [
          {
            id: "unclaimed-this-week",
            reward_value: 10_000,
            spin_date: "2027-04-12",
          },
          {
            id: "claimed-this-week",
            reward_value: 20_000,
            spin_date: "2027-04-13",
          },
          {
            id: "unclaimed-last-week",
            reward_value: 20_000,
            spin_date: "2027-04-04",
          },
        ],
        new Set(["claimed-this-week"]),
        {
          monthKey: "2027-04",
          weekStartKey: "2027-04-12",
          nextWeekStartKey: "2027-04-19",
        }
      )
    ).toEqual({ monthlyVnd: 30_000, weeklyVnd: 10_000 });
  });

  it("tính lượt chưa claim từ tháng trước khi nó nằm trong tuần hiện tại", () => {
    expect(
      sumUnclaimedPayoutPrizes(
        [
          {
            id: "week-carryover",
            reward_value: 20_000,
            spin_date: "2027-03-31",
          },
        ],
        new Set(),
        {
          monthKey: "2027-04",
          weekStartKey: "2027-03-29",
          nextWeekStartKey: "2027-04-05",
        }
      )
    ).toEqual({ monthlyVnd: 0, weeklyVnd: 20_000 });
  });
});
