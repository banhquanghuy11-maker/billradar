import { describe, expect, it } from "vitest";
import {
  calculateStackedProExpiry,
  getLowestProPriceShortLabel,
  getProRemainingDays,
  isLifetimeProExpiry,
  normalizeProPlanType,
  PRO_VIP_PLANS,
  resolveOrderPlan,
} from "@/src/lib/pro-plans";
import {
  calculateVoucherDiscount,
  normalizeVoucherCode,
  validateVoucherRecord,
  VIETQR_MIN_AMOUNT_NOTE,
  VIETQR_MIN_TRANSFER_AMOUNT,
  type ProVoucherRecord,
} from "@/src/lib/pro-voucher";

describe("src/lib/pro-plans.ts — Bảng giá Ưu đãi Ra Mắt (2k / 10k / 20k) & cộng dồn ngày", () => {
  it("định nghĩa đúng 3 gói Ra Mắt kèm giá gốc gạch ngang và nhãn tiết kiệm", () => {
    expect(PRO_VIP_PLANS.monthly.amount).toBe(2_000);
    expect(PRO_VIP_PLANS.monthly.originalAmount).toBe(19_000);
    expect(PRO_VIP_PLANS.monthly.durationDays).toBe(30);
    expect(PRO_VIP_PLANS.monthly.badge).toContain("-89%");

    expect(PRO_VIP_PLANS.yearly.amount).toBe(10_000);
    expect(PRO_VIP_PLANS.yearly.originalAmount).toBe(119_000);
    expect(PRO_VIP_PLANS.yearly.durationDays).toBe(365);
    expect(PRO_VIP_PLANS.yearly.isDefault).toBe(true);
    expect(PRO_VIP_PLANS.yearly.badge).toContain("-92%");

    expect(PRO_VIP_PLANS.lifetime.amount).toBe(20_000);
    expect(PRO_VIP_PLANS.lifetime.originalAmount).toBe(249_000);
    expect(PRO_VIP_PLANS.lifetime.durationDays).toBe(36_500);
    expect(PRO_VIP_PLANS.lifetime.isLifetime).toBe(true);
    expect(PRO_VIP_PLANS.lifetime.badge).toContain("-92%");

    expect(getLowestProPriceShortLabel()).toBe("2k");
  });

  it("chuẩn hóa tương thích cả plan_type mới lẫn plan_code cũ", () => {
    expect(normalizeProPlanType("monthly")).toBe("monthly");
    expect(normalizeProPlanType("pro_month")).toBe("monthly");
    expect(normalizeProPlanType("yearly")).toBe("yearly");
    expect(normalizeProPlanType("pro_year")).toBe("yearly");
    expect(normalizeProPlanType("lifetime")).toBe("lifetime");
    expect(normalizeProPlanType("pro_lifetime")).toBe("lifetime");
    expect(normalizeProPlanType("invalid")).toBeNull();

    expect(
      resolveOrderPlan({ plan_type: "lifetime", plan_code: "pro_year" }).type
    ).toBe("lifetime");
    expect(
      resolveOrderPlan({ plan_type: null, plan_code: "pro_year" }).type
    ).toBe("yearly");
  });

  it("cộng dồn chính xác số ngày cho cả 3 gói (30, 365, 36500 ngày) không mất ngày dư", () => {
    const now = new Date("2027-01-01T00:00:00.000Z");

    const exp30 = calculateStackedProExpiry(null, 30, now);
    expect(exp30).toBe("2027-01-31T00:00:00.000Z");
    expect(getProRemainingDays(exp30, now)).toBe(30);
    expect(isLifetimeProExpiry(exp30, now)).toBe(false);

    const stackedYear = calculateStackedProExpiry(exp30, 365, now);
    expect(stackedYear).toBe("2028-01-31T00:00:00.000Z");

    const lifetimeExp = calculateStackedProExpiry(stackedYear, 36_500, now);
    expect(isLifetimeProExpiry(lifetimeExp, now)).toBe(true);
  });
});

describe("src/lib/pro-voucher.ts — Xác thực, tính giảm giá & giữ sàn tối thiểu VietQR 2.000đ", () => {
  const baseVoucher: ProVoucherRecord = {
    id: "v-1",
    code: "TINGVI50",
    discount_type: "percent",
    discount_value: 50,
    max_uses: 100,
    used_count: 10,
    is_active: true,
    expires_at: "2028-01-01T00:00:00.000Z",
  };

  it("chuẩn hóa mã nhập vào dạng trim + UPPERCASE", () => {
    expect(normalizeVoucherCode("  tingvi50  ")).toBe("TINGVI50");
    expect(normalizeVoucherCode("tan thu pro")).toBe("TANTHUPRO");
    expect(normalizeVoucherCode("   ")).toBeNull();
    expect(normalizeVoucherCode("bad@code!")).toBeNull();
  });

  it("kiểm tra hợp lệ voucher: đang bật, chưa hết hạn, còn lượt và chưa dùng trước đó", () => {
    const now = new Date("2027-06-01T00:00:00.000Z");

    expect(
      validateVoucherRecord(baseVoucher, { alreadyRedeemed: false, now }).valid
    ).toBe(true);

    expect(
      validateVoucherRecord({ ...baseVoucher, is_active: false }, { now }).reason
    ).toBe("inactive");

    expect(
      validateVoucherRecord(
        { ...baseVoucher, expires_at: "2027-01-01T00:00:00.000Z" },
        { now }
      ).reason
    ).toBe("expired");

    expect(
      validateVoucherRecord({ ...baseVoucher, used_count: 100 }, { now }).reason
    ).toBe("exhausted");

    expect(
      validateVoucherRecord(baseVoucher, { alreadyRedeemed: true, now }).reason
    ).toBe("already_used");
  });

  it("giảm đúng 50% cho Gói Năm (10k -> 5k) và Trọn đời (20k -> 10k)", () => {
    const yearly50 = calculateVoucherDiscount(10_000, {
      discount_type: "percent",
      discount_value: 50,
    });
    expect(yearly50.finalAmount).toBe(5_000);
    expect(yearly50.discountAmount).toBe(5_000);
    expect(yearly50.minFloorApplied).toBe(false);
    expect(yearly50.floorNote).toBeNull();

    const lifetime50 = calculateVoucherDiscount(20_000, {
      discount_type: "percent",
      discount_value: 50,
    });
    expect(lifetime50.finalAmount).toBe(10_000);
    expect(lifetime50.discountAmount).toBe(10_000);
    expect(lifetime50.minFloorApplied).toBe(false);
  });

  it("giữ sàn tối thiểu 2.000đ cho VietQR khi giá sau giảm rơi vào 1đ – 1.999đ", () => {
    // Áp mã giảm 50% lên Gói Tháng 2.000đ -> 1.000đ < 2.000đ -> giữ sàn 2.000đ
    const monthly50 = calculateVoucherDiscount(2_000, {
      discount_type: "percent",
      discount_value: 50,
    });
    expect(monthly50.finalAmount).toBe(VIETQR_MIN_TRANSFER_AMOUNT);
    expect(monthly50.discountAmount).toBe(0);
    expect(monthly50.isFreeActivation).toBe(false);
    expect(monthly50.minFloorApplied).toBe(true);
    expect(monthly50.floorNote).toBe(VIETQR_MIN_AMOUNT_NOTE);

    // Áp mã giảm cố định 9.000đ lên Gói Năm 10.000đ -> còn 1.000đ -> giữ sàn 2.000đ (giảm thực 8.000đ)
    const fixedFloor = calculateVoucherDiscount(10_000, {
      discount_type: "fixed",
      discount_value: 9_000,
    });
    expect(fixedFloor.finalAmount).toBe(2_000);
    expect(fixedFloor.discountAmount).toBe(8_000);
    expect(fixedFloor.minFloorApplied).toBe(true);
    expect(fixedFloor.floorNote).toBe(VIETQR_MIN_AMOUNT_NOTE);
  });

  it("kích hoạt miễn phí ngay cho mã giảm 100%, mã giảm cố định >= giá gói, và mã free_days", () => {
    const pct100 = calculateVoucherDiscount(2_000, {
      discount_type: "percent",
      discount_value: 100,
    });
    expect(pct100.finalAmount).toBe(0);
    expect(pct100.isFreeActivation).toBe(true);
    expect(pct100.minFloorApplied).toBe(false);

    const fixedFull = calculateVoucherDiscount(2_000, {
      discount_type: "fixed",
      discount_value: 5_000,
    });
    expect(fixedFull.finalAmount).toBe(0);
    expect(fixedFull.discountAmount).toBe(2_000);
    expect(fixedFull.isFreeActivation).toBe(true);
    expect(fixedFull.minFloorApplied).toBe(false);

    const freeDays = calculateVoucherDiscount(10_000, {
      discount_type: "free_days",
      discount_value: 7,
    });
    expect(freeDays.finalAmount).toBe(0);
    expect(freeDays.isFreeActivation).toBe(true);
    expect(freeDays.freeDays).toBe(7);
    expect(freeDays.minFloorApplied).toBe(false);
    expect(freeDays.badgeText).toContain("7 ngày");
  });
});
