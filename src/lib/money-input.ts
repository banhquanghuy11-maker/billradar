/**
 * Định dạng chuỗi số nguyên VND có dấu chấm ngăn cách hàng nghìn: "32000" -> "32.000".
 */
export function formatVndInputDisplay(
  raw: string,
  allowNegative = false
): string {
  if (!raw) return "";
  const isNegative = allowNegative && raw.startsWith("-");
  const digits = raw.replace(/\D+/g, "");
  if (!digits) return isNegative ? "-" : "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  const formatted = normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Chuẩn hóa chuỗi người dùng nhập/dán thành chuỗi chữ số nguyên thuần.
 */
export function sanitizeVndInput(raw: string, allowNegative = false): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  const isNegative = allowNegative && trimmed.startsWith("-");
  const digits = trimmed.replace(/\D+/g, "");
  if (!digits) return isNegative ? "-" : "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return isNegative ? `-${normalized}` : normalized;
}
