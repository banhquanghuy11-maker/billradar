import { createHmac, timingSafeEqual } from "crypto";

export type AdminOrderAction = "approve" | "reject";

export interface AdminOrderTokenPayload {
  orderId: string;
  action: AdminOrderAction;
  /** Thời điểm hết hạn (Unix epoch, giây) */
  exp: number;
}

export type VerifyAdminOrderTokenResult =
  | { valid: true; payload: AdminOrderTokenPayload }
  | { valid: false; reason: "invalid" | "expired" };

export const DEFAULT_ADMIN_TOKEN_TTL_HOURS = 72;

/**
 * Đọc khóa bí mật ký token Duyệt nhanh.
 * Ưu tiên ADMIN_ACTION_SECRET, fallback CRON_SECRET. Không bao giờ dùng secret mặc định hardcode.
 */
function getAdminActionSecret(
  env: Record<string, string | undefined> = process.env
): string {
  const secret =
    env.ADMIN_ACTION_SECRET?.trim() || env.CRON_SECRET?.trim() || "";
  if (!secret) {
    throw new Error(
      "Thiếu ADMIN_ACTION_SECRET (hoặc CRON_SECRET) để ký liên kết Duyệt nhanh đơn TingVí Pro."
    );
  }
  return secret;
}

export function isAdminActionSecretConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(env.ADMIN_ACTION_SECRET?.trim() || env.CRON_SECRET?.trim());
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
 * Ký token Duyệt / Từ chối nhanh đơn TingVí Pro bằng HMAC-SHA256.
 * Định dạng: `${base64url(payload)}.${base64url(signature)}`
 */
export function signAdminOrderToken(params: {
  orderId: string;
  action: AdminOrderAction;
  ttlHours?: number;
  now?: Date;
  secret?: string;
}): string {
  const secret = params.secret ?? getAdminActionSecret();
  const ttlHours =
    typeof params.ttlHours === "number" && params.ttlHours > 0
      ? params.ttlHours
      : DEFAULT_ADMIN_TOKEN_TTL_HOURS;
  const nowSec = Math.floor((params.now ?? new Date()).getTime() / 1000);

  const payload: AdminOrderTokenPayload = {
    orderId: params.orderId,
    action: params.action,
    exp: nowSec + Math.round(ttlHours * 3600),
  };

  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = base64UrlEncode(computeSignature(encodedPayload, secret));
  return `${encodedPayload}.${signature}`;
}

/**
 * Xác thực token Duyệt nhanh: kiểm tra chữ ký (chống timing attack) và hạn dùng.
 */
export function verifyAdminOrderToken(
  token: string | null | undefined,
  options: { now?: Date; secret?: string } = {}
): VerifyAdminOrderTokenResult {
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return { valid: false, reason: "invalid" };
  }

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: "invalid" };
  }

  const [encodedPayload, encodedSignature] = parts;

  let secret: string;
  try {
    secret = options.secret ?? getAdminActionSecret();
  } catch {
    return { valid: false, reason: "invalid" };
  }

  const expected = computeSignature(encodedPayload, secret);
  let provided: Buffer;
  try {
    provided = base64UrlDecode(encodedSignature);
  } catch {
    return { valid: false, reason: "invalid" };
  }

  // Bảo đảm chữ ký ở đúng dạng chuẩn base64url (chặn biến thể padding/ký tự lạ)
  if (base64UrlEncode(provided) !== encodedSignature) {
    return { valid: false, reason: "invalid" };
  }

  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return { valid: false, reason: "invalid" };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(base64UrlDecode(encodedPayload).toString("utf8"));
  } catch {
    return { valid: false, reason: "invalid" };
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    typeof (payload as AdminOrderTokenPayload).orderId !== "string" ||
    ((payload as AdminOrderTokenPayload).action !== "approve" &&
      (payload as AdminOrderTokenPayload).action !== "reject") ||
    typeof (payload as AdminOrderTokenPayload).exp !== "number"
  ) {
    return { valid: false, reason: "invalid" };
  }

  const typed = payload as AdminOrderTokenPayload;
  const nowSec = Math.floor((options.now ?? new Date()).getTime() / 1000);
  if (typed.exp <= nowSec) {
    return { valid: false, reason: "expired" };
  }

  return {
    valid: true,
    payload: {
      orderId: typed.orderId,
      action: typed.action,
      exp: typed.exp,
    },
  };
}
