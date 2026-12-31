import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  checkUserAndIpRateLimit,
  resetRateLimiter,
} from "@/lib/security/rate-limit";

describe("rate-limit helper (chống spam gửi email / thông báo thử)", () => {
  beforeEach(() => {
    resetRateLimiter();
  });

  it("cho phép tối đa 3 lần trong 15 phút và chặn lần thứ 4 với retryAfterSeconds hợp lệ", () => {
    const windowMs = 15 * 60 * 1000;
    const t0 = 1_700_000_000_000;

    const r1 = checkRateLimit({ key: "feedback:u1", limit: 3, windowMs, now: t0 });
    const r2 = checkRateLimit({
      key: "feedback:u1",
      limit: 3,
      windowMs,
      now: t0 + 1000,
    });
    const r3 = checkRateLimit({
      key: "feedback:u1",
      limit: 3,
      windowMs,
      now: t0 + 2000,
    });
    const r4 = checkRateLimit({
      key: "feedback:u1",
      limit: 3,
      windowMs,
      now: t0 + 3000,
    });

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);

    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(r4.retryAfterSeconds).toBe(Math.ceil((windowMs - 3000) / 1000));

    // Sau khi hết cửa sổ 15 phút -> cho phép gửi lại
    const r5 = checkRateLimit({
      key: "feedback:u1",
      limit: 3,
      windowMs,
      now: t0 + windowMs + 100,
    });
    expect(r5.allowed).toBe(true);
  });

  it("tách biệt giới hạn giữa các userId khác nhau dù cùng IP Wi-Fi", () => {
    const windowMs = 10 * 60 * 1000;
    const t0 = 1_700_000_000_000;
    const makeReq = () =>
      new Request("http://localhost/api/push/test", {
        headers: { "x-forwarded-for": "203.0.113.10" },
      });

    // User A dùng hết 3 lượt
    for (let i = 0; i < 3; i += 1) {
      expect(
        checkUserAndIpRateLimit({
          namespace: "push_test",
          userId: "user-a",
          request: makeReq(),
          limit: 3,
          windowMs,
          now: t0 + i * 1000,
        }).allowed
      ).toBe(true);
    }

    expect(
      checkUserAndIpRateLimit({
        namespace: "push_test",
        userId: "user-a",
        request: makeReq(),
        limit: 3,
        windowMs,
        now: t0 + 4000,
      }).allowed
    ).toBe(false);

    // User B cùng Wi-Fi vẫn gửi bình thường
    expect(
      checkUserAndIpRateLimit({
        namespace: "push_test",
        userId: "user-b",
        request: makeReq(),
        limit: 3,
        windowMs,
        now: t0 + 4000,
      }).allowed
    ).toBe(true);
  });
});
