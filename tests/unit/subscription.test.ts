import { afterEach, describe, expect, it } from "vitest";
import {
  buildProPaymentVietQRUrl,
  generateProTransferCode,
  getProPaymentConfig,
} from "@/src/lib/payment-config";
import {
  computeNextProExpiry,
  isUserPro,
  PRO_PLANS,
} from "@/src/lib/subscription";

describe("src/lib/subscription.ts & payment-config.ts — Gói TingVí Pro & VietQR", () => {
  const originalAdminEmail = process.env.ADMIN_EMAIL;

  afterEach(() => {
    if (originalAdminEmail === undefined) {
      delete process.env.ADMIN_EMAIL;
    } else {
      process.env.ADMIN_EMAIL = originalAdminEmail;
    }
  });

  it("định nghĩa đúng 3 gói Ưu đãi Ra Mắt: Tháng (2k), Năm (10k) và Trọn đời (20k)", () => {
    expect(PRO_PLANS.pro_month.price).toBe(2_000);
    expect(PRO_PLANS.pro_month.originalPrice).toBe(19_000);
    expect(PRO_PLANS.pro_month.durationDays).toBe(30);
    expect(PRO_PLANS.pro_year.price).toBe(10_000);
    expect(PRO_PLANS.pro_year.originalPrice).toBe(119_000);
    expect(PRO_PLANS.pro_year.durationDays).toBe(365);
    expect(PRO_PLANS.pro_year.badge).toContain("92%");
    expect(PRO_PLANS.pro_lifetime.price).toBe(20_000);
    expect(PRO_PLANS.pro_lifetime.originalPrice).toBe(249_000);
    expect(PRO_PLANS.pro_lifetime.durationDays).toBe(36_500);
    expect(PRO_PLANS.pro_lifetime.badge).toContain("92%");
  });

  it("isUserPro trả về true cho Admin trong ADMIN_EMAIL ngay cả khi profile là free", () => {
    process.env.ADMIN_EMAIL = "owner@example.com, admin2@example.com";
    expect(
      isUserPro({ plan: "free", pro_expires_at: null }, "OWNER@example.com")
    ).toBe(true);
    expect(
      isUserPro(null, "admin2@example.com")
    ).toBe(true);
  });

  it("isUserPro kiểm tra chính xác user Free, Pro còn hạn, Pro vĩnh viễn và Pro hết hạn", () => {
    const now = new Date("2026-06-01T00:00:00.000Z");

    // User Free
    expect(
      isUserPro(
        { plan: "free", pro_expires_at: null },
        "student@example.com",
        { adminEmails: ["admin@example.com"], now }
      )
    ).toBe(false);

    // User Pro còn hạn
    expect(
      isUserPro(
        { plan: "pro", pro_expires_at: "2026-07-01T00:00:00.000Z" },
        "student@example.com",
        { adminEmails: ["admin@example.com"], now }
      )
    ).toBe(true);

    // User Pro không giới hạn (pro_expires_at = null)
    expect(
      isUserPro(
        { plan: "pro", pro_expires_at: null },
        "student@example.com",
        { adminEmails: ["admin@example.com"], now }
      )
    ).toBe(true);

    // User Pro đã hết hạn
    expect(
      isUserPro(
        { plan: "pro", pro_expires_at: "2026-05-31T23:59:59.000Z" },
        "student@example.com",
        { adminEmails: ["admin@example.com"], now }
      )
    ).toBe(false);
  });

  it("computeNextProExpiry cộng 30/365 ngày từ hiện tại hoặc cộng nối tiếp nếu đang còn hạn", () => {
    const now = new Date("2026-06-01T00:00:00.000Z");

    // Chưa có Pro -> cộng từ now
    expect(computeNextProExpiry(null, 30, now)).toBe(
      "2026-07-01T00:00:00.000Z"
    );

    // Đã hết hạn -> cộng từ now
    expect(
      computeNextProExpiry("2026-05-01T00:00:00.000Z", 365, now)
    ).toBe("2027-06-01T00:00:00.000Z");

    // Đang còn hạn đến 2026-06-15 -> cộng nối tiếp thêm 30 ngày
    expect(
      computeNextProExpiry("2026-06-15T00:00:00.000Z", 30, now)
    ).toBe("2026-07-15T00:00:00.000Z");
  });

  it("buildProPaymentVietQRUrl sinh đúng URL VietQR NAPAS 247 tự điền số tiền & nội dung", () => {
    const cfg = getProPaymentConfig({});
    expect(cfg.BANK_ID).toBe("VCB");
    expect(cfg.BANK_BIN).toBe("970436");
    expect(cfg.BANK_NAME).toBe("Vietcombank");
    expect(cfg.ACCOUNT_NO).toBe("1025765518");
    expect(cfg.ACCOUNT_NAME).toBe("BANH QUANG HUY");

    const qrUrl = buildProPaymentVietQRUrl({
      amount: 10_000,
      transferCode: "TINGVI PRO 8K4P2M",
      config: cfg,
    });

    expect(qrUrl).toBe(
      "https://img.vietqr.io/image/VCB-1025765518-compact2.png?amount=10000&addInfo=TINGVI%20PRO%208K4P2M&accountName=BANH%20QUANG%20HUY"
    );
  });

  it("generateProTransferCode sinh mã TINGVI PRO + 6 ký tự dễ đọc không chứa 0/O/1/I", () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateProTransferCode();
      expect(code).toMatch(/^TINGVI PRO [A-Z0-9]{6}$/);
      const suffix = code.slice("TINGVI PRO ".length);
      expect(suffix).not.toMatch(/[0O1I]/);
    }
  });
});
