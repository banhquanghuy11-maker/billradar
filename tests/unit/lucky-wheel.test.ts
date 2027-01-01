import { describe, expect, it } from "vitest";
import {
  buildEightSliceWheelPrizes,
  computeWheelStopRotation,
  FALLBACK_WHEEL_PRIZES,
  formatRealStockSummary,
  getEligibleWheelPrizes,
  getMissWheelMessage,
  getWheelDisplayPrizes,
  isMissPrizeType,
  normalizeWheelRewardType,
  pickWeightedWheelPrize,
  shouldResetPrizeMonthStock,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import { checkWeeklyShareRewardEligibility } from "@/src/lib/referral";

const SAMPLE_PRIZES: WheelPrizeDTO[] = [
  {
    id: "p1",
    code: "coffee_20k",
    name: "Mời Cà phê 20k",
    short_label: "Cà phê 20k",
    emoji: "☕",
    color: "#F59E0B",
    reward_type: "cash_bank",
    reward_value: 20000,
    weight: 10,
    monthly_limit: 5,
    remaining_stock: 2,
    stock_month: "2026-05",
    min_active_days: 5,
    sort_order: 1,
    is_active: true,
  },
  {
    id: "p2",
    code: "card_10k",
    name: "Thẻ cào / Data 10k",
    short_label: "Thẻ 10k",
    emoji: "📱",
    color: "#EC4899",
    reward_type: "phone_card",
    reward_value: 10000,
    weight: 20,
    monthly_limit: 10,
    remaining_stock: 5,
    stock_month: "2026-05",
    min_active_days: 3,
    sort_order: 2,
    is_active: true,
  },
  {
    id: "p3",
    code: "pro_3d",
    name: "TingVí Pro 3 ngày",
    short_label: "Pro 3 ngày",
    emoji: "✨",
    color: "#0EA5E9",
    reward_type: "pro_days",
    reward_value: 3,
    weight: 30,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 3,
    is_active: true,
  },
  {
    id: "p4",
    code: "points_30",
    name: "Hoàn +30 Điểm Ting",
    short_label: "+30 Điểm",
    emoji: "🪙",
    color: "#F97316",
    reward_type: "points",
    reward_value: 30,
    weight: 40,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 4,
    is_active: true,
  },
];

describe("lucky-wheel server draw algorithm", () => {
  it("keeps 8 display slices with 2 miss slices symmetrically placed", () => {
    expect(FALLBACK_WHEEL_PRIZES).toHaveLength(8);
    expect(
      FALLBACK_WHEEL_PRIZES.filter((p) => isMissPrizeType(p.reward_type))
    ).toHaveLength(2);
    expect(getWheelDisplayPrizes([])).toEqual(FALLBACK_WHEEL_PRIZES);

    const displayPrizes = buildEightSliceWheelPrizes(SAMPLE_PRIZES);
    expect(displayPrizes).toHaveLength(8);
    expect(displayPrizes[2]?.reward_type).toBe("miss");
    expect(displayPrizes[6]?.reward_type).toBe("miss");
    expect(normalizeWheelRewardType("miss")).toBe("miss");
    expect(getMissWheelMessage("miss_1")).toContain("may mắn lần sau");
  });

  it("chặn ô quà thật khi số ngày hoạt động < min_active_days", () => {
    const day0 = getEligibleWheelPrizes(SAMPLE_PRIZES, 0);
    expect(day0.map((p) => p.code)).toEqual(["pro_3d", "points_30"]);

    const day3 = getEligibleWheelPrizes(SAMPLE_PRIZES, 3);
    expect(day3.map((p) => p.code)).toEqual(["card_10k", "pro_3d", "points_30"]);

    const day5 = getEligibleWheelPrizes(SAMPLE_PRIZES, 5);
    expect(day5.map((p) => p.code)).toEqual([
      "coffee_20k",
      "card_10k",
      "pro_3d",
      "points_30",
    ]);
  });

  it("bỏ qua hoàn toàn ô hết kho (remaining_stock === 0) và ô bị tắt (is_active === false)", () => {
    const outOfStock = SAMPLE_PRIZES.map((p) =>
      p.code === "coffee_20k"
        ? { ...p, remaining_stock: 0 }
        : p.code === "pro_3d"
          ? { ...p, is_active: false }
          : p
    );

    const eligible = getEligibleWheelPrizes(outOfStock, 10);
    expect(eligible.map((p) => p.code)).toEqual(["card_10k", "points_30"]);

    // Ngay cả khi random = 0 cũng không bao giờ rơi vào ô hết kho coffee_20k
    const picked = pickWeightedWheelPrize(outOfStock, 10, () => 0);
    expect(picked?.code).toBe("card_10k");
  });

  it("tôn trọng chính xác phân bố trọng số weight", () => {
    // Tổng trọng số ở activeDays=5 là 10 + 20 + 30 + 40 = 100
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 5, () => 0.05)?.code).toBe(
      "coffee_20k"
    );
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 5, () => 0.15)?.code).toBe(
      "card_10k"
    );
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 5, () => 0.45)?.code).toBe(
      "pro_3d"
    );
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 5, () => 0.85)?.code).toBe(
      "points_30"
    );
  });

  it("phát hiện đúng thời điểm cần reset kho tháng mới và bỏ qua quà không giới hạn", () => {
    expect(
      shouldResetPrizeMonthStock(
        { monthly_limit: 5, stock_month: "2026-04" },
        "2026-05"
      )
    ).toBe(true);
    expect(
      shouldResetPrizeMonthStock(
        { monthly_limit: 5, stock_month: "2026-05" },
        "2026-05"
      )
    ).toBe(false);
    expect(
      shouldResetPrizeMonthStock(
        { monthly_limit: null, stock_month: null },
        "2026-05"
      )
    ).toBe(false);
  });

  it("tính góc dừng vòng quay đưa đúng tâm múi trúng về đỉnh 12 giờ", () => {
    // 6 múi -> mỗi múi 60°. Múi 2 ở +120° -> cần tổng góc mod 360 === 240°
    const deg1 = computeWheelStopRotation(0, 2, 6, 5);
    expect(deg1).toBe(5 * 360 + 240);
    expect(deg1 % 360).toBe(240);

    // Lượt quay thứ 2 tiếp nối góc cũ phải quay thêm >= 5 vòng và dừng đúng múi 0 (mod 360 === 0)
    const deg2 = computeWheelStopRotation(deg1, 0, 6, 5);
    expect(deg2 - deg1).toBeGreaterThanOrEqual(5 * 360);
    expect(deg2 % 360).toBe(0);
  });

  it("định dạng dòng tóm tắt số suất quà thật còn lại trong tháng", () => {
    expect(formatRealStockSummary(SAMPLE_PRIZES)).toBe(
      "Còn 2 ly Cà phê · 5 thẻ 10k tháng này"
    );
  });

  it("kiểm tra điều kiện nhận thưởng chia sẻ app mỗi 7 ngày", () => {
    expect(checkWeeklyShareRewardEligibility(null, "2026-05-10")).toEqual({
      eligible: true,
      daysRemaining: 0,
    });
    expect(
      checkWeeklyShareRewardEligibility("2026-05-07", "2026-05-10")
    ).toEqual({
      eligible: false,
      daysRemaining: 4,
    });
    expect(
      checkWeeklyShareRewardEligibility("2026-05-03", "2026-05-10")
    ).toEqual({
      eligible: true,
      daysRemaining: 0,
    });
  });
});
