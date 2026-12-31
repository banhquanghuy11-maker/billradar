export interface ParsedVcbNotification {
  amount: number | null;
  transferCode: string | null;
  codeSuffix: string | null;
  rawText: string;
}

function parseAmountDigits(raw: string): number | null {
  const digits = raw.replace(/[.,\s]/g, "");
  if (!/^\d{3,11}$/.test(digits)) return null;
  const value = Number(digits);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

/**
 * Phân tích tin nhắn biến động số dư Vietcombank (hoặc thông báo ngân hàng VN)
 * để trích xuất số tiền ghi có (+) và mã chuyển khoản TingVí Pro (VD: TINGVI PRO 8K4P2M).
 */
export function parseVcbNotificationText(rawText: string): ParsedVcbNotification {
  const text = rawText.trim();
  if (!text) {
    return {
      amount: null,
      transferCode: null,
      codeSuffix: null,
      rawText: "",
    };
  }

  // 1. Trích số tiền ghi có (ưu tiên dấu "+" trước số tiền như "+10,000VND" / "+5.000 VND")
  let amount: number | null = null;
  const plusMatch = text.match(
    /(?:\+\s*|cong\s+|nhan\s+(?:duoc\s+)?|so\s+tien\s*:?\s*)(\d{1,3}(?:[.,]\d{3})+|\d{4,9})\s*(?:vnd|vnđ|đ|d\b)?/i
  );
  if (plusMatch?.[1]) {
    amount = parseAmountDigits(plusMatch[1]);
  }

  // Fallback: tìm số có định dạng hàng nghìn kèm đơn vị tiền (bỏ qua nếu đi sau "SD " là số dư)
  if (amount === null) {
    const currencyMatches = text.matchAll(
      /(?<!SD\s)(?<!so\s+du\s)(\d{1,3}(?:[.,]\d{3})+)\s*(?:vnd|vnđ|đ)/gi
    );
    for (const m of currencyMatches) {
      if (m[1]) {
        const parsed = parseAmountDigits(m[1]);
        if (parsed !== null) {
          amount = parsed;
          break;
        }
      }
    }
  }

  // 2. Trích mã nội dung chuyển khoản TingVí Pro (chịu được ngân hàng bỏ dấu cách hoặc đổi ký tự nối)
  const codeMatch =
    text.match(/TINGVI[\s._-]*PRO[\s._-]*([A-Z0-9]{4,10})/i) ??
    text.match(/TV[\s._-]*PRO[\s._-]*([A-Z0-9]{4,10})/i);

  const codeSuffix = codeMatch?.[1] ? codeMatch[1].toUpperCase() : null;
  const transferCode = codeSuffix ? `TINGVI PRO ${codeSuffix}` : null;

  return {
    amount,
    transferCode,
    codeSuffix,
    rawText: text,
  };
}

/**
 * Chuẩn hóa chuỗi mã chuyển khoản về dạng chữ hoa bỏ khoảng trắng để so khớp linh hoạt.
 */
export function normalizeTransferCodeKey(code: string | null | undefined): string {
  if (!code) return "";
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
