import { describe, expect, it } from "vitest";
import {
  formatVndInputDisplay,
  sanitizeVndInput,
} from "@/src/lib/money-input";

describe("MoneyInput VND helpers", () => {
  it("chuẩn hóa mọi số nguyên dương không giới hạn bội số", () => {
    expect(sanitizeVndInput("32000")).toBe("32000");
    expect(sanitizeVndInput("32.000")).toBe("32000");
    expect(sanitizeVndInput("159000")).toBe("159000");
    expect(sanitizeVndInput("15500")).toBe("15500");
    expect(sanitizeVndInput("2000")).toBe("2000");
    expect(sanitizeVndInput("00032000")).toBe("32000");
    expect(sanitizeVndInput("0")).toBe("0");
    expect(sanitizeVndInput("abc15.500đ")).toBe("15500");
  });

  it("hiển thị đẹp dạng phân tách hàng nghìn bằng dấu chấm", () => {
    expect(formatVndInputDisplay("32000")).toBe("32.000");
    expect(formatVndInputDisplay("159000")).toBe("159.000");
    expect(formatVndInputDisplay("15500")).toBe("15.500");
    expect(formatVndInputDisplay("2000")).toBe("2.000");
    expect(formatVndInputDisplay("5000000")).toBe("5.000.000");
    expect(formatVndInputDisplay("-50000", true)).toBe("-50.000");
    expect(formatVndInputDisplay("")).toBe("");
  });
});
