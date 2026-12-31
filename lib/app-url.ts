const FALLBACK_LOCAL_URL = "http://localhost:3000";

/**
 * Kiểm tra xem một URL/hostname có trỏ về máy cục bộ (localhost / 127.0.0.1 / ::1) hay không.
 */
export function isLocalhostUrl(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return false;
  return /^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$|\?|#)/i.test(
    trimmed
  );
}

/**
 * Chuẩn hóa URL ứng dụng:
 * - Trim khoảng trắng thừa
 * - Bỏ toàn bộ dấu `/` dư ở cuối
 * - Tự thêm `https://` nếu thiếu protocol (trừ `localhost`/`127.0.0.1` giữ `http://`)
 * - Nâng cấp `http://` -> `https://` cho domain thật (không phải localhost)
 * Trả về `null` nếu chuỗi rỗng hoặc không phải URL hợp lệ.
 */
export function normalizeAppUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isLocal = isLocalhostUrl(trimmed);
  let withProtocol: string;

  if (/^https?:\/\//i.test(trimmed)) {
    withProtocol = isLocal
      ? trimmed
      : trimmed.replace(/^http:\/\//i, "https://");
  } else {
    withProtocol = isLocal ? `http://${trimmed}` : `https://${trimmed}`;
  }

  const stripped = withProtocol.replace(/\/+$/, "");

  try {
    const parsed = new URL(stripped);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return stripped;
  } catch {
    return null;
  }
}

/**
 * Xác định URL gốc dùng cho nút "Mở TingVí" trong email nhắc hạn & link mở app từ thông báo.
 *
 * Thứ tự ưu tiên chuẩn:
 * 1. EMAIL_BASE_URL (biến riêng cho email, giúp test local vẫn gửi link web thật mà không ảnh hưởng OAuth localhost)
 * 2. NEXT_PUBLIC_SITE_URL (bỏ qua nếu chứa localhost / 127.0.0.1 khi chạy trên Vercel)
 * 3. NEXT_PUBLIC_APP_URL (bỏ qua nếu chứa localhost / 127.0.0.1 khi chạy trên Vercel)
 * 4. VERCEL_PROJECT_PRODUCTION_URL (tự thêm https://)
 * 5. VERCEL_URL (tự thêm https://)
 * 6. Fallback cuối cùng: http://localhost:3000
 *
 * Tuyệt đối không đọc req.nextUrl.origin hay header origin.
 */
export function getEmailAppUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const hasVercelProd = Boolean(env.VERCEL_PROJECT_PRODUCTION_URL?.trim());
  const isOnVercel = Boolean(
    hasVercelProd || env.VERCEL_URL?.trim() || env.VERCEL?.trim()
  );

  // 1. EMAIL_BASE_URL luôn được ưu tiên cao nhất
  const emailBase = normalizeAppUrl(env.EMAIL_BASE_URL);
  if (emailBase) {
    return emailBase;
  }

  // 2. NEXT_PUBLIC_SITE_URL (bỏ qua localhost/127.0.0.1 khi có VERCEL_PROJECT_PRODUCTION_URL hoặc chạy trên Vercel)
  const siteRaw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteRaw && !(isOnVercel && isLocalhostUrl(siteRaw))) {
    const normalized = normalizeAppUrl(siteRaw);
    if (normalized) return normalized;
  }

  // 3. NEXT_PUBLIC_APP_URL (tương tự, bỏ qua localhost/127.0.0.1 khi chạy trên Vercel)
  const appRaw = env.NEXT_PUBLIC_APP_URL?.trim();
  if (appRaw && !(isOnVercel && isLocalhostUrl(appRaw))) {
    const normalized = normalizeAppUrl(appRaw);
    if (normalized) return normalized;
  }

  // 4. VERCEL_PROJECT_PRODUCTION_URL (Vercel không kèm protocol -> tự thêm https://)
  const vercelProd = normalizeAppUrl(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (vercelProd) {
    return vercelProd;
  }

  // 5. VERCEL_URL (preview / deployment URL -> tự thêm https://)
  const vercelUrl = normalizeAppUrl(env.VERCEL_URL);
  if (vercelUrl) {
    return vercelUrl;
  }

  // 6. Fallback cuối cùng khi chạy thuần local không cấu hình biến nào
  return FALLBACK_LOCAL_URL;
}

/**
 * Xác định URL gốc dùng cho Metadata / Open Graph (ưu tiên domain site, bỏ qua localhost trên Vercel).
 */
export function getSiteMetadataUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const isOnVercel = Boolean(
    env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
      env.VERCEL_URL?.trim() ||
      env.VERCEL?.trim()
  );

  const siteRaw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteRaw && !(isOnVercel && isLocalhostUrl(siteRaw))) {
    const normalized = normalizeAppUrl(siteRaw);
    if (normalized) return normalized;
  }

  const vercelProd = normalizeAppUrl(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (vercelProd) return vercelProd;

  const vercelUrl = normalizeAppUrl(env.VERCEL_URL);
  if (vercelUrl) return vercelUrl;

  const appRaw = env.NEXT_PUBLIC_APP_URL?.trim();
  if (appRaw && !(isOnVercel && isLocalhostUrl(appRaw))) {
    const normalized = normalizeAppUrl(appRaw);
    if (normalized) return normalized;
  }

  return FALLBACK_LOCAL_URL;
}
