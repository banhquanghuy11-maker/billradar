export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
}

interface RateLimitBucket {
  timestamps: number[];
  windowMs: number;
}

export const RATE_LIMIT_MESSAGE_VI =
  "Bạn gửi quá nhanh rồi, vui lòng đợi vài phút rồi thử lại nhé!";

// Lưu trữ bộ đếm trên bộ nhớ tiến trình Node.js (dùng globalThis để không bị reset khi dev HMR)
const globalForRateLimit = globalThis as unknown as {
  __tingviRateLimitStore?: Map<string, RateLimitBucket>;
};

const store =
  globalForRateLimit.__tingviRateLimitStore ??
  (globalForRateLimit.__tingviRateLimitStore = new Map<
    string,
    RateLimitBucket
  >());

function pruneExpiredBuckets(now: number) {
  if (store.size < 500) return;
  for (const [key, bucket] of store.entries()) {
    const active = bucket.timestamps.filter((ts) => now - ts < bucket.windowMs);
    if (active.length === 0) {
      store.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
}

/**
 * Kiểm tra & ghi nhận 1 lượt gọi theo thuật toán cửa sổ trượt (sliding window).
 */
export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): RateLimitResult {
  const now = params.now ?? Date.now();
  pruneExpiredBuckets(now);

  const existing = store.get(params.key);
  const validTimestamps = existing
    ? existing.timestamps.filter((ts) => now - ts < params.windowMs)
    : [];

  if (validTimestamps.length >= params.limit) {
    const oldest = validTimestamps[0];
    const resetAt = oldest + params.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    store.set(params.key, {
      timestamps: validTimestamps,
      windowMs: params.windowMs,
    });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      resetAt,
    };
  }

  validTimestamps.push(now);
  store.set(params.key, {
    timestamps: validTimestamps,
    windowMs: params.windowMs,
  });

  const resetAt = validTimestamps[0] + params.windowMs;
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - validTimestamps.length),
    retryAfterSeconds: 0,
    resetAt,
  };
}

/**
 * Trích xuất IP client an toàn từ các header phổ biến (Vercel / Caddy / Nginx).
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

/**
 * Áp dụng giới hạn theo userId (nghiêm ngặt đúng hạn mức) kết hợp giới hạn theo IP
 * (ngăn spam đa tài khoản từ cùng một IP mà vẫn tránh chặn nhầm Wi-Fi dùng chung ký túc xá).
 */
export function checkUserAndIpRateLimit(params: {
  namespace: string;
  userId: string;
  request: Request;
  limit: number;
  windowMs: number;
  now?: number;
}): RateLimitResult {
  const now = params.now ?? Date.now();
  const userResult = checkRateLimit({
    key: `${params.namespace}:user:${params.userId}`,
    limit: params.limit,
    windowMs: params.windowMs,
    now,
  });

  if (!userResult.allowed) {
    return userResult;
  }

  const ip = getClientIp(params.request);
  if (ip !== "unknown") {
    const ipResult = checkRateLimit({
      key: `${params.namespace}:ip:${ip}`,
      limit: params.limit * 4,
      windowMs: params.windowMs,
      now,
    });
    if (!ipResult.allowed) {
      return ipResult;
    }
  }

  return userResult;
}

/**
 * Dùng trong Unit Test để dọn sạch trạng thái bộ đếm.
 */
export function resetRateLimiter(): void {
  store.clear();
}
