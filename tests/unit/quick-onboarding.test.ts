import { describe, expect, it } from "vitest";
import {
  computeQuickSpotlightPlacement,
  estimateDailyBudgetPreview,
  getOnboardingStorageKey,
  getQuickTourStorageKey,
  QUICK_SPOTLIGHT_STEPS,
  shouldAutoShowWelcomeOnboarding,
  WELCOME_BUDGET_PRESETS,
} from "@/src/lib/quick-onboarding";

describe("quick-onboarding (Nhập môn 20 giây & Spotlight Tour 3 bước)", () => {
  it("định nghĩa đúng 4 chip ngân sách nhanh và 3 bước đèn rọi trên Trang chủ", () => {
    expect(WELCOME_BUDGET_PRESETS.map((p) => [p.label, p.value])).toEqual([
      ["3 triệu", 3_000_000],
      ["5 triệu", 5_000_000],
      ["8 triệu", 8_000_000],
      ["10 triệu", 10_000_000],
    ]);

    expect(QUICK_SPOTLIGHT_STEPS).toHaveLength(3);
    expect(QUICK_SPOTLIGHT_STEPS.map((s) => s.id)).toEqual([
      "daily_allowance",
      "quick_add",
      "bottom_nav",
    ]);
    expect(QUICK_SPOTLIGHT_STEPS[0]?.selectors).toContain(
      '[data-tour="daily-allowance"]'
    );
    expect(QUICK_SPOTLIGHT_STEPS[1]?.selectors).toContain(
      '[data-tour="quick-add"]'
    );
    expect(QUICK_SPOTLIGHT_STEPS[2]?.selectors).toContain(
      '[data-tour="bottom-nav"]'
    );
  });

  it("tách khóa localStorage theo từng user_id", () => {
    expect(getOnboardingStorageKey("u1")).toBe("tingvi_onboarding_done_u1");
    expect(getOnboardingStorageKey("u2")).toBe("tingvi_onboarding_done_u2");
    expect(getQuickTourStorageKey("u1")).toBe("tingvi_quick_tour_done_u1");
    expect(getQuickTourStorageKey("u2")).toBe("tingvi_quick_tour_done_u2");
  });

  it("chỉ tự hiện màn hình khởi động khi user mới chưa có giao dịch và chưa xong onboarding", () => {
    expect(
      shouldAutoShowWelcomeOnboarding({
        userId: "user-new",
        dbOnboardingCompleted: false,
        localOnboardingDone: false,
        hasTransactions: false,
      })
    ).toBe(true);

    // Đã có giao dịch -> không làm phiền
    expect(
      shouldAutoShowWelcomeOnboarding({
        userId: "user-existing",
        dbOnboardingCompleted: false,
        localOnboardingDone: false,
        hasTransactions: true,
      })
    ).toBe(false);

    // Đã hoàn thành trong DB hoặc localStorage -> không hiện lại
    expect(
      shouldAutoShowWelcomeOnboarding({
        userId: "user-done-db",
        dbOnboardingCompleted: true,
        localOnboardingDone: false,
        hasTransactions: false,
      })
    ).toBe(false);

    expect(
      shouldAutoShowWelcomeOnboarding({
        userId: "user-done-local",
        dbOnboardingCompleted: false,
        localOnboardingDone: true,
        hasTransactions: false,
      })
    ).toBe(false);
  });

  it("tính đúng mức chi gợi ý mỗi ngày từ ngân sách tháng", () => {
    expect(estimateDailyBudgetPreview(5_000_000, 25)).toBe(200_000);
    expect(estimateDailyBudgetPreview(0, 20)).toBe(0);
    expect(estimateDailyBudgetPreview(3_000_000, 0)).toBe(3_000_000);
  });

  it("định vị tooltip đèn rọi gọn trong khung mobile 360px–430px và không che nút Tiếp theo / thanh menu dưới", () => {
    const viewports = [
      { width: 360, height: 640 },
      { width: 375, height: 667 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
    ];
    const cardHeight = 184;

    for (const vp of viewports) {
      // Bước 1: Khối "Hôm nay được tiêu" ở nửa trên
      const step1 = computeQuickSpotlightPlacement({
        viewportWidth: vp.width,
        viewportHeight: vp.height,
        cutout: { x: 10, y: 112, w: vp.width - 20, h: 170 },
        cardHeight,
      });
      expect(step1.left).toBeGreaterThanOrEqual(12);
      expect(step1.left + step1.width).toBeLessThanOrEqual(vp.width - 12);
      expect(step1.top).toBeGreaterThanOrEqual(16);
      expect(step1.top + cardHeight).toBeLessThanOrEqual(vp.height - 84);

      // Bước 2: Khu "Ghi 1 chạm" ở giữa
      const step2 = computeQuickSpotlightPlacement({
        viewportWidth: vp.width,
        viewportHeight: vp.height,
        cutout: { x: 10, y: 310, w: vp.width - 20, h: 74 },
        cardHeight,
      });
      expect(step2.left).toBeGreaterThanOrEqual(12);
      expect(step2.left + step2.width).toBeLessThanOrEqual(vp.width - 12);
      expect(step2.top + cardHeight).toBeLessThanOrEqual(vp.height - 84);

      // Bước 3: Thanh menu dưới (có nút [+] tròn nổi -mt-6) -> tooltip phải nằm gọn phía trên, không chạm nút [+]
      const bottomNavY = vp.height - 72;
      const step3 = computeQuickSpotlightPlacement({
        viewportWidth: vp.width,
        viewportHeight: vp.height,
        cutout: { x: 4, y: bottomNavY, w: vp.width - 8, h: 68 },
        cardHeight,
      });
      expect(step3.left).toBeGreaterThanOrEqual(12);
      expect(step3.left + step3.width).toBeLessThanOrEqual(vp.width - 12);
      expect(step3.top).toBeGreaterThanOrEqual(16);
      expect(step3.top + cardHeight).toBeLessThanOrEqual(bottomNavY - 24);
    }
  });
});
