import { describe, expect, it } from "vitest";
import {
  buildProWelcomeStorageKey,
  getProTourDefinition,
  PRO_TOUR_DEFINITIONS,
  PRO_TOUR_KEYS,
  PRO_WELCOME_HIGHLIGHTS,
  shouldShowProWelcomeModal,
} from "@/src/lib/pro-tour-steps";

describe("pro-tour-steps (Lộ trình hướng dẫn TingVí Pro & Đổi thưởng A–Z)", () => {
  it("định nghĩa các kịch bản Pro và theo dõi đơn với route và targetTourId hợp lệ", () => {
    expect(PRO_TOUR_KEYS).toEqual([
      "full_pro",
      "excel_export",
      "streak_shield",
      "payout_tracking",
    ]);

    for (const key of PRO_TOUR_KEYS) {
      const def = getProTourDefinition(key);
      expect(def.key).toBe(key);
      expect(def.name.trim().length).toBeGreaterThan(0);
      expect(def.steps.length).toBeGreaterThan(0);

      for (const step of def.steps) {
        expect(step.id.trim().length).toBeGreaterThan(0);
        expect(step.route.startsWith("/")).toBe(true);
        expect(step.targetTourId.trim().length).toBeGreaterThan(0);
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.badge.trim().length).toBeGreaterThan(0);
        expect(step.stepsAZ.length).toBeGreaterThanOrEqual(2);
        expect(step.stepsAZ.length).toBeLessThanOrEqual(3);
        for (const line of step.stepsAZ) {
          expect(line.trim().length).toBeGreaterThan(0);
        }
        expect(step.tip.trim().length).toBeGreaterThan(0);
      }
    }

    // Kiểm tra chi tiết full_pro & 2 kịch bản lẻ Pro
    expect(PRO_TOUR_DEFINITIONS.full_pro.steps.length).toBe(5);
    expect(PRO_TOUR_DEFINITIONS.full_pro.steps[0].route).toBe(
      "/wallets?tab=wallets"
    );
    expect(PRO_TOUR_DEFINITIONS.full_pro.steps[1].route).toBe(
      "/wallets?tab=stats"
    );
    expect(PRO_TOUR_DEFINITIONS.excel_export.steps[0].route).toBe(
      "/wallets?tab=stats"
    );
    expect(PRO_TOUR_DEFINITIONS.excel_export.steps[0].targetTourId).toBe(
      "pro-stats-export"
    );
    expect(PRO_TOUR_DEFINITIONS.streak_shield.steps[0].route).toBe("/profile");
    expect(PRO_TOUR_DEFINITIONS.streak_shield.steps[0].targetTourId).toBe(
      "pro-profile-streak"
    );
    expect(PRO_WELCOME_HIGHLIGHTS.length).toBeGreaterThanOrEqual(3);
  });

  it("giữ nguyên luồng theo dõi đơn quà thật", () => {
    const payoutGuide = PRO_TOUR_DEFINITIONS.payout_tracking;
    expect(payoutGuide.steps).toHaveLength(2);
    expect(payoutGuide.steps[0]).toMatchObject({
      targetTourId: "reward-payout-history",
      rewardShopAction: "open_wheel",
      stayOnCurrentRoute: true,
    });
    expect(payoutGuide.steps[1]).toMatchObject({
      route: "/",
      targetTourId: "top-notifications-bell",
      rewardShopAction: "close",
      stayOnCurrentRoute: false,
    });
  });

  it("tạo khóa localStorage ổn định cho từng đợt Pro và cho gói Trọn đời (lifetime)", () => {
    const now = new Date("2027-01-02T00:00:00.000Z");

    const monthlyKey = buildProWelcomeStorageKey(
      "user-123",
      "2027-02-01T00:00:00.000Z",
      now
    );
    expect(monthlyKey).toBe(
      "tingvi_pro_welcome_seen_user-123_2027-02-01T00:00:00.000Z"
    );

    const lifetimeKey = buildProWelcomeStorageKey(
      "user-123",
      "2126-12-10T00:00:00.000Z",
      now
    );
    expect(lifetimeKey).toBe("tingvi_pro_welcome_seen_user-123_lifetime");

    expect(buildProWelcomeStorageKey("", "2027-02-01T00:00:00.000Z", now)).toBe(
      ""
    );
  });

  it("chỉ bật ProWelcomeModal đúng 1 lần cho mỗi đợt lên Pro mới và tự ẩn ở trạng thái không phù hợp", () => {
    const now = new Date("2027-01-02T00:00:00.000Z");
    const firstExpiry = "2027-02-01T00:00:00.000Z";
    const renewedExpiry = "2028-02-01T00:00:00.000Z";

    expect(
      shouldShowProWelcomeModal({
        userId: "u-1",
        isPro: false,
        proExpiresAt: null,
        seenKeys: [],
        now,
      }).show
    ).toBe(false);

    expect(
      shouldShowProWelcomeModal({
        userId: "u-admin",
        isPro: true,
        isAdmin: true,
        proExpiresAt: null,
        seenKeys: [],
        now,
      }).show
    ).toBe(false);

    const firstCheck = shouldShowProWelcomeModal({
      userId: "u-1",
      isPro: true,
      proExpiresAt: firstExpiry,
      seenKeys: [],
      pathname: "/",
      now,
    });
    expect(firstCheck.show).toBe(true);
    expect(firstCheck.storageKey).toBe(
      `tingvi_pro_welcome_seen_u-1_${firstExpiry}`
    );

    const secondCheck = shouldShowProWelcomeModal({
      userId: "u-1",
      isPro: true,
      proExpiresAt: firstExpiry,
      seenKeys: new Set([firstCheck.storageKey]),
      pathname: "/",
      now,
    });
    expect(secondCheck.show).toBe(false);

    const renewedCheck = shouldShowProWelcomeModal({
      userId: "u-1",
      isPro: true,
      proExpiresAt: renewedExpiry,
      seenKeys: new Set([firstCheck.storageKey]),
      pathname: "/",
      now,
    });
    expect(renewedCheck.show).toBe(true);

    expect(
      shouldShowProWelcomeModal({
        userId: "u-1",
        isPro: true,
        proExpiresAt: renewedExpiry,
        seenKeys: [],
        isOnboardingOpen: true,
        now,
      }).show
    ).toBe(false);

    expect(
      shouldShowProWelcomeModal({
        userId: "u-1",
        isPro: true,
        proExpiresAt: renewedExpiry,
        seenKeys: [],
        isTourActive: true,
        now,
      }).show
    ).toBe(false);

    expect(
      shouldShowProWelcomeModal({
        userId: "u-1",
        isPro: true,
        proExpiresAt: renewedExpiry,
        seenKeys: [],
        pathname: "/admin",
        now,
      }).show
    ).toBe(false);
  });
});
