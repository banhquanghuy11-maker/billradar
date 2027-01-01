import { describe, expect, it } from "vitest";
import {
  computeReferralProBonus,
  generateReferralCode,
  getReferralProgress,
  normalizeReferralCode,
  REFERRAL_PRO_BONUS_DAYS,
  validateReferralClaim,
} from "@/src/lib/referral";

describe("Hệ thống Mời bạn bè TingVí (Referral)", () => {
  it("sinh mã giới thiệu 6 ký tự bắt đầu bằng TV và tránh ký tự dễ nhầm 0/O/1/I", () => {
    for (let i = 0; i < 40; i += 1) {
      const code = generateReferralCode();
      expect(code).toHaveLength(6);
      expect(code.startsWith("TV")).toBe(true);
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
      expect(code).not.toMatch(/[0O1I]/);
    }
  });

  it("chuẩn hóa đúng mã chữ thường / có khoảng trắng và loại bỏ mã sai định dạng", () => {
    expect(normalizeReferralCode(" tv8k2m ")).toBe("TV8K2M");
    expect(normalizeReferralCode("TV-8K-2M")).toBe("TV8K2M");
    expect(normalizeReferralCode("tv0k2m")).toBeNull(); // chứa số 0 dễ nhầm
    expect(normalizeReferralCode("tvOk2m")).toBeNull(); // chứa chữ O dễ nhầm
    expect(normalizeReferralCode("tv1k2m")).toBeNull(); // chứa số 1 dễ nhầm
    expect(normalizeReferralCode("tvIk2m")).toBeNull(); // chứa chữ I dễ nhầm
    expect(normalizeReferralCode("TV8K")).toBeNull(); // quá ngắn
    expect(normalizeReferralCode("TV8K2M99")).toBeNull(); // quá dài
    expect(normalizeReferralCode("")).toBeNull();
    expect(normalizeReferralCode(null)).toBeNull();
  });

  it("chặn tự mời chính mình, chặn nhận thưởng lần 2 và chặn mã không tồn tại", () => {
    // Chặn tự mời chính mình
    expect(
      validateReferralClaim({
        claimerUserId: "user-1",
        claimerAlreadyReferredBy: null,
        referrerUserId: "user-1",
      })
    ).toEqual({ ok: false, reason: "self_referral" });

    // Chặn nhận thưởng quá 1 lần
    expect(
      validateReferralClaim({
        claimerUserId: "user-2",
        claimerAlreadyReferredBy: "user-9",
        referrerUserId: "user-1",
      })
    ).toEqual({ ok: false, reason: "already_claimed" });

    // Chặn mã không khớp ai
    expect(
      validateReferralClaim({
        claimerUserId: "user-2",
        claimerAlreadyReferredBy: null,
        referrerUserId: null,
      })
    ).toEqual({ ok: false, reason: "invalid_code" });

    // Hợp lệ
    expect(
      validateReferralClaim({
        claimerUserId: "user-2",
        claimerAlreadyReferredBy: null,
        referrerUserId: "user-1",
      })
    ).toEqual({ ok: true });
  });

  it("cộng đúng +7 ngày TingVí Pro khi người mời chạm bội số 3 bạn (3, 6, 9...)", () => {
    const now = new Date("2027-01-01T08:00:00.000Z");

    // Chưa đủ 3 bạn -> chưa cộng Pro
    expect(
      computeReferralProBonus({
        newTotalReferrals: 2,
        currentProExpiresAt: null,
        now,
      })
    ).toEqual({
      milestoneReached: false,
      bonusDays: 0,
      nextProExpiresAt: null,
    });

    // Đủ 3 bạn, chưa có Pro -> cộng 7 ngày từ now
    const at3 = computeReferralProBonus({
      newTotalReferrals: 3,
      currentProExpiresAt: null,
      now,
    });
    expect(at3.milestoneReached).toBe(true);
    expect(at3.bonusDays).toBe(REFERRAL_PRO_BONUS_DAYS);
    expect(at3.nextProExpiresAt).toBe("2027-01-08T08:00:00.000Z");

    // Đủ 6 bạn, đang còn Pro tới 2027-01-20 -> cộng nối tiếp thêm 7 ngày tới 2027-01-27
    const at6 = computeReferralProBonus({
      newTotalReferrals: 6,
      currentProExpiresAt: "2027-01-20T08:00:00.000Z",
      now,
    });
    expect(at6.milestoneReached).toBe(true);
    expect(at6.nextProExpiresAt).toBe("2027-01-27T08:00:00.000Z");
  });

  it("tính đúng tiến độ thanh mời bạn theo chu kỳ 3 người", () => {
    expect(getReferralProgress(0)).toEqual({
      totalReferred: 0,
      inCycleCount: 0,
      remainingForNextPro: 3,
      proBonusesEarned: 0,
      percent: 0,
    });

    expect(getReferralProgress(2)).toEqual({
      totalReferred: 2,
      inCycleCount: 2,
      remainingForNextPro: 1,
      proBonusesEarned: 0,
      percent: 67,
    });

    expect(getReferralProgress(3)).toEqual({
      totalReferred: 3,
      inCycleCount: 3,
      remainingForNextPro: 3,
      proBonusesEarned: 1,
      percent: 100,
    });

    expect(getReferralProgress(4)).toEqual({
      totalReferred: 4,
      inCycleCount: 1,
      remainingForNextPro: 2,
      proBonusesEarned: 1,
      percent: 33,
    });
  });
});
