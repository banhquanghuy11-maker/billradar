import { describe, expect, it } from "vitest";
import {
  buildWeeklyWrapped,
  isSundayOrMonday,
  type WeeklyTxInput,
} from "@/src/lib/weekly-wrapped";

describe("weekly-wrapped (Bản tin Chủ Nhật)", () => {
  it("kiểm tra đúng Chủ Nhật và Thứ 2 theo ngày ISO", () => {
    expect(isSundayOrMonday("2027-01-03")).toBe(true); // Chủ Nhật
    expect(isSundayOrMonday("2027-01-04")).toBe(true); // Thứ 2
    expect(isSundayOrMonday("2027-01-05")).toBe(false); // Thứ 3
    expect(isSundayOrMonday("2027-01-02")).toBe(false); // Thứ 7
  });

  it("phát hiện chính xác Kẻ hút máu âm thầm, Ngày vung tay nhất và so sánh tuần trước", () => {
    const transactions: WeeklyTxInput[] = [
      // Tuần trước (2026-12-21 .. 2026-12-27): tổng 1.000.000đ
      {
        type: "expense",
        amount: 1_000_000,
        category: "food",
        note: "Ăn uống tuần trước",
        occurred_at: "2026-12-24T12:00:00+07:00",
      },
      // Tuần này (2026-12-28 .. 2027-01-03): tổng chi 700.000đ, thu 500.000đ
      {
        type: "expense",
        amount: 35_000,
        category: "snack",
        note: "Trà sữa Gong Cha",
        occurred_at: "2026-12-29T15:00:00+07:00",
      },
      {
        type: "expense",
        amount: 45_000,
        category: "snack",
        note: "Cà phê muối",
        occurred_at: "2026-12-30T09:00:00+07:00",
      },
      {
        type: "expense",
        amount: 40_000,
        category: "snack",
        note: "Trà đào cam sả",
        occurred_at: "2027-01-01T14:00:00+07:00",
      },
      {
        type: "expense",
        amount: 80_000,
        category: "food",
        note: "Cơm trưa văn phòng",
        occurred_at: "2027-01-01T12:00:00+07:00",
      },
      {
        type: "expense",
        amount: 500_000,
        category: "shopping",
        note: "Mua áo khoác mùa đông",
        occurred_at: "2027-01-02T19:00:00+07:00",
      },
      {
        type: "income",
        amount: 500_000,
        category: "salary",
        note: "Làm thêm cuối tuần",
        occurred_at: "2027-01-03T10:00:00+07:00",
      },
    ];

    const wrapped = buildWeeklyWrapped({
      transactions,
      todayISO: "2027-01-03",
      dailyBudgetLimit: 150_000,
      streakCount: 9,
      mascotXp: 350,
      referralCode: "TING123",
      displayName: "Minh Anh",
    });

    expect(wrapped.weekRangeLabel).toBe("28/12 – 03/01");
    expect(wrapped.totalSpent).toBe(700_000);
    expect(wrapped.totalIncome).toBe(500_000);
    expect(wrapped.prevWeekSpent).toBe(1_000_000);
    expect(wrapped.percentChangeVsLastWeek).toBe(-30);
    expect(wrapped.txCountThisWeek).toBe(5);

    // Kẻ hút máu âm thầm phải ưu tiên bucket lặp >= 2 lần (Trà sữa & Cà phê)
    expect(wrapped.silentLeak).not.toBeNull();
    expect(wrapped.silentLeak?.key).toBe("coffee_tea");
    expect(wrapped.silentLeak?.count).toBe(3);
    expect(wrapped.silentLeak?.totalAmount).toBe(120_000);
    expect(wrapped.silentLeak?.sharePercent).toBe(17);
    // Phiên bản ẩn tiền không được lộ số tiền thật
    expect(wrapped.silentLeak?.privateSummaryText).not.toContain("120.000");

    // Ngày vung tay nhất tuần: Thứ 7 (2027-01-02) 500k
    expect(wrapped.peakDay).not.toBeNull();
    expect(wrapped.peakDay?.dateKey).toBe("2027-01-02");
    expect(wrapped.peakDay?.weekdayLabel).toBe("Thứ 7");
    expect(wrapped.peakDay?.amount).toBe(500_000);
    expect(wrapped.peakDay?.ratioVsAverage).toBeGreaterThan(2);
    expect(wrapped.peakDay?.privateSummaryText).not.toContain("500k");

    // Kỷ luật: chỉ ngày 02/01 vượt 150k => 6/7 ngày an toàn
    expect(wrapped.discipline.safeDaysCount).toBe(6);
    expect(wrapped.discipline.streakCount).toBe(9);
    expect(wrapped.referralCode).toBe("TING123");
  });

  it("xử lý an toàn khi người dùng mới chưa có giao dịch tuần trước hoặc tuần này", () => {
    const emptyWrapped = buildWeeklyWrapped({
      transactions: [],
      todayISO: "2027-01-03",
    });
    expect(emptyWrapped.totalSpent).toBe(0);
    expect(emptyWrapped.percentChangeVsLastWeek).toBeNull();
    expect(emptyWrapped.silentLeak).toBeNull();
    expect(emptyWrapped.peakDay).toBeNull();
    expect(emptyWrapped.discipline.safeDaysCount).toBe(7);

    const noPrevWeek = buildWeeklyWrapped({
      transactions: [
        {
          type: "expense",
          amount: 50_000,
          category: "food",
          note: "Phở bò",
          occurred_at: "2027-01-03T08:00:00+07:00",
        },
      ],
      todayISO: "2027-01-03",
    });
    expect(noPrevWeek.totalSpent).toBe(50_000);
    expect(noPrevWeek.percentChangeVsLastWeek).toBeNull();
    expect(noPrevWeek.silentLeak?.count).toBe(1);
    expect(noPrevWeek.peakDay?.weekdayLabel).toBe("Chủ Nhật");
  });
});
