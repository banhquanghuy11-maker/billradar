import { describe, expect, it } from "vitest";
import {
  computeProRewardProgress,
  evaluateCashRewardAvailability,
  evaluateRewardRedemption,
  isLifetimeProProfile,
  REWARD_SHOP_ITEMS,
} from "@/src/lib/reward-shop";

const NOW = new Date("2027-01-10T00:00:00.000Z");

describe("reward-shop", () => {
  it("chỉ giữ đúng 4 món đổi quà gọn, lịch sự với mốc điểm chính xác", () => {
    expect(REWARD_SHOP_ITEMS.map((i) => [i.code, i.title, i.points])).toEqual([
      ["streak_freeze_1x", "Khiên giữ chuỗi", 80],
      ["pro_7d", "TingVí Pro 7 ngày", 300],
      ["pro_30d", "TingVí Pro 1 tháng", 1000],
      ["cash_20k", "Lì xì 20.000đ", 1200],
    ]);
  });

  it("tính đúng tiến độ tới mốc TingVí Pro 7 ngày (300 điểm)", () => {
    expect(computeProRewardProgress(0)).toEqual({
      current: 0,
      target: 300,
      remaining: 300,
      percent: 0,
      canRedeem: false,
    });
    expect(computeProRewardProgress(180)).toEqual({
      current: 180,
      target: 300,
      remaining: 120,
      percent: 60,
      canRedeem: false,
    });
    expect(computeProRewardProgress(420)).toEqual({
      current: 420,
      target: 300,
      remaining: 0,
      percent: 100,
      canRedeem: true,
    });
  });

  it("từ chối đổi quà khi thiếu Điểm Ting và báo rõ số điểm còn thiếu", () => {
    const res = evaluateRewardRedemption({
      rewardCode: "pro_7d",
      currentPoints: 260,
      plan: "free",
      proExpiresAt: null,
      now: NOW,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("INSUFFICIENT_POINTS");
      expect(res.missingPoints).toBe(40);
      expect(res.error).toContain("40");
    }
  });

  it("đổi TingVí Pro 7 ngày và Pro 1 tháng cho tài khoản Free hoặc đã hết hạn Pro → cộng từ now()", () => {
    const freeRes = evaluateRewardRedemption({
      rewardCode: "pro_7d",
      currentPoints: 350,
      plan: "free",
      proExpiresAt: null,
      now: NOW,
    });
    expect(freeRes.ok).toBe(true);
    if (freeRes.ok) {
      expect(freeRes.nextPoints).toBe(50);
      expect(freeRes.nextPlan).toBe("pro");
      expect(freeRes.nextProExpiresAt).toBe("2027-01-17T00:00:00.000Z");
    }

    const expiredRes = evaluateRewardRedemption({
      rewardCode: "pro_30d",
      currentPoints: 1050,
      plan: "pro",
      proExpiresAt: "2026-12-01T00:00:00.000Z", // đã hết hạn
      now: NOW,
    });
    expect(expiredRes.ok).toBe(true);
    if (expiredRes.ok) {
      expect(expiredRes.nextPoints).toBe(50);
      expect(expiredRes.nextPlan).toBe("pro");
      expect(expiredRes.nextProExpiresAt).toBe("2027-02-09T00:00:00.000Z");
    }
  });

  it("cộng dồn chính xác ngày Pro khi tài khoản đang còn hạn Pro", () => {
    const activeExpiry = "2027-01-20T00:00:00.000Z"; // còn 10 ngày
    const res = evaluateRewardRedemption({
      rewardCode: "pro_7d",
      currentPoints: 300,
      plan: "pro",
      proExpiresAt: activeExpiry,
      now: NOW,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.nextPoints).toBe(0);
      expect(res.nextPlan).toBe("pro");
      expect(res.nextProExpiresAt).toBe("2027-01-27T00:00:00.000Z");
    }
  });

  it("chặn đổi TingVí Pro 7 ngày / 1 tháng với tài khoản Pro Trọn đời và không trừ điểm", () => {
    const lifetimeDate = "2126-01-10T00:00:00.000Z";
    expect(
      isLifetimeProProfile({
        plan: "pro",
        proExpiresAt: lifetimeDate,
        now: NOW,
      })
    ).toBe(true);

    const res7d = evaluateRewardRedemption({
      rewardCode: "pro_7d",
      currentPoints: 1000,
      plan: "pro",
      proExpiresAt: lifetimeDate,
      now: NOW,
    });
    expect(res7d.ok).toBe(false);
    if (!res7d.ok) {
      expect(res7d.reason).toBe("ALREADY_LIFETIME");
      expect(res7d.error).toBe("Bạn đang sở hữu TingVí Pro Trọn đời rồi");
    }

    const res30d = evaluateRewardRedemption({
      rewardCode: "pro_30d",
      currentPoints: 1000,
      plan: "pro",
      proExpiresAt: null,
      now: NOW,
    });
    expect(res30d.ok).toBe(false);
    if (!res30d.ok) {
      expect(res30d.reason).toBe("ALREADY_LIFETIME");
    }

    // Tài khoản Trọn đời vẫn đổi được Khiên giữ chuỗi bình thường
    const shieldRes = evaluateRewardRedemption({
      rewardCode: "streak_freeze_1x",
      currentPoints: 500,
      plan: "pro",
      proExpiresAt: lifetimeDate,
      currentStreakFreezes: 2,
      now: NOW,
    });
    expect(shieldRes.ok).toBe(true);
    if (shieldRes.ok) {
      expect(shieldRes.nextPoints).toBe(420);
      expect(shieldRes.nextStreakFreezes).toBe(3);
    }
  });

  it("đổi Lì xì 20.000đ chỉ mở khi quỹ thưởng tháng/tuần & điều kiện hoạt động đủ", () => {
    const lockedBudget = evaluateCashRewardAvailability({
      effectiveMonthlyBudgetVnd: 10_000,
      spentVnd: 0,
      pendingVnd: 0,
      weeklyCapVnd: 20_000,
      weeklySpentVnd: 0,
      weeklyPendingVnd: 0,
      emergencyPauseCashPrizes: false,
      activeDays30d: 10,
      realWinsThisMonth: 0,
    });
    expect(lockedBudget.available).toBe(false);
    expect(lockedBudget.lockedByBudget).toBe(true);

    const lockedRedeem = evaluateRewardRedemption({
      rewardCode: "cash_20k",
      currentPoints: 1500,
      plan: "free",
      cashRewardAvailable: lockedBudget.available,
      cashUnavailableReason: lockedBudget.reason,
      now: NOW,
    });
    expect(lockedRedeem.ok).toBe(false);
    if (!lockedRedeem.ok) {
      expect(lockedRedeem.reason).toBe("CASH_BUDGET_LOCKED");
    }

    const unlocked = evaluateCashRewardAvailability({
      effectiveMonthlyBudgetVnd: 40_000,
      spentVnd: 0,
      pendingVnd: 0,
      weeklyCapVnd: 20_000,
      weeklySpentVnd: 0,
      weeklyPendingVnd: 0,
      emergencyPauseCashPrizes: false,
      activeDays30d: 7,
      realWinsThisMonth: 0,
    });
    expect(unlocked.available).toBe(true);

    const okRedeem = evaluateRewardRedemption({
      rewardCode: "cash_20k",
      currentPoints: 1400,
      plan: "free",
      cashRewardAvailable: unlocked.available,
      now: NOW,
    });
    expect(okRedeem.ok).toBe(true);
    if (okRedeem.ok) {
      expect(okRedeem.nextPoints).toBe(200);
      expect(okRedeem.requiresPayout).toBe(true);
    }
  });
});
