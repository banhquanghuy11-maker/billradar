import { describe, expect, it } from "vitest";
import {
  buildEightSliceWheelPrizes,
  CANONICAL_WHEEL_PRIZE_CODES,
  computeWheelStopRotation,
  FALLBACK_WHEEL_PRIZES,
  formatRealStockSummary,
  getEligibleWheelPrizes,
  getMissWheelMessage,
  getWheelDisplayPrizes,
  isMissPrizeType,
  normalizeWheelPrizeRow,
  normalizeWheelRewardType,
  pickWeightedWheelPrize,
  shouldResetPrizeMonthStock,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import { checkWeeklyShareRewardEligibility } from "@/src/lib/referral";

const SAMPLE_PRIZES: WheelPrizeDTO[] = [
  {
    id: "p1",
    code: "cash_20k",
    name: "Lì xì 20.000đ",
    short_label: "Lì xì 20K",
    emoji: "🧧",
    color: "#D97706",
    reward_type: "cash_bank",
    reward_value: 20_000,
    weight: 10,
    monthly_limit: 2,
    remaining_stock: 2,
    stock_month: "2026-05",
    min_active_days: 7,
    sort_order: 8,
    is_active: true,
  },
  {
    id: "p2",
    code: "pro_30d",
    name: "TingVí Pro 1 tháng",
    short_label: "Pro 1 tháng",
    emoji: "🌟",
    color: "#4C1D95",
    reward_type: "pro_days",
    reward_value: 30,
    weight: 20,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 3,
    sort_order: 7,
    is_active: true,
  },
  {
    id: "p3",
    code: "pro_7d",
    name: "TingVí Pro 7 ngày",
    short_label: "Pro 7 ngày",
    emoji: "👑",
    color: "#6D28D9",
    reward_type: "pro_days",
    reward_value: 7,
    weight: 30,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 4,
    is_active: true,
  },
  {
    id: "p4",
    code: "points_30",
    name: "+30 Điểm Ting",
    short_label: "+30 điểm",
    emoji: "💎",
    color: "#0D9488",
    reward_type: "points",
    reward_value: 30,
    weight: 40,
    monthly_limit: null,
    remaining_stock: null,
    stock_month: null,
    min_active_days: 0,
    sort_order: 6,
    is_active: true,
  },
];

describe("lucky-wheel server draw algorithm", () => {
  it("keeps 8 canonical fintech slices with 2 miss slices symmetrically placed", () => {
    expect(FALLBACK_WHEEL_PRIZES).toHaveLength(8);
    expect(FALLBACK_WHEEL_PRIZES.map((p) => p.code)).toEqual([
      ...CANONICAL_WHEEL_PRIZE_CODES,
    ]);
    expect(
      FALLBACK_WHEEL_PRIZES.map((p) => [p.code, p.reward_type, p.reward_value])
    ).toEqual([
      ["miss_1", "miss", 0],
      ["points_15", "points", 15],
      ["shield_1x", "shield", 1],
      ["pro_7d", "pro_days", 7],
      ["miss_2", "miss", 0],
      ["points_30", "points", 30],
      ["pro_30d", "pro_days", 30],
      ["cash_20k", "cash_bank", 20_000],
    ]);
    expect(
      FALLBACK_WHEEL_PRIZES.filter((p) => isMissPrizeType(p.reward_type))
    ).toHaveLength(2);
    expect(getWheelDisplayPrizes([])).toEqual(FALLBACK_WHEEL_PRIZES);

    const displayPrizes = buildEightSliceWheelPrizes(SAMPLE_PRIZES);
    expect(displayPrizes).toHaveLength(8);
    expect(displayPrizes.map((p) => p.code)).toEqual([
      ...CANONICAL_WHEEL_PRIZE_CODES,
    ]);
    expect(displayPrizes[0]?.reward_type).toBe("miss");
    expect(displayPrizes[4]?.reward_type).toBe("miss");
    expect(displayPrizes[7]?.id).toBe("p1");
    expect(displayPrizes[7]?.remaining_stock).toBe(2);
    expect(normalizeWheelRewardType("miss")).toBe("miss");
    expect(getMissWheelMessage("miss_1")).toContain("may mắn lần sau");
  });

  it("chuẩn hóa an toàn các dòng wheel_prizes kể cả khi dùng tên cột Singapore (label, prize_type, value_amount, color_hex)", () => {
    const parsed = normalizeWheelPrizeRow(
      {
        code: "cash_20k",
        label: "Lì xì 20.000đ",
        short_label: "Lì xì 20K",
        prize_type: "cash_bank",
        value_amount: 20_000,
        color_hex: "#D97706",
        weight: 2,
        monthly_limit: 2,
        remaining_stock: 2,
      },
      8
    );

    expect(parsed.id).toBe("cash_20k");
    expect(parsed.code).toBe("cash_20k");
    expect(parsed.name).toBe("Lì xì 20.000đ");
    expect(parsed.color).toBe("#D97706");
    expect(parsed.reward_type).toBe("cash_bank");
    expect(parsed.reward_value).toBe(20_000);
    expect(parsed.sort_order).toBe(8);
    expect(parsed.is_active).toBe(true);
  });

  it("chặn ô quà thật khi số ngày hoạt động < min_active_days", () => {
    const day0 = getEligibleWheelPrizes(SAMPLE_PRIZES, 0);
    expect(day0.map((p) => p.code)).toEqual(["pro_7d", "points_30"]);

    const day3 = getEligibleWheelPrizes(SAMPLE_PRIZES, 3);
    expect(day3.map((p) => p.code)).toEqual(["pro_30d", "pro_7d", "points_30"]);

    const day7 = getEligibleWheelPrizes(SAMPLE_PRIZES, 7);
    expect(day7.map((p) => p.code)).toEqual([
      "cash_20k",
      "pro_30d",
      "pro_7d",
      "points_30",
    ]);
  });

  it("bỏ qua hoàn toàn ô hết kho (remaining_stock === 0) và ô bị tắt (is_active === false)", () => {
    const outOfStock = SAMPLE_PRIZES.map((p) =>
      p.code === "cash_20k"
        ? { ...p, remaining_stock: 0 }
        : p.code === "pro_7d"
          ? { ...p, is_active: false }
          : p
    );

    const eligible = getEligibleWheelPrizes(outOfStock, 10);
    expect(eligible.map((p) => p.code)).toEqual(["pro_30d", "points_30"]);

    // Ngay cả khi random = 0 cũng không bao giờ rơi vào ô hết kho cash_20k
    const picked = pickWeightedWheelPrize(outOfStock, 10, () => 0);
    expect(picked?.code).toBe("pro_30d");
  });

  it("tôn trọng chính xác phân bố trọng số weight", () => {
    // Tổng trọng số ở activeDays=7 là 10 + 20 + 30 + 40 = 100
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 7, () => 0.05)?.code).toBe(
      "cash_20k"
    );
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 7, () => 0.15)?.code).toBe(
      "pro_30d"
    );
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 7, () => 0.45)?.code).toBe(
      "pro_7d"
    );
    expect(pickWeightedWheelPrize(SAMPLE_PRIZES, 7, () => 0.85)?.code).toBe(
      "points_30"
    );
  });

  it("phát hiện đúng thời điểm cần reset kho tháng mới và bỏ qua quà không giới hạn", () => {
    expect(
      shouldResetPrizeMonthStock(
        { monthly_limit: 2, stock_month: "2026-04" },
        "2026-05"
      )
    ).toBe(true);
    expect(
      shouldResetPrizeMonthStock(
        { monthly_limit: 2, stock_month: "2026-05" },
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
    // 8 múi -> mỗi múi 45°. Múi 2 ở +90° -> cần tổng góc mod 360 === 270°
    const deg1 = computeWheelStopRotation(0, 2, 8, 5);
    expect(deg1).toBe(5 * 360 + 270);
    expect(deg1 % 360).toBe(270);

    // Lượt quay thứ 2 tiếp nối góc cũ phải quay thêm >= 5 vòng và dừng đúng múi 0 (mod 360 === 0)
    const deg2 = computeWheelStopRotation(deg1, 0, 8, 5);
    expect(deg2 - deg1).toBeGreaterThanOrEqual(5 * 360);
    expect(deg2 % 360).toBe(0);
  });

  it("định dạng dòng tóm tắt số suất Lì xì 20K còn lại trong tháng", () => {
    expect(formatRealStockSummary(SAMPLE_PRIZES)).toBe(
      "Còn 2 suất Lì xì 20K tháng này"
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
