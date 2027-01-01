import { describe, expect, it } from "vitest";
import {
  calculateCoinGrant,
  MAX_DAILY_COINS,
} from "@/src/lib/coin-rewards";
import { isMascotItemOwned } from "@/src/lib/mascot-items";
import { calculatePiggyStats } from "@/src/lib/piggy";

describe("calculateCoinGrant (Trần 60 Xu/ngày & Reset ngày mới)", () => {
  it("cộng đủ số Xu khi còn trong hạn mức trong ngày", () => {
    const res = calculateCoinGrant({
      currentCoins: 50,
      dailyEarned: 15,
      lastRewardDate: "2027-01-01",
      requestedAmount: 10,
      todayISO: "2027-01-01",
    });

    expect(res.granted).toBe(10);
    expect(res.nextCoins).toBe(60);
    expect(res.nextDailyEarned).toBe(25);
    expect(res.remainingToday).toBe(MAX_DAILY_COINS - 25);
    expect(res.capped).toBe(false);
  });

  it("chặn cứng trần 60 Xu/ngày và chỉ cộng phần còn thiếu", () => {
    const partial = calculateCoinGrant({
      currentCoins: 100,
      dailyEarned: 55,
      lastRewardDate: "2027-01-01",
      requestedAmount: 10,
      todayISO: "2027-01-01",
    });

    expect(partial.granted).toBe(5);
    expect(partial.nextCoins).toBe(105);
    expect(partial.nextDailyEarned).toBe(60);
    expect(partial.remainingToday).toBe(0);
    expect(partial.capped).toBe(true);

    const full = calculateCoinGrant({
      currentCoins: 105,
      dailyEarned: 60,
      lastRewardDate: "2027-01-01",
      requestedAmount: 10,
      todayISO: "2027-01-01",
    });

    expect(full.granted).toBe(0);
    expect(full.nextCoins).toBe(105);
    expect(full.capped).toBe(true);
  });

  it("tự động reset bộ đếm về 0 khi sang ngày mới", () => {
    const res = calculateCoinGrant({
      currentCoins: 120,
      dailyEarned: 60,
      lastRewardDate: "2027-01-01",
      requestedAmount: 10,
      todayISO: "2027-01-02",
    });

    expect(res.granted).toBe(10);
    expect(res.nextCoins).toBe(130);
    expect(res.nextDailyEarned).toBe(10);
    expect(res.nextRewardDate).toBe("2027-01-02");
    expect(res.remainingToday).toBe(50);
    expect(res.capped).toBe(false);
  });
});

describe("mascot-items & piggy helpers", () => {
  it("mở sẵn Vương miện vàng miễn phí cho gói Pro, gói Free cần mua trong kho", () => {
    expect(isMascotItemOwned("hat_crown", [], true)).toBe(true);
    expect(isMascotItemOwned("hat_crown", [], false)).toBe(false);
    expect(isMascotItemOwned("hat_crown", ["hat_crown"], false)).toBe(true);
    expect(isMascotItemOwned("hat_cap", ["hat_cap"], false)).toBe(true);
  });

  it("tính đúng tiến độ Ống heo và số tiền cần để dành mỗi ngày", () => {
    const stats = calculatePiggyStats(
      {
        current_amount: 300_000,
        target_amount: 1_000_000,
        deadline_date: "2027-01-21",
      },
      "2027-01-01"
    );

    expect(stats.percent).toBe(30);
    expect(stats.remaining).toBe(700_000);
    expect(stats.daysLeft).toBe(20);
    expect(stats.dailyNeed).toBe(35_000);
    expect(stats.completed).toBe(false);
  });
});
