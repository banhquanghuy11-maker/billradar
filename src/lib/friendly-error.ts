export const DEFAULT_FRIENDLY_ERROR =
  "Chưa tải được dữ liệu, bạn thử lại giúp mình nhé.";

export const NETWORK_FRIENDLY_ERROR =
  "Không có kết nối mạng. Kiểm tra lại Wi-Fi/4G rồi thử lại nhé.";

export const AUTH_FRIENDLY_ERROR =
  "Phiên đăng nhập đã hết hạn. Bạn đăng nhập lại giúp TingVí nhé.";

const VIETNAMESE_DIACRITIC_RE =
  /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i;

const NETWORK_ERROR_RE =
  /(failed to fetch|fetcherror|fetch failed|networkerror|network error|network request failed|load failed|err_network|err_internet_disconnected|err_connection_|econnrefused|econnreset|enotfound|etimedout|socket hang up|aborterror|the user aborted a request|timed out|request timeout)/i;

const AUTH_ERROR_RE =
  /(\bjwt\b|\bjwserror\b|\bjwsinvalid\w*\b|\bpgrst301\b|bad_jwt|invalid_grant|invalid claim|token (is )?expired|refresh[_ ]token|auth session missing|session[_ ]not[_ ]found|session expired|not authenticated|unauthenticated|unauthorized|^401(\b|:|$)|\b(http|status|code|error)\s*[:=]?\s*401\b)/i;

const TECHNICAL_ERROR_RE =
  /(permission denied|row-level security|\brls\b|relation\s+["'`]?[\w.-]+["'`]?\s+does not exist|does not exist|column\s+["'`]?[\w.-]+["'`]?|schema cache|\bpgrst\d*\b|\bsqlstate\b|violates\s+(foreign key|unique|check|not-null|row-level)|violates|duplicate key|syntax error|invalid input syntax|null value in column|foreign key constraint|unique constraint|check constraint|supabase|postgrest|postgres|postgresql|service_role|\bgrant\s+|internal server error|bad gateway|service unavailable|gateway timeout|^50[0234](\b|:|$)|\b(http|status|code|error)\s*[:=]?\s*50[0234]\b|\b50[0234]\s+(internal|bad gateway|service unavailable|gateway timeout|server error|error)\b|unexpected token|unexpected end of json|is not valid json|json\.parse|cannot read propert|is not a function|is not defined|\b(typeerror|referenceerror|rangeerror|syntaxerror)\b|\b(eaddrinuse|eacces|enoent)\b|\b(42501|42p01|23505|23503|22p02|28p01)\b|invalid input:\s*expected|expected (string|number|boolean|object|array))/i;

/**
 * Chuỗi có ít nhất 3 từ tiếng Anh thuần ASCII liên tiếp sau dấu ":" (thường là lỗi ghép
 * dạng `"Không thể tải: something went wrong"`).
 */
const EMBEDDED_ENGLISH_SUFFIX_RE =
  /:\s*(?:\[[A-Z0-9_-]+\]\s*)?[A-Za-z][A-Za-z0-9_-]*(?:\s+[A-Za-z][A-Za-z0-9_-]*){2,}/;

interface ErrorLikeObject {
  message?: unknown;
  error?: unknown;
  details?: unknown;
  code?: unknown;
  status?: unknown;
  statusCode?: unknown;
  name?: unknown;
}

function extractErrorDetails(error: unknown): {
  rawMessage: string;
  code: string;
  status: number | null;
  name: string;
} {
  if (typeof error === "string") {
    return { rawMessage: error.trim(), code: "", status: null, name: "" };
  }

  if (error instanceof Error) {
    const extra = error as Error & ErrorLikeObject;
    const statusCandidate =
      typeof extra.status === "number"
        ? extra.status
        : typeof extra.statusCode === "number"
          ? extra.statusCode
          : null;
    return {
      rawMessage: (error.message || "").trim(),
      code: typeof extra.code === "string" ? extra.code.trim() : "",
      status: statusCandidate,
      name: (error.name || "").trim(),
    };
  }

  if (error && typeof error === "object") {
    const obj = error as ErrorLikeObject;
    const msgCandidate =
      typeof obj.message === "string" && obj.message.trim()
        ? obj.message.trim()
        : typeof obj.error === "string" && obj.error.trim()
          ? obj.error.trim()
          : typeof obj.details === "string" && obj.details.trim()
            ? obj.details.trim()
            : "";
    const code = typeof obj.code === "string" ? obj.code.trim() : "";
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    const status =
      typeof obj.status === "number"
        ? obj.status
        : typeof obj.statusCode === "number"
          ? obj.statusCode
          : null;
    return { rawMessage: msgCandidate, code, status, name };
  }

  return { rawMessage: "", code: "", status: null, name: "" };
}

/**
 * Chuyển mọi lỗi kỹ thuật (Postgres, PostgREST, Supabase, Fetch, JWT, HTTP 5xx,
 * Zod tiếng Anh...) thành thông báo tiếng Việt thân thiện, tuyệt đối không để lộ
 * chuỗi lỗi tiếng Anh/SQL ra giao diện người dùng.
 */
export function toFriendlyErrorMessage(
  error: unknown,
  fallback: string = DEFAULT_FRIENDLY_ERROR
): string {
  const safeFallback =
    typeof fallback === "string" && fallback.trim().length > 0
      ? fallback.trim()
      : DEFAULT_FRIENDLY_ERROR;

  if (error == null) return safeFallback;

  const { rawMessage, code, status, name } = extractErrorDetails(error);
  const combined = [name, code, rawMessage].filter(Boolean).join(" ").trim();

  if (combined && NETWORK_ERROR_RE.test(combined)) {
    return NETWORK_FRIENDLY_ERROR;
  }

  if (status === 401 || (combined && AUTH_ERROR_RE.test(combined))) {
    return AUTH_FRIENDLY_ERROR;
  }

  if (!rawMessage) {
    return safeFallback;
  }

  if (
    TECHNICAL_ERROR_RE.test(combined) ||
    EMBEDDED_ENGLISH_SUFFIX_RE.test(rawMessage)
  ) {
    return safeFallback;
  }

  // Nếu chuỗi không có dấu tiếng Việt và có chữ cái Latin (lỗi tiếng Anh hoặc mã kỹ thuật)
  // thì ẩn đi bằng fallback tiếng Việt thân thiện.
  if (!VIETNAMESE_DIACRITIC_RE.test(rawMessage) && /[A-Za-z]/.test(rawMessage)) {
    return safeFallback;
  }

  if (status !== null && status >= 500 && !VIETNAMESE_DIACRITIC_RE.test(rawMessage)) {
    return safeFallback;
  }

  return rawMessage;
}
