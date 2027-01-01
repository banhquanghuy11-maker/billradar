import { describe, expect, it } from "vitest";
import {
  applyDebtPayment,
  buildPoliteDebtReminder,
  computeDebtSummary,
  DEFAULT_QUICK_PINS,
  normalizeDebtDirection,
} from "@/src/lib/debts";

describe("personal_debts helpers", () => {
  it("tính đúng tổng người khác mượn mình, mình mượn và bỏ qua khoản đã xong", () => {
    const summary = computeDebtSummary([
      { direction: "lent", amount: 250_000, is_settled: false },
      { direction: "lent", amount: 150_000, is_settled: false },
      { direction: "borrowed", amount: 100_000, is_settled: false },
      { direction: "lent", amount: 500_000, is_settled: true },
      { direction: "borrowed", amount: 300_000, is_settled: true },
    ]);

    expect(summary.lentOpenTotal).toBe(400_000);
    expect(summary.lentOpenCount).toBe(2);
    expect(summary.borrowedOpenTotal).toBe(100_000);
    expect(summary.borrowedOpenCount).toBe(1);
    expect(summary.settledCount).toBe(2);
    expect(summary.netBalance).toBe(300_000);
  });

  it("tạo tin nhắn nhắc nhẹ lịch sự kèm lý do và ngày hẹn", () => {
    const msg = buildPoliteDebtReminder({
      personName: "Minh",
      amount: 120_000,
      note: "ăn lẩu tối qua",
      dueDate: "2026-06-20",
    });

    expect(msg).toContain("Minh");
    expect(msg).toContain("120.000");
    expect(msg).toContain("ăn lẩu tối qua");
    expect(msg).toContain("20/06");
  });

  it("chuẩn hóa direction an toàn và có đủ 4 phím ghim mặc định", () => {
    expect(normalizeDebtDirection("borrowed")).toBe("borrowed");
    expect(normalizeDebtDirection("lent")).toBe("lent");
    expect(normalizeDebtDirection("unknown")).toBe("lent");
    expect(DEFAULT_QUICK_PINS).toHaveLength(4);
  });

  it("cộng dồn khoản trả từng phần và chỉ tất toán khi đủ số dư", () => {
    expect(applyDebtPayment(2_000_000, 500_000, 700_000)).toEqual({
      paidAmount: 1_200_000,
      remainingAmount: 800_000,
      isSettled: false,
    });
    expect(applyDebtPayment(2_000_000, 1_500_000, 500_000)).toEqual({
      paidAmount: 2_000_000,
      remainingAmount: 0,
      isSettled: true,
    });
    expect(() => applyDebtPayment(2_000_000, 500_000, 1_500_001)).toThrow(
      "Số tiền phải lớn hơn 0 và không vượt số dư còn lại."
    );
  });
});
