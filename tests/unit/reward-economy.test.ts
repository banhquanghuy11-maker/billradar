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
    color: overrides.color ?? "#D97706",
    reward_type: overrides.reward_type ?? "points",
    reward_value: overrides.reward_value ?? 15,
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
    code: "cash_20k",
    name: "Lì xì 20.000đ",
    reward_type: "cash_bank",
    reward_value: 20_000,
    weight: 40, // cố tình đặt trọng số cao để kiểm chứng cầu dao cắt 100%
    monthly_limit: 2,
    remaining_stock: 2,
  }),
  makePrize({
    id: "p-pro-7",
    code: "pro_7d",
    name: "TingVí Pro 7 ngày",
    reward_type: "pro_days",
    reward_value: 7,
    weight: 10,
  }),
  makePrize({
    id: "p-pro-30",
    code: "pro_30d",
    name: "TingVí Pro 1 tháng",
    reward_type: "pro_days",
    reward_value: 30,
    weight: 5,
  }),
  makePrize({
    id: "p-shield",
    code: "shield_1x",
    name: "Khiên giữ chuỗi",
    reward_type: "shield",
    reward_value: 1,
    weight: 15,
  }),
  makePrize({
    id: "p-pts",
    code: "points_30",
    name: "+30 Điểm Ting",
    reward_type: "points",
    reward_value: 30,
    weight: 15,
  }),
  makePrize({
    id: "p-miss-1",
    code: "miss_1",
    name: "Chúc may mắn",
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
  it("không mở quà tiền mặt khi chưa có doanh thu Pro và không có quỹ mồi", () => {
    const res = applyBudget();

    expect(res.effectiveMonthlyBudgetVnd).toBe(0);
    expect(res.blockedCashCount).toBe(1);
    expect(res.allowedPrizes.every((p) => !isRealPrizeType(p.reward_type))).toBe(
      true
    );
  });

  it("khóa Lì xì 20.000đ khi quỹ trích từ doanh thu Pro chưa đủ 20k và mở khi đạt 40k doanh thu", () => {
    const locked = applyBudget({ proRevenueMonthVnd: 20_000 });
    expect(locked.effectiveMonthlyBudgetVnd).toBe(10_000);
    expect(locked.allowedPrizes.some((p) => p.code === "cash_20k")).toBe(false);

    const opened = applyBudget({ proRevenueMonthVnd: 40_000 });
    expect(opened.effectiveMonthlyBudgetVnd).toBe(20_000);
    expect(opened.allowedPrizes.some((p) => p.code === "cash_20k")).toBe(true);
  });

  it("không vượt trần cứng 50k dù doanh thu Pro đạt 200k", () => {
    const res = applyBudget({ proRevenueMonthVnd: 200_000 });

    expect(res.effectiveMonthlyBudgetVnd).toBe(50_000);
  });

  it("khóa toàn bộ quà tiền mặt khi đã chạm trần tuần dù quỹ tháng còn", () => {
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

  it("cắt quà tiền mặt khi bật Khóa khẩn cấp và giữ lại ô ảo + ô miss", () => {
    const res = applyBudget({
      proRevenueMonthVnd: 200_000,
      emergencyPauseCashPrizes: true,
    });

    expect(res.blockedCashCount).toBe(1);
    expect(res.allowedPrizes).toHaveLength(5);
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
    expect(res.allowedPrizes.some((p) => p.code === "cash_20k")).toBe(false);
  });

  it("chuyển xác suất sang quà 0đ khi ô tiền mặt bị khóa", () => {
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

describe("sumUnclaimedPayoutPrizes (dự trữ quà tiền mặt chưa gửi yêu cầu)", () => {
  it("tính lượt trúng chưa claim vào quỹ tháng/tuần nhưng không đếm lại lượt đã claim", () => {
    expect(
      sumUnclaimedPayoutPrizes(
        [
          {
            id: "unclaimed-this-week",
            reward_value: 20_000,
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
    ).toEqual({ monthlyVnd: 40_000, weeklyVnd: 20_000 });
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
