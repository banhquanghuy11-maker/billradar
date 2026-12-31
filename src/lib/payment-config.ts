export interface ProPaymentAccountConfig {
  BANK_ID: string;
  BANK_BIN: string;
  BANK_NAME: string;
  ACCOUNT_NO: string;
  ACCOUNT_NAME: string;
}

const DEFAULT_PAYMENT_CONFIG: ProPaymentAccountConfig = {
  BANK_ID: "VCB",
  BANK_BIN: "970436",
  BANK_NAME: "Vietcombank",
  ACCOUNT_NO: "1025765518",
  ACCOUNT_NAME: "BANH QUANG HUY",
};

/**
 * Cấu hình tài khoản nhận thanh toán TingVí Pro tập trung.
 * Ưu tiên đọc từ biến môi trường nếu có, fallback sẵn thông tin nhận tiền chính thức.
 */
export function getProPaymentConfig(
  env: Record<string, string | undefined> = typeof process !== "undefined"
    ? process.env
    : {}
): ProPaymentAccountConfig {
  return {
    BANK_ID:
      env.PRO_PAYMENT_BANK_ID?.trim() ||
      env.NEXT_PUBLIC_PRO_PAYMENT_BANK_ID?.trim() ||
      DEFAULT_PAYMENT_CONFIG.BANK_ID,
    BANK_BIN:
      env.PRO_PAYMENT_BANK_BIN?.trim() || DEFAULT_PAYMENT_CONFIG.BANK_BIN,
    BANK_NAME:
      env.PRO_PAYMENT_BANK_NAME?.trim() ||
      env.NEXT_PUBLIC_PRO_PAYMENT_BANK_NAME?.trim() ||
      DEFAULT_PAYMENT_CONFIG.BANK_NAME,
    ACCOUNT_NO:
      env.PRO_PAYMENT_ACCOUNT_NO?.trim() ||
      env.NEXT_PUBLIC_PRO_PAYMENT_ACCOUNT_NO?.trim() ||
      DEFAULT_PAYMENT_CONFIG.ACCOUNT_NO,
    ACCOUNT_NAME:
      env.PRO_PAYMENT_ACCOUNT_NAME?.trim() ||
      env.NEXT_PUBLIC_PRO_PAYMENT_ACCOUNT_NAME?.trim() ||
      DEFAULT_PAYMENT_CONFIG.ACCOUNT_NAME,
  };
}

export const PRO_PAYMENT_CONFIG: ProPaymentAccountConfig =
  getProPaymentConfig();

/**
 * Sinh URL ảnh VietQR động chuẩn NAPAS 247 (img.vietqr.io compact2)
 * tự điền sẵn số tiền, nội dung chuyển khoản và tên chủ tài khoản.
 */
export function buildProPaymentVietQRUrl(params: {
  amount: number;
  transferCode: string;
  config?: ProPaymentAccountConfig;
}): string {
  const cfg = params.config ?? getProPaymentConfig();
  const safeAmount = Math.max(0, Math.round(params.amount));
  const encodedInfo = encodeURIComponent(params.transferCode.trim());
  const encodedName = encodeURIComponent(cfg.ACCOUNT_NAME.trim());

  return `https://img.vietqr.io/image/${cfg.BANK_ID}-${cfg.ACCOUNT_NO}-compact2.png?amount=${safeAmount}&addInfo=${encodedInfo}&accountName=${encodedName}`;
}

const TRANSFER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Sinh mã nội dung chuyển khoản ngắn gọn không dấu (VD: "TINGVI PRO 8K4P2M").
 */
export function generateProTransferCode(suffixLength = 6): string {
  const bytes = new Uint8Array(suffixLength);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < suffixLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let suffix = "";
  for (let i = 0; i < suffixLength; i += 1) {
    suffix += TRANSFER_CODE_ALPHABET[bytes[i] % TRANSFER_CODE_ALPHABET.length];
  }
  return `TINGVI PRO ${suffix}`;
}
