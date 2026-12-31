import { describe, expect, it } from "vitest";
import {
  createRecurringItemSchema,
  updateRecurringItemSchema,
} from "@/src/lib/validators";

describe("validators: chuẩn hóa các trường tùy chọn để trống thành null/undefined", () => {
  it("chuyển cancel_url, payment_source, notes, custom_interval_days rỗng về null khi tạo mới", () => {
    const parsed = createRecurringItemSchema.safeParse({
      name: "Tiền phòng trọ",
      category: "Nhà ở",
      item_type: "fixed_bill",
      amount: 3000000,
      billing_cycle: "monthly",
      next_due_date: "2026-04-05",
      custom_interval_days: "",
      anchor_day: "",
      remind_before_days: "",
      payment_source: "   ",
      cancel_url: "",
      notes: "   ",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.custom_interval_days).toBeNull();
    expect(parsed.data.payment_source).toBeNull();
    expect(parsed.data.cancel_url).toBeNull();
    expect(parsed.data.notes).toBeNull();
    expect(parsed.data.anchor_day).toBeUndefined();
    expect(parsed.data.remind_before_days).toBe(3);
  });

  it("từ chối cancel_url sai định dạng nhưng chấp nhận URL http/https hợp lệ", () => {
    const invalid = createRecurringItemSchema.safeParse({
      name: "ChatGPT Trial",
      category: "Học tập",
      item_type: "trial",
      amount: 500000,
      billing_cycle: "monthly",
      next_due_date: "2026-04-10",
      cancel_url: "not-a-url",
    });
    expect(invalid.success).toBe(false);

    const valid = createRecurringItemSchema.safeParse({
      name: "ChatGPT Trial",
      category: "Học tập",
      item_type: "trial",
      amount: 500000,
      billing_cycle: "monthly",
      next_due_date: "2026-04-10",
      cancel_url: "https://chatgpt.com/#settings/Subscription",
    });
    expect(valid.success).toBe(true);
  });

  it("giữ nguyên undefined cho trường không gửi lên và đổi chuỗi rỗng thành null khi PATCH", () => {
    const parsed = updateRecurringItemSchema.safeParse({
      payment_source: "",
      cancel_url: "  ",
      notes: "",
      custom_interval_days: "   ",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.payment_source).toBeNull();
    expect(parsed.data.cancel_url).toBeNull();
    expect(parsed.data.notes).toBeNull();
    expect(parsed.data.custom_interval_days).toBeNull();
    expect(parsed.data.name).toBeUndefined();
  });
});
