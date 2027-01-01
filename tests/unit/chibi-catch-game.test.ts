import { describe, expect, it } from "vitest";
import { getChibiCatchGameReward } from "@/src/lib/chibi-catch-game";

describe("getChibiCatchGameReward", () => {
  it("keeps all score tiers within the fixed 5–15 point reward", () => {
    expect(getChibiCatchGameReward(999_999)).toBe(15);
    expect(getChibiCatchGameReward(120)).toBe(15);
    expect(getChibiCatchGameReward(60)).toBe(10);
    expect(getChibiCatchGameReward(59)).toBe(5);
    expect(getChibiCatchGameReward(-100)).toBe(5);
    expect(getChibiCatchGameReward(Number.POSITIVE_INFINITY)).toBe(5);
  });
});
