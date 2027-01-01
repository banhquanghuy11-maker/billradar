import { describe, expect, it } from "vitest";
import { parseQuickTransaction } from "@/src/lib/tx-quick-parse";
import { calculateDailyAllowance } from "@/src/lib/wallets";

describe("parseQuickTransaction (Ghi chi tiêu / thu nhập 3 giây)", () => {
  it("nhận diện đúng ăn uống & đơn vị k", () => {
    expect(parseQuickTransaction("cơm tấm 40k")).toEqual({
      type: "expense",
      amount: 40_000,
      category: "food",
      note: "Cơm tấm",
    });
  });

  it("nhận diện đúng di chuyển", () => {
    expect(parseQuickTransaction("đổ xăng 50k")).toEqual({
      type: "expense",
      amount: 50_000,
      category: "transport",
      note: "Đổ xăng",
    });
  });

  it("nhận diện đúng ăn vặt", () => {
    expect(parseQuickTransaction("trà sữa 35k")).toEqual({
      type: "expense",
      amount: 35_000,
      category: "snack",
      note: "Trà sữa",
    });
  });

  it("phân biệt Thu nhập qua dấu + và từ khóa lương / thu", () => {
    expect(parseQuickTransaction("+500k lương")).toEqual({
      type: "income",
      amount: 500_000,
      category: "salary",
      note: "Lương",
    });

    expect(parseQuickTransaction("thu 2tr")).toEqual({
      type: "income",
      amount: 2_000_000,
      category: "other_income",
      note: "",
    });

    expect(parseQuickTransaction("mẹ cho 1tr5")).toEqual({
      type: "income",
      amount: 1_500_000,
      category: "bonus",
      note: "Mẹ cho",
    });
  });

  it("nhận diện mua sắm và hỗ trợ các đuôi tr, m, đ, d", () => {
    expect(parseQuickTransaction("mua áo shopee 1tr5")).toEqual({
      type: "expense",
      amount: 1_500_000,
      category: "shopping",
      note: "Mua áo shopee",
    });

    expect(parseQuickTransaction("mua quà sinh nhật 250.000đ")).toEqual({
      type: "expense",
      amount: 250_000,
      category: "shopping",
      note: "Mua quà sinh nhật",
    });

    expect(parseQuickTransaction("1.5m tiền phòng trọ")).toEqual({
      type: "expense",
      amount: 1_500_000,
      category: "home",
      note: "Tiền phòng trọ",
    });

    expect(parseQuickTransaction("25000d gửi xe")).toEqual({
      type: "expense",
      amount: 25_000,
      category: "transport",
      note: "Gửi xe",
    });
  });

  it("nhận diện chuẩn số tiền bằng giọng nói tiếng Việt tự nhiên", () => {
    expect(parseQuickTransaction("trà sữa 35 nghìn")).toEqual({
      type: "expense",
      amount: 35_000,
      category: "snack",
      note: "Trà sữa",
    });

    expect(parseQuickTransaction("trà sữa ba mươi lăm nghìn")).toEqual({
      type: "expense",
      amount: 35_000,
      category: "snack",
      note: "Trà sữa",
    });

    expect(parseQuickTransaction("đổ xăng năm mươi cành")).toEqual({
      type: "expense",
      amount: 50_000,
      category: "transport",
      note: "Đổ xăng",
    });

    expect(parseQuickTransaction("cơm tấm bốn mươi ngàn")).toEqual({
      type: "expense",
      amount: 40_000,
      category: "food",
      note: "Cơm tấm",
    });

    expect(parseQuickTransaction("mua áo trăm rưỡi")).toEqual({
      type: "expense",
      amount: 150_000,
      category: "shopping",
      note: "Mua áo",
    });

    expect(parseQuickTransaction("lương hai triệu rưỡi")).toEqual({
      type: "income",
      amount: 2_500_000,
      category: "salary",
      note: "Lương",
    });

    expect(parseQuickTransaction("thu triệu rưỡi")).toEqual({
      type: "income",
      amount: 1_500_000,
      category: "other_income",
      note: "",
    });

    expect(parseQuickTransaction("cà phê hai lăm cành")).toEqual({
      type: "expense",
      amount: 25_000,
      category: "snack",
      note: "Cà phê",
    });

    expect(parseQuickTransaction("ăn sáng năm chục")).toEqual({
      type: "expense",
      amount: 50_000,
      category: "food",
      note: "Ăn sáng",
    });
  });

  it("trả về giá trị mặc định an toàn khi chuỗi rỗng", () => {
    expect(parseQuickTransaction("   ")).toEqual({
      type: "expense",
      amount: null,
      category: "other",
      note: "",
    });
  });
});

describe("calculateDailyAllowance (Hôm nay được tiêu)", () => {
  it("tính đúng số tiền được tiêu mỗi ngày còn lại trong tháng", () => {
    const res = calculateDailyAllowance({
      monthlyBudget: 6_000_000,
      recurringMonthlyTotal: 2_000_000,
      dailyExpenseThisMonth: 1_000_000,
      todayISO: "2027-01-16", // Tháng 1 có 31 ngày -> còn 16 ngày (tính cả ngày 16)
    });

    expect(res.daysRemaining).toBe(16);
    expect(res.remainingBudget).toBe(3_000_000);
    expect(res.dailyAmount).toBe(187_000); // floor(3_000_000 / 16 = 187_500 -> 187_000)
    expect(res.isOverBudget).toBe(false);
    expect(res.mood).toBe("happy");
  });

  it("trả về 0đ và trạng thái báo động khi đã vượt ngân sách", () => {
    const res = calculateDailyAllowance({
      monthlyBudget: 4_000_000,
      recurringMonthlyTotal: 2_500_000,
      dailyExpenseThisMonth: 1_800_000,
      todayISO: "2027-01-20",
    });

    expect(res.dailyAmount).toBe(0);
    expect(res.isOverBudget).toBe(true);
    expect(res.mood).toBe("alarm");
  });

  it("xử lý chuẩn ngày cuối tháng (không chia cho 0)", () => {
    const res = calculateDailyAllowance({
      monthlyBudget: 5_000_000,
      recurringMonthlyTotal: 3_000_000,
      dailyExpenseThisMonth: 1_500_000,
      todayISO: "2027-01-31",
    });

    expect(res.daysRemaining).toBe(1);
    expect(res.dailyAmount).toBe(500_000);
    expect(res.mood).toBe("alarm"); // đã dùng 90% ngân sách
  });
});
