import { afterEach, describe, expect, it } from "vitest";
import {
  signAdminOrderToken,
  verifyAdminOrderToken,
} from "@/src/lib/admin-action-token";

const SECRET = "test-secret-for-tingvi-quick-action";
const ORDER_ID = "6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f";

describe("src/lib/admin-action-token.ts — Token Duyệt nhanh HMAC-SHA256", () => {
  const originalAction = process.env.ADMIN_ACTION_SECRET;
  const originalCron = process.env.CRON_SECRET;

  afterEach(() => {
    if (originalAction === undefined) delete process.env.ADMIN_ACTION_SECRET;
    else process.env.ADMIN_ACTION_SECRET = originalAction;
    if (originalCron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalCron;
  });

  it("ký và xác thực hợp lệ, giữ đúng orderId, action và hạn 72 giờ mặc định", () => {
    const now = new Date("2026-12-31T08:00:00.000Z");
    const token = signAdminOrderToken({
      orderId: ORDER_ID,
      action: "approve",
      now,
      secret: SECRET,
    });

    expect(token.split(".")).toHaveLength(2);
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);

    const result = verifyAdminOrderToken(token, { now, secret: SECRET });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.payload.orderId).toBe(ORDER_ID);
      expect(result.payload.action).toBe("approve");
      expect(result.payload.exp).toBe(Math.floor(now.getTime() / 1000) + 72 * 3600);
    }
  });

  it("từ chối token bị sửa 1 ký tự ở chữ ký hoặc payload", () => {
    const token = signAdminOrderToken({
      orderId: ORDER_ID,
      action: "reject",
      secret: SECRET,
    });
    const [payload, signature] = token.split(".");

    const flip = (ch: string) => (ch === "A" ? "B" : "A");
    const tamperedSig = `${payload}.${flip(signature[0])}${signature.slice(1)}`;
    const tamperedPayload = `${flip(payload[0])}${payload.slice(1)}.${signature}`;

    expect(verifyAdminOrderToken(tamperedSig, { secret: SECRET })).toEqual({
      valid: false,
      reason: "invalid",
    });
    expect(verifyAdminOrderToken(tamperedPayload, { secret: SECRET })).toEqual({
      valid: false,
      reason: "invalid",
    });
    // Sai khóa bí mật cũng bị từ chối
    expect(verifyAdminOrderToken(token, { secret: "other-secret" }).valid).toBe(false);
    // Chuỗi rác
    expect(verifyAdminOrderToken("abc", { secret: SECRET }).valid).toBe(false);
    expect(verifyAdminOrderToken(null, { secret: SECRET }).valid).toBe(false);
  });

  it("từ chối token đã hết hạn với reason = expired", () => {
    const issuedAt = new Date("2026-12-01T00:00:00.000Z");
    const token = signAdminOrderToken({
      orderId: ORDER_ID,
      action: "approve",
      ttlHours: 72,
      now: issuedAt,
      secret: SECRET,
    });

    const after73h = new Date(issuedAt.getTime() + 73 * 3600 * 1000);
    expect(verifyAdminOrderToken(token, { now: after73h, secret: SECRET })).toEqual({
      valid: false,
      reason: "expired",
    });

    const after71h = new Date(issuedAt.getTime() + 71 * 3600 * 1000);
    expect(verifyAdminOrderToken(token, { now: after71h, secret: SECRET }).valid).toBe(true);
  });

  it("đọc ADMIN_ACTION_SECRET, fallback CRON_SECRET và ném lỗi khi cả 2 đều trống", () => {
    delete process.env.ADMIN_ACTION_SECRET;
    delete process.env.CRON_SECRET;
    expect(() =>
      signAdminOrderToken({ orderId: ORDER_ID, action: "approve" })
    ).toThrow(/ADMIN_ACTION_SECRET/);

    process.env.CRON_SECRET = "cron-fallback-secret";
    const viaCron = signAdminOrderToken({ orderId: ORDER_ID, action: "approve" });
    expect(verifyAdminOrderToken(viaCron).valid).toBe(true);

    process.env.ADMIN_ACTION_SECRET = "dedicated-action-secret";
    // Token ký bằng CRON_SECRET không còn hợp lệ khi đã đặt khóa riêng
    expect(verifyAdminOrderToken(viaCron).valid).toBe(false);
  });
});
