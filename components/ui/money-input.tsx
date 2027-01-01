"use client";

import * as React from "react";
import {
  formatVndInputDisplay,
  sanitizeVndInput,
} from "@/src/lib/money-input";
import { Input } from "@/components/ui/input";

export { formatVndInputDisplay, sanitizeVndInput };

export interface MoneyInputProps
  extends Omit<
    React.ComponentProps<"input">,
    "type" | "value" | "onChange" | "min" | "step" | "inputMode"
  > {
  /** Chuỗi chữ số thuần (VD: "32000", "" hoặc "0") */
  value: string;
  /** Callback nhận chuỗi chữ số thuần đã loại bỏ ký tự không phải số (VD: "32000") */
  onValueChange: (digits: string) => void;
  /** Cho phép dấu trừ ở đầu (dùng cho số dư ví có thể âm) */
  allowNegative?: boolean;
}

/**
 * Ô nhập tiền VNĐ chuyên dụng cho Mobile & Desktop:
 * - Dùng `type="text"` + `inputMode="numeric"` để không bao giờ dính lỗi HTML5 `stepMismatch` (VD: 31001/32001).
 * - Hiển thị đẹp dạng `32.000`, `159.000`, `5.000.000` khi gõ hoặc dán.
 */
export function MoneyInput({
  value,
  onValueChange,
  allowNegative = false,
  ...props
}: MoneyInputProps) {
  const displayValue = React.useMemo(
    () => formatVndInputDisplay(value, allowNegative),
    [value, allowNegative]
  );

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const cleaned = sanitizeVndInput(e.target.value, allowNegative);
    onValueChange(cleaned);
  }

  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={displayValue}
      onChange={handleChange}
      {...props}
    />
  );
}
