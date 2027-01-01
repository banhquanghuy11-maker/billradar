import { describe, expect, it } from "vitest";
import { parseSmartInput } from "@/src/lib/smart-expense-parser";

describe("parseSmartInput (gõ 1 dòng / giọng nói nhiều khoản)", () => {
  it("tách đúng nhiều khoản chi viết liền không dấu phẩy", () => {
    const items = parseSmartInput("cơm sườn 35k trà đá 5k gửi xe 5k");
    expect(items).toHaveLength(3);

    expect(items[0]).toMatchObject({
      title: "Cơm sườn",
      amount: 35_000,
      type: "expense",
      category: "food",
    });
    expect(items[1]).toMatchObject({
      title: "Trà đá",
      amount: 5_000,
      type: "expense",
      category: "snack",
    });
    expect(items[2]).toMatchObject({
      title: "Gửi xe",
      amount: 5_000,
      type: "expense",
      category: "transport",
    });
  });

  it("hiểu đúng tiền lóng tiếng Việt (nghìn, cành, xị, lít, củ, triệu rưỡi, chục)", () => {
    const items1 = parseSmartInput(
      "đổ xăng 60 nghìn, cà phê 25 cành và mua đồ 120k"
    );
    expect(items1).toHaveLength(3);
    expect(items1[0]).toMatchObject({
      amount: 60_000,
      type: "expense",
      category: "transport",
    });
    expect(items1[1]).toMatchObject({
      amount: 25_000,
      type: "expense",
      category: "snack",
    });
    expect(items1[2]).toMatchObject({
      amount: 120_000,
      type: "expense",
      category: "shopping",
    });

    const items2 = parseSmartInput("mua giày 2 xị, ăn trưa 1 lít");
    expect(items2).toHaveLength(2);
    expect(items2[0]).toMatchObject({
      amount: 200_000,
      category: "shopping",
    });
    expect(items2[1]).toMatchObject({
      amount: 100_000,
      category: "food",
    });

    const items3 = parseSmartInput("tiền phòng 2 triệu rưỡi, 5 chục tiền rác");
    expect(items3).toHaveLength(2);
    expect(items3[0]).toMatchObject({
      amount: 2_500_000,
      category: "home",
    });
    expect(items3[1]).toMatchObject({
      amount: 50_000,
      category: "home",
    });
  });

  it("nhận diện đúng dạng đặt số tiền trước (1tr2, 1,5tr)", () => {
    const items = parseSmartInput("1tr2 tiền phòng, 1,5tr mua sách");
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      title: "Tiền phòng",
      amount: 1_200_000,
      type: "expense",
      category: "home",
    });
    expect(items[1]).toMatchObject({
      title: "Mua sách",
      amount: 1_500_000,
      type: "expense",
      category: "shopping",
    });
  });

  it("tách đúng các khoản thu nhập (làm thêm, mẹ gửi)", () => {
    const items = parseSmartInput("nhận làm thêm 300k, mẹ gửi 1tr5");
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      amount: 300_000,
      type: "income",
      category: "salary",
    });
    expect(items[1]).toMatchObject({
      amount: 1_500_000,
      type: "income",
      category: "bonus",
    });
  });

  it("không nhận nhầm '4g' hay '5g' thành số tiền", () => {
    const items = parseSmartInput("4g 90k wifi 100k");
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      title: "4g",
      amount: 90_000,
      type: "expense",
      category: "home",
    });
    expect(items[1]).toMatchObject({
      title: "Wifi",
      amount: 100_000,
      type: "expense",
      category: "home",
    });
  });

  it("trả về mảng rỗng khi câu không chứa số tiền hợp lệ", () => {
    expect(parseSmartInput("")).toEqual([]);
    expect(parseSmartInput("hôm nay đi học vui lắm")).toEqual([]);
  });
});
