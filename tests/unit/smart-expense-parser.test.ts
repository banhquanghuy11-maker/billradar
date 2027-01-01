import { describe, expect, it } from "vitest";
import { mergeSpeechTranscriptParts } from "@/src/hooks/use-voice-input";
import {
  normalizeVietnameseVoiceText,
  parseSmartInput,
} from "@/src/lib/smart-expense-parser";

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

  it("hiểu chuẩn các câu nói đời thường từ Mic tiếng Việt", () => {
    expect(parseSmartInput("cơm 35 ca")).toMatchObject([
      { title: "Cơm", amount: 35_000, type: "expense", category: "food" },
    ]);

    expect(parseSmartInput("đổ xăng năm chục")).toMatchObject([
      { title: "Đổ xăng", amount: 50_000, type: "expense", category: "transport" },
    ]);

    expect(parseSmartInput("trà sữa hai lăm nghìn")).toMatchObject([
      { title: "Trà sữa", amount: 25_000, type: "expense", category: "snack" },
    ]);

    expect(parseSmartInput("mua áo một trăm rưỡi")).toMatchObject([
      { title: "Mua áo", amount: 150_000, type: "expense", category: "shopping" },
    ]);

    expect(parseSmartInput("tiền nhà hai triệu rưỡi")).toMatchObject([
      { title: "Tiền nhà", amount: 2_500_000, type: "expense", category: "home" },
    ]);
  });

  it("tách đúng nhiều khoản nói liền có dấu chấm câu và số tách khoảng trắng từ Mic", () => {
    const items = parseSmartInput(
      "Cơm 35 ca. Đổ xăng năm chục, trà sữa 25 000."
    );
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ amount: 35_000, category: "food" });
    expect(items[1]).toMatchObject({ amount: 50_000, category: "transport" });
    expect(items[2]).toMatchObject({ amount: 25_000, category: "snack" });
  });

  it("không làm hỏng từ 'ba' trong tên khoản hay thu nhập 'ba cho'", () => {
    expect(parseSmartInput("ba cho 500k")).toMatchObject([
      { title: "Ba cho", amount: 500_000, type: "income", category: "bonus" },
    ]);
    expect(parseSmartInput("cơm ba rọi 45 ca.")).toMatchObject([
      { title: "Cơm ba rọi", amount: 45_000, type: "expense", category: "food" },
    ]);
  });
});

describe("normalizeVietnameseVoiceText", () => {
  it("chuẩn hóa số đếm và đơn vị tiền nói thông dụng", () => {
    expect(normalizeVietnameseVoiceText("một trăm rưỡi")).toBe("150k");
    expect(normalizeVietnameseVoiceText("trăm rưỡi")).toBe("150k");
    expect(normalizeVietnameseVoiceText("hai trăm rưỡi")).toBe("250k");
    expect(normalizeVietnameseVoiceText("năm chục")).toBe("50k");
    expect(normalizeVietnameseVoiceText("5 chục")).toBe("50k");
    expect(normalizeVietnameseVoiceText("ba chục")).toBe("30k");
    expect(normalizeVietnameseVoiceText("hai chục")).toBe("20k");
    expect(normalizeVietnameseVoiceText("ba lăm")).toBe("35");
    expect(normalizeVietnameseVoiceText("ba mươi lăm")).toBe("35");
    expect(normalizeVietnameseVoiceText("hai lăm")).toBe("25");
    expect(normalizeVietnameseVoiceText("hai mươi lăm")).toBe("25");
    expect(normalizeVietnameseVoiceText("mười lăm")).toBe("15");
    expect(normalizeVietnameseVoiceText("một triệu rưỡi")).toBe("1500k");
    expect(normalizeVietnameseVoiceText("triệu rưỡi")).toBe("1500k");
    expect(normalizeVietnameseVoiceText("cơm 35 ca")).toBe("cơm 35k");
    expect(normalizeVietnameseVoiceText("trà sữa 25 nghìn")).toBe("trà sữa 25k");
    expect(normalizeVietnameseVoiceText("2 xị")).toBe("200k");
    expect(normalizeVietnameseVoiceText("3 củ")).toBe("3tr");
    expect(normalizeVietnameseVoiceText("cơm 35 000")).toBe("cơm 35000");
    expect(normalizeVietnameseVoiceText("cơm 35k.")).toBe("cơm 35k");
  });
});

describe("mergeSpeechTranscriptParts (chống lặp chữ Web Speech API Mobile)", () => {
  it("không lặp chữ khi Chrome Android trả về các kết quả cộng dồn hoặc trùng lặp", () => {
    expect(mergeSpeechTranscriptParts(["cơm", "cơm 35k"])).toBe("cơm 35k");
    expect(mergeSpeechTranscriptParts(["cơm 35k", "cơm 35k"])).toBe("cơm 35k");
    expect(mergeSpeechTranscriptParts(["cơm sườn", "sườn 35k"])).toBe(
      "cơm sườn 35k"
    );
    expect(mergeSpeechTranscriptParts(["cơm 35k", "trà đá 5k"])).toBe(
      "cơm 35k trà đá 5k"
    );
  });
});
