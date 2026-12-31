import { createHmac, timingSafeEqual } from "crypto";

export interface CalendarFeedTokenPayload {
  uid: string;
  v: 1;
}

export type VerifyCalendarFeedTokenResult =
  | { valid: true; userId: string }
  | { valid: false };

/**
 * Đọc khóa bí mật ký link Calendar Feed theo đúng thứ tự:
 * CALENDAR_FEED_SECRET || ADMIN_ACTION_SECRET || CRON_SECRET.
 * Tuyệt đối không dùng khóa mặc định hardcode.
 */
function getCalendarFeedSecret(
  env: Record<string, string | undefined> = process.env
): string {
  const secret =
    env.CALENDAR_FEED_SECRET?.trim() ||
    env.ADMIN_ACTION_SECRET?.trim() ||
    env.CRON_SECRET?.trim() ||
    "";

  if (!secret) {
    throw new Error(
      "Thiếu CALENDAR_FEED_SECRET (hoặc ADMIN_ACTION_SECRET / CRON_SECRET) để ký link đồng bộ lịch."
    );
  }
  return secret;
}

export function isCalendarFeedSecretConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    env.CALENDAR_FEED_SECRET?.trim() ||
      env.ADMIN_ACTION_SECRET?.trim() ||
      env.CRON_SECRET?.trim()
  );
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(normalized + padding, "base64");
}

function computeSignature(encodedPayload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(encodedPayload).digest();
}

/**
 * Ký token lịch cá nhân dạng `${base64url(payload)}.${base64url(sig)}`
 * bằng HMAC-SHA256.
 */
export function signCalendarFeedToken(
  userId: string,
  options: { secret?: string } = {}
): string {
  const cleanUid = userId.trim();
  if (!cleanUid) {
    throw new Error("userId không hợp lệ để ký Calendar Feed token.");
  }

  const secret = options.secret ?? getCalendarFeedSecret();
  const payload: CalendarFeedTokenPayload = { uid: cleanUid, v: 1 };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = base64UrlEncode(computeSignature(encodedPayload, secret));
  return `${encodedPayload}.${signature}`;
}

/**
 * Xác thực token Calendar Feed với timingSafeEqual chống timing attack.
 */
export function verifyCalendarFeedToken(
  token: string | null | undefined,
  options: { secret?: string } = {}
): VerifyCalendarFeedTokenResult {
  if (typeof token !== "string" || token.length === 0 || token.length > 1024) {
    return { valid: false };
  }

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false };
  }

  const [encodedPayload, encodedSignature] = parts;

  let secret: string;
  try {
    secret = options.secret ?? getCalendarFeedSecret();
  } catch {
    return { valid: false };
  }

  const expected = computeSignature(encodedPayload, secret);
  let provided: Buffer;
  try {
    provided = base64UrlDecode(encodedSignature);
  } catch {
    return { valid: false };
  }

  if (base64UrlEncode(provided) !== encodedSignature) {
    return { valid: false };
  }

  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return { valid: false };
  }

  try {
    const decoded = JSON.parse(
      base64UrlDecode(encodedPayload).toString("utf8")
    ) as Partial<CalendarFeedTokenPayload>;

    if (typeof decoded.uid !== "string" || decoded.uid.trim().length === 0) {
      return { valid: false };
    }

    return { valid: true, userId: decoded.uid.trim() };
  } catch {
    return { valid: false };
  }
}
