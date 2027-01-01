import { describe, expect, it } from "vitest";
import {
  calculateStackedProExpiry,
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
  type ProVoucherRecord,
} from "@/src/lib/pro-voucher";

describe("src/lib/pro-plans.ts — Cấu hình 3 gói TingVí Pro & cộng dồn ngày", () => {
  it("định nghĩa đúng 3 gói Tháng (19k), Năm (119k / gốc 228k) và Trọn đời (249k)", () => {
    expect(PRO_VIP_PLANS.monthly.price).toBe(19_000);
    expect(PRO_VIP_PLANS.monthly.durationDays).toBe(30);

    expect(PRO_VIP_PLANS.yearly.price).toBe(119_000);
    expect(PRO_VIP_PLANS.yearly.originalPrice).toBe(228_000);
    expect(PRO_VIP_PLANS.yearly.durationDays).toBe(365);
    expect(PRO_VIP_PLANS.yearly.isDefault).toBe(true);

    expect(PRO_VIP_PLANS.lifetime.price).toBe(249_000);
    expect(PRO_VIP_PLANS.lifetime.durationDays).toBe(36_500);
    expect(PRO_VIP_PLANS.lifetime.isLifetime).toBe(true);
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

    // Gói Tháng cho user chưa có Pro -> +30 ngày
    const exp30 = calculateStackedProExpiry(null, 30, now);
    expect(exp30).toBe("2027-01-31T00:00:00.000Z");
    expect(getProRemainingDays(exp30, now)).toBe(30);
    expect(isLifetimeProExpiry(exp30, now)).toBe(false);

    // Đang còn hạn tới 2027-01-31, gia hạn thêm Gói Năm (+365 ngày) -> 2028-01-31
    const stackedYear = calculateStackedProExpiry(exp30, 365, now);
    expect(stackedYear).toBe("2028-01-31T00:00:00.000Z");

    // Nâng cấp lên Gói Trọn đời (+36500 ngày) -> nhận diện là Thành viên Trọn đời
    const lifetimeExp = calculateStackedProExpiry(stackedYear, 36_500, now);
    expect(isLifetimeProExpiry(lifetimeExp, now)).toBe(true);
  });
});

describe("src/lib/pro-voucher.ts — Xác thực & tính giảm giá mã ưu đãi Pro", () => {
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

    expect(validateVoucherRecord(baseVoucher, { alreadyRedeemed: false, now }).valid).toBe(true);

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

  it("tính đúng giảm giá % (TINGVI50), giảm tiền cố định không âm và tặng ngày Pro (TANTHUPRO)", () => {
    // Giảm 50% trên Gói Năm 119.000đ -> làm tròn đẹp hàng nghìn còn 60.000đ (giảm 59.000đ)
    const pct50 = calculateVoucherDiscount(119_000, {
      discount_type: "percent",
      discount_value: 50,
    });
    expect(pct50.finalAmount).toBe(60_000);
    expect(pct50.discountAmount).toBe(59_000);
    expect(pct50.isFreeActivation).toBe(false);

    // Giảm 100% -> 0đ + cho kích hoạt miễn phí
    const pct100 = calculateVoucherDiscount(119_000, {
      discount_type: "percent",
      discount_value: 100,
    });
    expect(pct100.finalAmount).toBe(0);
    expect(pct100.discountAmount).toBe(119_000);
    expect(pct100.isFreeActivation).toBe(true);

    // Giảm tiền cố định bình thường
    const fixedNormal = calculateVoucherDiscount(119_000, {
      discount_type: "fixed",
      discount_value: 20_000,
    });
    expect(fixedNormal.finalAmount).toBe(99_000);
    expect(fixedNormal.discountAmount).toBe(20_000);
    expect(fixedNormal.isFreeActivation).toBe(false);

    // Giảm tiền cố định vượt quá giá gói -> tuyệt đối không âm (chặn tại 0đ)
    const fixedOverflow = calculateVoucherDiscount(19_000, {
      discount_type: "fixed",
      discount_value: 50_000,
    });
    expect(fixedOverflow.finalAmount).toBe(0);
    expect(fixedOverflow.discountAmount).toBe(19_000);
    expect(fixedOverflow.isFreeActivation).toBe(true);

    // Mã tặng ngày miễn phí (TANTHUPRO: 7 ngày)
    const freeDays = calculateVoucherDiscount(119_000, {
      discount_type: "free_days",
      discount_value: 7,
    });
    expect(freeDays.finalAmount).toBe(0);
    expect(freeDays.isFreeActivation).toBe(true);
    expect(freeDays.freeDays).toBe(7);
    expect(freeDays.badgeText).toContain("7 ngày");
  });
});
