import { describe, expect, it } from "vitest";
import { parseQuickAddText } from "@/src/lib/quick-parse";

const REF_DATE = "2026-04-10"; // Thứ 6, 10/04/2026

describe("parseQuickAddText — Nhập nhanh 1 dòng tiếng Việt", () => {
  it('phân tích chuẩn "4G 90k ngày 12 hàng tháng"', () => {
    const res = parseQuickAddText("4G 90k ngày 12 hàng tháng", REF_DATE);
    expect(res.name).toBe("4G");
    expect(res.amount).toBe(90_000);
    expect(res.hasAmount).toBe(true);
    expect(res.next_due_date).toBe("2026-04-12");
    expect(res.anchor_day).toBe(12);
    expect(res.billing_cycle).toBe("monthly");
    expect(res.item_type).toBe("fixed_bill");
    expect(res.category).toBe("Viễn thông");
    expect(res.split_count).toBe(1);
  });

  it('nhận diện gói Dùng thử & đếm ngày: "Trial CapCut 7 ngày"', () => {
    const res = parseQuickAddText("Trial CapCut 7 ngày", REF_DATE);
    expect(res.name).toBe("CapCut");
    expect(res.isTrial).toBe(true);
    expect(res.item_type).toBe("trial");
    expect(res.next_due_date).toBe("2026-04-17");
    expect(res.remind_before_days).toBe(2);
    expect(res.category).toBe("AI & Công cụ");
  });

  it('nhận diện từ khóa tiếng Việt có dấu: "Dùng thử ChatGPT 14 ngày"', () => {
    const res = parseQuickAddText("Dùng thử ChatGPT 14 ngày", REF_DATE);
    expect(res.name).toBe("ChatGPT");
    expect(res.isTrial).toBe(true);
    expect(res.item_type).toBe("trial");
    expect(res.next_due_date).toBe("2026-04-24");
  });

  it('nhận diện gói Free 1 tháng: "Free Canva 1 tháng"', () => {
    const res = parseQuickAddText("Free Canva 1 tháng", REF_DATE);
    expect(res.name).toBe("Canva");
    expect(res.isTrial).toBe(true);
    expect(res.next_due_date).toBe("2026-05-10");
  });

  it('xử lý tiền dạng 3tr5, mùng 5 đã qua trong tháng & chia 2: "Tiền phòng 3tr5 mùng 5 chia 2"', () => {
    const res = parseQuickAddText("Tiền phòng 3tr5 mùng 5 chia 2", REF_DATE);
    expect(res.name).toBe("Tiền phòng");
    expect(res.amount).toBe(3_500_000);
    expect(res.split_count).toBe(2);
    expect(res.hasSplit).toBe(true);
    // 05/04 đã qua so với 10/04 -> tự nhảy sang 05/05/2026
    expect(res.next_due_date).toBe("2026-05-05");
    expect(res.anchor_day).toBe(5);
    expect(res.category).toBe("Nhà ở");
  });

  it('xử lý tiền dấu chấm hàng nghìn & chia 4 người: "Netflix 260.000 chia 4 người"', () => {
    const res = parseQuickAddText("Netflix 260.000 chia 4 người", REF_DATE);
    expect(res.name).toBe("Netflix");
    expect(res.amount).toBe(260_000);
    expect(res.split_count).toBe(4);
    expect(res.item_type).toBe("subscription");
    expect(res.category).toBe("Giải trí");
  });

  it('xử lý tiền đuôi đ, chia dạng /3 & ngày mai: "Spotify 59000đ /3 ngày mai"', () => {
    const res = parseQuickAddText("Spotify 59000đ /3 ngày mai", REF_DATE);
    expect(res.name).toBe("Spotify");
    expect(res.amount).toBe(59_000);
    expect(res.split_count).toBe(3);
    expect(res.next_due_date).toBe("2026-04-11");
    expect(res.item_type).toBe("subscription");
  });

  it('xử lý tiền 1.5tr, ngày DD/MM & chu kỳ hàng năm: "Bảo hiểm xe 1.5tr 15/06 hàng năm"', () => {
    const res = parseQuickAddText("Bảo hiểm xe 1.5tr 15/06 hàng năm", REF_DATE);
    expect(res.name).toBe("Bảo hiểm xe");
    expect(res.amount).toBe(1_500_000);
    expect(res.next_due_date).toBe("2026-06-15");
    expect(res.billing_cycle).toBe("yearly");
  });

  it('xử lý tiền 2m, chu kỳ 6 tháng & hôm nay: "Gym 2m 6 tháng hôm nay"', () => {
    const res = parseQuickAddText("Gym 2m 6 tháng hôm nay", REF_DATE);
    expect(res.name).toBe("Gym");
    expect(res.amount).toBe(2_000_000);
    expect(res.billing_cycle).toBe("custom_days");
    expect(res.custom_interval_days).toBe(180);
    expect(res.next_due_date).toBe("2026-04-10");
  });

  it('xử lý tiền "3 triệu", "theo quý" & ngày DD/MM đã qua trong năm: "Thuê pin 3 triệu theo quý 15/02"', () => {
    const res = parseQuickAddText(
      "Thuê pin 3 triệu theo quý 15/02",
      REF_DATE
    );
    expect(res.name).toBe("Thuê pin");
    expect(res.amount).toBe(3_000_000);
    expect(res.billing_cycle).toBe("quarterly");
    expect(res.next_due_date).toBe("2027-02-15");
  });
});
