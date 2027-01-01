import { describe, expect, it } from "vitest";
import {
  filterRealPrizesForUserEligibility,
  isRealPrizeType,
  WHEEL_PAYOUT_SCHEDULE_TEXT,
  WHEEL_REAL_PRIZE_MAX_PER_MONTH,
  WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D,
} from "@/src/lib/lucky-wheel";
import {
  evaluateProGraceActivation,
  PRO_GRACE_CONFIRM_MESSAGE,
  PRO_GRACE_HOURS,
  shouldRevokeProGraceOnReject,
} from "@/src/lib/pro-grace";

describe("pro-grace (Mở tạm TingVí Pro 24h & thu hồi ngay khi bị từ chối)", () => {
  it("chỉ mở tạm Pro 24h đúng 1 lần đầu tiên cho user đang là Free", () => {
    const now = new Date("2027-01-02T16:00:00.000Z");

    // Lần đầu tiên của tài khoản Free -> ĐƯỢC mở tạm 24h
    const first = evaluateProGraceActivation({
      isCurrentlyPro: false,
      proGraceUsed: false,
      now,
    });
    expect(first.grantGrace).toBe(true);
    expect(first.graceExpiresAt).toBe("2027-01-03T16:00:00.000Z");
    expect(PRO_GRACE_HOURS).toBe(24);
    expect(PRO_GRACE_CONFIRM_MESSAGE).toContain("24h");

    // Đã từng dùng grace (proGraceUsed = true) -> KHÔNG mở tạm lần 2
    const second = evaluateProGraceActivation({
      isCurrentlyPro: false,
      proGraceUsed: true,
      now,
    });
    expect(second).toEqual({ grantGrace: false, graceExpiresAt: null });

    // Đang là Pro sẵn -> KHÔNG cần mở tạm
    const alreadyPro = evaluateProGraceActivation({
      isCurrentlyPro: true,
      proGraceUsed: false,
      now,
    });
    expect(alreadyPro).toEqual({ grantGrace: false, graceExpiresAt: null });
  });

  it("thu hồi ngay trạng thái Pro tạm về Free khi Admin từ chối đơn gian lận, nhưng giữ nguyên nếu có Pro thật dài hạn", () => {
    const markedAt = "2027-01-02T16:00:00.000Z";
    const graceExp = "2027-01-03T16:00:00.000Z";
    const now = new Date("2027-01-02T18:00:00.000Z");

    // Đang dùng Pro tạm 24h & bị từ chối -> THU HỒI NGAY
    expect(
      shouldRevokeProGraceOnReject({
        currentPlan: "pro",
        currentProExpiresAt: graceExp,
        proGraceUsed: true,
        orderMarkedPaidAt: markedAt,
        hasOtherApprovedProOrder: false,
        now,
      })
    ).toBe(true);

    // Đã có đơn Pro khác được duyệt -> KHÔNG thu hồi nhầm
    expect(
      shouldRevokeProGraceOnReject({
        currentPlan: "pro",
        currentProExpiresAt: graceExp,
        proGraceUsed: true,
        orderMarkedPaidAt: markedAt,
        hasOtherApprovedProOrder: true,
        now,
      })
    ).toBe(false);

    // Hạn Pro dài hơn 25h (VD: đã mua gói 30 ngày / 1 năm từ trước) -> KHÔNG thu hồi nhầm
    expect(
      shouldRevokeProGraceOnReject({
        currentPlan: "pro",
        currentProExpiresAt: "2027-02-15T16:00:00.000Z",
        proGraceUsed: true,
        orderMarkedPaidAt: markedAt,
        hasOtherApprovedProOrder: false,
        now,
      })
    ).toBe(false);
  });
});

describe("filterRealPrizesForUserEligibility (Khóa lọc thợ săn quà & lịch 20h Chủ Nhật)", () => {
  const prizes = [
    { code: "coffee_20k", reward_type: "cash_bank" as const },
    { code: "card_10k", reward_type: "phone_card" as const },
    { code: "pro_3d", reward_type: "pro_days" as const },
    { code: "shield_1", reward_type: "shield" as const },
    { code: "pts_20", reward_type: "points" as const },
  ];

  it("chặn quà tiền mặt/thẻ cào khi user chưa đủ 7 ngày giao dịch thật trong 30 ngày gần nhất", () => {
    expect(WHEEL_REAL_PRIZE_MIN_ACTIVE_DAYS_30D).toBe(7);
    expect(WHEEL_REAL_PRIZE_MAX_PER_MONTH).toBe(1);
    expect(WHEEL_PAYOUT_SCHEDULE_TEXT).toContain("20h Chủ Nhật");

    const res = filterRealPrizesForUserEligibility(prizes, {
      activeDays30d: 6,
      realWinsThisMonth: 0,
    });
    expect(res.realPrizeAllowed).toBe(false);
    expect(res.eligiblePrizes.every((p) => !isRealPrizeType(p.reward_type))).toBe(
      true
    );
    expect(res.eligiblePrizes).toHaveLength(3);
  });

  it("chặn quà tiền thật thứ 2 trong cùng tháng và cho phép khi đạt đủ >= 7 ngày & 0 lần trúng tháng này", () => {
    const allowed = filterRealPrizesForUserEligibility(prizes, {
      activeDays30d: 7,
      realWinsThisMonth: 0,
    });
    expect(allowed.realPrizeAllowed).toBe(true);
    expect(allowed.eligiblePrizes).toHaveLength(5);

    const capped = filterRealPrizesForUserEligibility(prizes, {
      activeDays30d: 25,
      realWinsThisMonth: 1,
    });
    expect(capped.realPrizeAllowed).toBe(false);
    expect(capped.eligiblePrizes).toHaveLength(3);
  });
});
