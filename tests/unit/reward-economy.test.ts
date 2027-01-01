import { describe, expect, it } from "vitest";
import {
  isRealPrizeType,
  pickWeightedWheelPrize,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import {
  applyRewardBudgetCircuitBreaker,
  computeMonthlyBudgetUsage,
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
];

describe("applyRewardBudgetCircuitBreaker (Cầu dao khóa trần Quỹ thưởng)", () => {
  it("cắt sạch 100% quà tiền thật khi bật Cầu dao khẩn cấp (kể cả khi còn ngân sách)", () => {
    const res = applyRewardBudgetCircuitBreaker(SAMPLE_WHEEL, {
      monthlyBudgetVnd: 5_000_000,
      spentVnd: 0,
      pendingVnd: 0,
      emergencyPauseCashPrizes: true,
    });

    expect(res.blockedCashCount).toBe(2);
    expect(res.allowedPrizes).toHaveLength(3);
    expect(res.allowedPrizes.every((p) => !isRealPrizeType(p.reward_type))).toBe(
      true
    );
  });

  it("chỉ chặn ô quà vượt phần ngân sách còn lại (tính cả Đã chi + Đang chờ duyệt)", () => {
    // Trần 100k, đã chi 70k, đang chờ duyệt 15k => còn đúng 15k
    // Cà phê 20k bị chặn (70+15+20 = 105k > 100k), thẻ cào 10k vẫn hợp lệ (70+15+10 = 95k <= 100k)
    const res = applyRewardBudgetCircuitBreaker(SAMPLE_WHEEL, {
      monthlyBudgetVnd: 100_000,
      spentVnd: 70_000,
      pendingVnd: 15_000,
      emergencyPauseCashPrizes: false,
    });

    expect(res.remainingBudgetVnd).toBe(15_000);
    expect(res.blockedCashCount).toBe(1);
    expect(res.allowedPrizes.some((p) => p.code === "coffee_20k")).toBe(false);
    expect(res.allowedPrizes.some((p) => p.code === "card_10k")).toBe(true);
  });

  it("chuyển 100% xác suất sang quà 0đ khi quỹ gần cạn — quay 100 lần không bao giờ trúng quà tiền", () => {
    // Trần 100k, đã chi 80k, đang chờ 15k => còn 5k < mọi ô quà thật (10k, 20k)
    const res = applyRewardBudgetCircuitBreaker(SAMPLE_WHEEL, {
      monthlyBudgetVnd: 100_000,
      spentVnd: 80_000,
      pendingVnd: 15_000,
      emergencyPauseCashPrizes: false,
    });

    expect(res.blockedCashCount).toBe(2);
    expect(res.remainingBudgetVnd).toBe(5_000);

    for (let i = 0; i < 100; i += 1) {
      const r = i / 100;
      const picked = pickWeightedWheelPrize(res.allowedPrizes, 30, () => r);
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
