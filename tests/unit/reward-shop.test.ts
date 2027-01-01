import { describe, expect, it } from "vitest";
import {
  computePro3dProgress,
  evaluateRewardRedemption,
  isLifetimeProProfile,
  REWARD_SHOP_ITEMS,
} from "@/src/lib/reward-shop";

const NOW = new Date("2027-01-10T00:00:00.000Z");

describe("reward-shop", () => {
  it("định nghĩa đúng 4 phần thưởng giá trị thực tế và mốc điểm chính xác", () => {
    expect(REWARD_SHOP_ITEMS.map((i) => [i.code, i.points])).toEqual([
      ["pro_3d", 150],
      ["pro_7d", 300],
      ["excel_export_1x", 100],
      ["streak_freeze_1x", 80],
    ]);
  });

  it("tính đúng tiến độ tới mốc Thẻ Pro 3 ngày (150 điểm)", () => {
    expect(computePro3dProgress(0)).toEqual({
      current: 0,
      target: 150,
      remaining: 150,
      percent: 0,
      canRedeem: false,
    });
    expect(computePro3dProgress(90)).toEqual({
      current: 90,
      target: 150,
      remaining: 60,
      percent: 60,
      canRedeem: false,
    });
    expect(computePro3dProgress(210)).toEqual({
      current: 210,
      target: 150,
      remaining: 0,
      percent: 100,
      canRedeem: true,
    });
  });

  it("từ chối đổi quà khi thiếu Điểm Ting và báo rõ số điểm còn thiếu", () => {
    const res = evaluateRewardRedemption({
      rewardCode: "pro_3d",
      currentPoints: 110,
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

  it("đổi Thẻ Pro 3 ngày cho tài khoản Free hoặc đã hết hạn Pro → cộng từ now()", () => {
    const freeRes = evaluateRewardRedemption({
      rewardCode: "pro_3d",
      currentPoints: 200,
      plan: "free",
      proExpiresAt: null,
      now: NOW,
    });
    expect(freeRes.ok).toBe(true);
    if (freeRes.ok) {
      expect(freeRes.nextPoints).toBe(50);
      expect(freeRes.nextPlan).toBe("pro");
      expect(freeRes.nextProExpiresAt).toBe("2027-01-13T00:00:00.000Z");
    }

    const expiredRes = evaluateRewardRedemption({
      rewardCode: "pro_7d",
      currentPoints: 350,
      plan: "pro",
      proExpiresAt: "2026-12-01T00:00:00.000Z", // đã hết hạn
      now: NOW,
    });
    expect(expiredRes.ok).toBe(true);
    if (expiredRes.ok) {
      expect(expiredRes.nextPoints).toBe(50);
      expect(expiredRes.nextPlan).toBe("pro");
      expect(expiredRes.nextProExpiresAt).toBe("2027-01-17T00:00:00.000Z");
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

  it("chặn đổi Thẻ Pro 3 ngày / 7 ngày với tài khoản Pro Trọn đời và không trừ điểm", () => {
    // Dạng 1: pro_expires_at > 20 năm (36500 ngày)
    const lifetimeDate = "2126-01-10T00:00:00.000Z";
    expect(
      isLifetimeProProfile({
        plan: "pro",
        proExpiresAt: lifetimeDate,
        now: NOW,
      })
    ).toBe(true);

    const res3d = evaluateRewardRedemption({
      rewardCode: "pro_3d",
      currentPoints: 500,
      plan: "pro",
      proExpiresAt: lifetimeDate,
      now: NOW,
    });
    expect(res3d.ok).toBe(false);
    if (!res3d.ok) {
      expect(res3d.reason).toBe("ALREADY_LIFETIME");
      expect(res3d.error).toBe("Bạn đang sở hữu TingVí Pro Trọn đời rồi");
    }

    // Dạng 2: plan = 'pro' và pro_expires_at = null (không thời hạn)
    const res7d = evaluateRewardRedemption({
      rewardCode: "pro_7d",
      currentPoints: 500,
      plan: "pro",
      proExpiresAt: null,
      now: NOW,
    });
    expect(res7d.ok).toBe(false);
    if (!res7d.ok) {
      expect(res7d.reason).toBe("ALREADY_LIFETIME");
    }

    // Tài khoản Trọn đời vẫn đổi được Khiên bảo vệ chuỗi bình thường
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

  it("đổi +1 lượt Xuất Excel và +1 Khiên bảo vệ chuỗi cộng đúng số lượt", () => {
    const excelRes = evaluateRewardRedemption({
      rewardCode: "excel_export_1x",
      currentPoints: 120,
      plan: "free",
      currentExcelCredits: 1,
      currentStreakFreezes: 1,
      now: NOW,
    });
    expect(excelRes.ok).toBe(true);
    if (excelRes.ok) {
      expect(excelRes.nextPoints).toBe(20);
      expect(excelRes.nextExcelCredits).toBe(2);
      expect(excelRes.nextPlan).toBe("free");
    }

    const freezeRes = evaluateRewardRedemption({
      rewardCode: "streak_freeze_1x",
      currentPoints: 80,
      plan: "free",
      currentExcelCredits: 0,
      currentStreakFreezes: 2,
      now: NOW,
    });
    expect(freezeRes.ok).toBe(true);
    if (freezeRes.ok) {
      expect(freezeRes.nextPoints).toBe(0);
      expect(freezeRes.nextStreakFreezes).toBe(3);
    }
  });
});
