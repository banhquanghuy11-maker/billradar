import { describe, expect, it } from "vitest";
import {
  calculateCoinGrant,
  PRO_MAX_DAILY_COINS,
} from "@/src/lib/coin-rewards";
import {
  canCreateLimitedResource,
  evaluateMonthlyProFreezeGrant,
  FREE_LIMITS,
  getCurrentVnYearMonth,
  isProUser,
  PRO_LIMITS,
} from "@/src/lib/pro-entitlements";
import {
  buildTransactionsExcelCsv,
  escapeCsvCell,
  UTF8_BOM,
} from "@/src/lib/tx-csv-export";

describe("src/lib/pro-entitlements.ts — Phân quyền Miễn phí vs TingVí Pro", () => {
  it("isProUser kiểm tra đúng hạn dùng Pro (còn hạn / hết hạn / null)", () => {
    const now = new Date("2027-06-15T00:00:00.000Z");

    expect(isProUser("2027-07-01T00:00:00.000Z", now)).toBe(true);
    expect(isProUser("2027-06-14T23:59:59.000Z", now)).toBe(false);
    expect(isProUser("2027-06-15T00:00:00.000Z", now)).toBe(false);
    expect(isProUser(null, now)).toBe(false);
    expect(isProUser(undefined, now)).toBe(false);
    expect(isProUser("not-a-date", now)).toBe(false);
  });

  it("giới hạn tối đa 3 mục cho Miễn phí và không giới hạn cho Pro", () => {
    expect(FREE_LIMITS.maxWallets).toBe(3);
    expect(FREE_LIMITS.maxPiggyBanks).toBe(3);
    expect(FREE_LIMITS.maxCategoryBudgets).toBe(3);
    expect(PRO_LIMITS.maxWallets).toBeNull();
    expect(PRO_LIMITS.maxPiggyBanks).toBeNull();
    expect(PRO_LIMITS.maxCategoryBudgets).toBeNull();

    for (const feature of ["wallets", "piggy", "budgets"] as const) {
      expect(canCreateLimitedResource(feature, 2, false)).toEqual({
        allowed: true,
        limit: 3,
        remaining: 1,
      });
      expect(canCreateLimitedResource(feature, 3, false)).toEqual({
        allowed: false,
        limit: 3,
        remaining: 0,
      });
      // Đã có 5 mục từ lúc còn Pro rồi hết hạn -> chặn tạo thêm nhưng không xóa dữ liệu cũ
      expect(canCreateLimitedResource(feature, 5, false).allowed).toBe(false);
      // Bản Pro không giới hạn
      expect(canCreateLimitedResource(feature, 20, true)).toEqual({
        allowed: true,
        limit: null,
        remaining: null,
      });
    }
  });

  it("nhân đôi Xu (2x) và nâng trần 120 Xu/ngày cho TingVí Pro", () => {
    expect(PRO_MAX_DAILY_COINS).toBe(120);

    // Pro nhận gấp đôi: 10 Xu -> 20 Xu
    const proGrant = calculateCoinGrant({
      currentCoins: 50,
      dailyEarned: 20,
      lastRewardDate: "2027-01-01",
      requestedAmount: 10,
      todayISO: "2027-01-01",
      isPro: true,
    });
    expect(proGrant.granted).toBe(20);
    expect(proGrant.multiplier).toBe(2);
    expect(proGrant.dailyCap).toBe(120);
    expect(proGrant.nextCoins).toBe(70);
    expect(proGrant.nextDailyEarned).toBe(40);
    expect(proGrant.remainingToday).toBe(80);
    expect(proGrant.capped).toBe(false);

    // Chặn cứng trần 120 Xu/ngày cho Pro
    const proCapped = calculateCoinGrant({
      currentCoins: 200,
      dailyEarned: 110,
      lastRewardDate: "2027-01-01",
      requestedAmount: 10, // x2 = 20 nhưng chỉ còn 10
      todayISO: "2027-01-01",
      isPro: true,
    });
    expect(proCapped.granted).toBe(10);
    expect(proCapped.nextDailyEarned).toBe(120);
    expect(proCapped.remainingToday).toBe(0);
    expect(proCapped.capped).toBe(true);
  });

  it("kiểm tra đúng logic tặng +2 Khiên giữ chuỗi đầu mỗi tháng YYYY-MM (trần 6 khiên)", () => {
    // Đúng giờ Việt Nam UTC+7: 2027-01-31T18:00:00Z đã là 01:00 sáng ngày 01/02/2027 VN!
    expect(getCurrentVnYearMonth(new Date("2027-01-31T18:00:00.000Z"))).toBe(
      "2027-02"
    );

    // Bản Miễn phí không được tặng
    expect(
      evaluateMonthlyProFreezeGrant({
        isPro: false,
        lastGrantMonth: null,
        currentFreezes: 1,
        currentMonth: "2027-02",
      }).eligible
    ).toBe(false);

    // Pro đã nhận trong tháng này -> không tặng trùng
    expect(
      evaluateMonthlyProFreezeGrant({
        isPro: true,
        lastGrantMonth: "2027-02",
        currentFreezes: 2,
        currentMonth: "2027-02",
      }).eligible
    ).toBe(false);

    // Pro sang tháng mới -> tặng +2 khiên (1 -> 3)
    expect(
      evaluateMonthlyProFreezeGrant({
        isPro: true,
        lastGrantMonth: "2027-01",
        currentFreezes: 1,
        currentMonth: "2027-02",
      })
    ).toEqual({
      eligible: true,
      grantedAmount: 2,
      nextFreezes: 3,
      grantMonth: "2027-02",
    });

    // Pro đang có 5 khiên -> cộng tối đa chạm trần 6 khiên
    expect(
      evaluateMonthlyProFreezeGrant({
        isPro: true,
        lastGrantMonth: "2027-01",
        currentFreezes: 5,
        currentMonth: "2027-02",
      })
    ).toEqual({
      eligible: true,
      grantedAmount: 1,
      nextFreezes: 6,
      grantMonth: "2027-02",
    });
  });
});

describe("src/lib/tx-csv-export.ts — Xuất bảng Excel chuẩn UTF-8 BOM", () => {
  it("escape an toàn dấu phẩy, dấu ngoặc kép và xuống dòng trong ghi chú", () => {
    expect(escapeCsvCell("Cơm tấm")).toBe("Cơm tấm");
    expect(escapeCsvCell("Trà sữa, trân châu trắng")).toBe(
      '"Trà sữa, trân châu trắng"'
    );
    expect(escapeCsvCell('Mua "áo khoác" giảm giá')).toBe(
      '"Mua ""áo khoác"" giảm giá"'
    );
    expect(escapeCsvCell("Dòng 1\nDòng 2")).toBe('"Dòng 1\nDòng 2"');
  });

  it("tạo nội dung CSV có tiền tố UTF-8 BOM và đủ 3 dòng tổng kết ở cuối", () => {
    const csv = buildTransactionsExcelCsv([
      {
        occurredAt: "2027-01-15T05:30:00.000Z", // 12:30 giờ VN
        type: "expense",
        categoryLabel: "Ăn uống",
        amount: 45_000,
        walletName: "Tiền mặt",
        note: 'Cơm tấm "sườn, bì"',
      },
      {
        occurredAt: "2027-01-15T02:00:00.000Z",
        type: "income",
        categoryLabel: "Lương / Làm thêm",
        amount: 500_000,
        walletName: "Ngân hàng",
        note: "Thưởng tuần",
      },
    ]);

    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).toContain(
      "Ngày giờ,Loại (Chi/Thu),Danh mục,Số tiền (VND),Ví,Ghi chú"
    );
    expect(csv).toContain('"Cơm tấm ""sườn, bì"""');
    expect(csv).toContain("15/01/2027 12:30,Chi,Ăn uống,45000,Tiền mặt");
    expect(csv).toContain("Tổng thu,,,500000,,");
    expect(csv).toContain("Tổng chi,,,45000,,");
    expect(csv).toContain("Chênh lệch,,,455000,,");
  });
});
