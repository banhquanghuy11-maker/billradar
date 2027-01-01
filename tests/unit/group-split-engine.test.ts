import { describe, expect, it } from "vitest";
import {
  calculateExpenseSplits,
  isGuestParticipantId,
  parseParticipantId,
  simplifyGroupDebts,
  toGuestParticipantId,
  toUserParticipantId,
} from "@/src/lib/group-split-engine";

describe("calculateExpenseSplits", () => {
  it("chia đều có số lẻ (100.000đ / 3 người) vẫn khớp tổng 100.000đ tới từng đồng", () => {
    const res = calculateExpenseSplits({
      totalAmount: 100_000,
      splitMethod: "equal",
      participantUserIds: ["uA", "uB", "uC"],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.splits).toEqual([
        { user_id: "uA", share_amount: 33_334 },
        { user_id: "uB", share_amount: 33_333 },
        { user_id: "uC", share_amount: 33_333 },
      ]);
      const sum = res.splits.reduce((s, r) => s + r.share_amount, 0);
      expect(sum).toBe(100_000);
    }
  });

  it("chia đều chẵn (400.000đ / 4 người) và lọc trùng thành viên", () => {
    const res = calculateExpenseSplits({
      totalAmount: 400_000,
      splitMethod: "equal",
      participantUserIds: ["uA", "uB", "uC", "uD", "uA"],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.splits).toHaveLength(4);
      expect(res.splits.every((s) => s.share_amount === 100_000)).toBe(true);
    }
  });

  it("chia tùy chỉnh hợp lệ khi đủ tổng và báo lỗi rõ khi lệch tổng", () => {
    const okRes = calculateExpenseSplits({
      totalAmount: 250_000,
      splitMethod: "custom",
      customShares: [
        { user_id: "uA", amount: 150_000 },
        { user_id: "uB", amount: 100_000 },
      ],
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.splits).toEqual([
        { user_id: "uA", share_amount: 150_000 },
        { user_id: "uB", share_amount: 100_000 },
      ]);
    }

    const shortRes = calculateExpenseSplits({
      totalAmount: 250_000,
      splitMethod: "custom",
      customShares: [
        { user_id: "uA", amount: 100_000 },
        { user_id: "uB", amount: 100_000 },
      ],
    });
    expect(shortRes.ok).toBe(false);
    if (!shortRes.ok) {
      expect(shortRes.diff).toBe(50_000);
      expect(shortRes.error).toContain("thiếu");
    }

    const overRes = calculateExpenseSplits({
      totalAmount: 250_000,
      splitMethod: "custom",
      customShares: [
        { user_id: "uA", amount: 200_000 },
        { user_id: "uB", amount: 100_000 },
      ],
    });
    expect(overRes.ok).toBe(false);
    if (!overRes.ok) {
      expect(overRes.diff).toBe(-50_000);
      expect(overRes.error).toContain("dư");
    }
  });
});

describe("simplifyGroupDebts", () => {
  it("tự rút gọn nợ chéo: A nợ B 50k, B nợ C 50k → còn đúng 1 lệnh A → C: 50k", () => {
    const res = simplifyGroupDebts({
      memberIds: ["A", "B", "C"],
      expenses: [
        { id: "e1", paid_by: "B", total_amount: 50_000, entry_type: "split_bill" },
        { id: "e2", paid_by: "C", total_amount: 50_000, entry_type: "split_bill" },
      ],
      splits: [
        { expense_id: "e1", user_id: "A", share_amount: 50_000 },
        { expense_id: "e2", user_id: "B", share_amount: 50_000 },
      ],
      settlements: [],
    });

    expect(res.balances).toEqual({
      A: -50_000,
      B: 0,
      C: 50_000,
    });
    expect(res.transfers).toEqual([
      { from_user_id: "A", to_user_id: "C", amount: 50_000 },
    ]);
  });

  it("giảm công nợ chính xác về 0 khi có settlement đã xác nhận (bỏ qua pending/rejected)", () => {
    const res = simplifyGroupDebts({
      memberIds: ["A", "B", "C", "D"],
      expenses: [
        {
          id: "lau",
          paid_by: "A",
          total_amount: 400_000,
          entry_type: "split_bill",
        },
      ],
      splits: [
        { expense_id: "lau", user_id: "A", share_amount: 100_000 },
        { expense_id: "lau", user_id: "B", share_amount: 100_000 },
        { expense_id: "lau", user_id: "C", share_amount: 100_000 },
        { expense_id: "lau", user_id: "D", share_amount: 100_000 },
      ],
      settlements: [
        // B đã trả 100k và được A xác nhận
        { from_user_id: "B", to_user_id: "A", amount: 100_000, status: "confirmed" },
        // C mới bấm đã chuyển (chờ xác nhận) -> chưa trừ nợ
        { from_user_id: "C", to_user_id: "A", amount: 100_000, status: "pending" },
        // D bị báo chưa thấy -> không trừ nợ
        { from_user_id: "D", to_user_id: "A", amount: 100_000, status: "rejected" },
      ],
    });

    expect(res.balances).toEqual({
      A: 200_000,
      B: 0,
      C: -100_000,
      D: -100_000,
    });
    expect(res.transfers).toEqual([
      { from_user_id: "C", to_user_id: "A", amount: 100_000 },
      { from_user_id: "D", to_user_id: "A", amount: 100_000 },
    ]);
  });

  it("chốt sạch về 0 khi tất cả khoản nợ đã được xác nhận và bỏ qua giao dịch Quỹ chung", () => {
    const res = simplifyGroupDebts({
      memberIds: ["A", "B"],
      expenses: [
        { id: "e1", paid_by: "A", total_amount: 100_000, entry_type: "split_bill" },
        { id: "f1", paid_by: "A", total_amount: 500_000, entry_type: "fund_deposit" },
        { id: "f2", paid_by: "B", total_amount: 200_000, entry_type: "fund_spend" },
      ],
      splits: [
        { expense_id: "e1", user_id: "A", share_amount: 50_000 },
        { expense_id: "e1", user_id: "B", share_amount: 50_000 },
      ],
      settlements: [
        { from_user_id: "B", to_user_id: "A", amount: 50_000, status: "confirmed" },
      ],
    });

    expect(res.balances).toEqual({ A: 0, B: 0 });
    expect(res.transfers).toEqual([]);
  });

  it("xử lý chuẩn hỗn hợp thành viên thật (u:...) và thành viên ảo (g:...) kèm tất toán 1 chạm cho khách", () => {
    const uMe = toUserParticipantId("11111111-1111-4111-8111-111111111111");
    const gTuan = toGuestParticipantId("22222222-2222-4222-8222-222222222222");
    const gHai = toGuestParticipantId("33333333-3333-4333-8333-333333333333");

    expect(isGuestParticipantId(uMe)).toBe(false);
    expect(isGuestParticipantId(gTuan)).toBe(true);
    expect(parseParticipantId(uMe)).toMatchObject({
      kind: "user",
      rawId: "11111111-1111-4111-8111-111111111111",
    });
    expect(parseParticipantId(gTuan)).toMatchObject({
      kind: "guest",
      rawId: "22222222-2222-4222-8222-222222222222",
    });

    // Bill 1: Bạn ứng 300k ăn lẩu chia đều 3 người (Bạn + Tuấn + Hải => mỗi người 100k)
    const split1 = calculateExpenseSplits({
      totalAmount: 300_000,
      splitMethod: "equal",
      participantUserIds: [uMe, gTuan, gHai],
    });
    expect(split1.ok).toBe(true);
    if (!split1.ok) return;

    // Bill 2: Khách Tuấn ứng 60k trà đá chia đều 3 người (mỗi người 20k)
    const split2 = calculateExpenseSplits({
      totalAmount: 60_000,
      splitMethod: "equal",
      participantUserIds: [uMe, gTuan, gHai],
    });
    expect(split2.ok).toBe(true);
    if (!split2.ok) return;

    // Trước khi chốt: Bạn +180k, Tuấn -60k, Hải -120k
    const beforeSettle = simplifyGroupDebts({
      memberIds: [uMe, gTuan, gHai],
      expenses: [
        { id: "lau", paid_by: uMe, total_amount: 300_000, entry_type: "split_bill" },
        { id: "trada", paid_by: gTuan, total_amount: 60_000, entry_type: "split_bill" },
      ],
      splits: [
        ...split1.splits.map((s) => ({ expense_id: "lau", ...s })),
        ...split2.splits.map((s) => ({ expense_id: "trada", ...s })),
      ],
      settlements: [],
    });

    expect(beforeSettle.balances[uMe]).toBe(180_000);
    expect(beforeSettle.balances[gTuan]).toBe(-60_000);
    expect(beforeSettle.balances[gHai]).toBe(-120_000);
    expect(beforeSettle.transfers).toEqual([
      { from_user_id: gHai, to_user_id: uMe, amount: 120_000 },
      { from_user_id: gTuan, to_user_id: uMe, amount: 60_000 },
    ]);

    // Bạn bấm 1 chạm "Đánh dấu đã thu" 60k từ Tuấn (auto confirmed) -> chỉ còn Hải nợ 120k
    const afterGuestPaid = simplifyGroupDebts({
      memberIds: [uMe, gTuan, gHai],
      expenses: [
        { id: "lau", paid_by: uMe, total_amount: 300_000, entry_type: "split_bill" },
        { id: "trada", paid_by: gTuan, total_amount: 60_000, entry_type: "split_bill" },
      ],
      splits: [
        ...split1.splits.map((s) => ({ expense_id: "lau", ...s })),
        ...split2.splits.map((s) => ({ expense_id: "trada", ...s })),
      ],
      settlements: [
        { from_user_id: gTuan, to_user_id: uMe, amount: 60_000, status: "confirmed" },
      ],
    });

    expect(afterGuestPaid.balances[gTuan]).toBe(0);
    expect(afterGuestPaid.balances[uMe]).toBe(120_000);
    expect(afterGuestPaid.transfers).toEqual([
      { from_user_id: gHai, to_user_id: uMe, amount: 120_000 },
    ]);
  });
});
