import { describe, expect, it } from "vitest";
import {
  getEmailAppUrl,
  getSiteMetadataUrl,
  isLocalhostUrl,
  normalizeAppUrl,
} from "@/lib/app-url";

describe("lib/app-url.ts — Chuẩn hóa URL & thứ tự ưu tiên getEmailAppUrl()", () => {
  it("nhận diện chính xác các URL localhost / 127.0.0.1", () => {
    expect(isLocalhostUrl("http://localhost:3000")).toBe(true);
    expect(isLocalhostUrl("https://localhost:3000/")).toBe(true);
    expect(isLocalhostUrl("localhost:3000")).toBe(true);
    expect(isLocalhostUrl("http://127.0.0.1:3000")).toBe(true);
    expect(isLocalhostUrl("127.0.0.1")).toBe(true);
    expect(isLocalhostUrl("https://tingvi.vercel.app")).toBe(false);
    expect(isLocalhostUrl("tingvi.vn")).toBe(false);
  });

  it("chuẩn hóa trim, bỏ dấu / dư ở cuối và đảm bảo https:// trừ localhost", () => {
    expect(normalizeAppUrl("  https://tingvi.vercel.app///  ")).toBe(
      "https://tingvi.vercel.app"
    );
    expect(normalizeAppUrl("tingvi.vercel.app/")).toBe(
      "https://tingvi.vercel.app"
    );
    expect(normalizeAppUrl("http://tingvi.vn/")).toBe("https://tingvi.vn");
    expect(normalizeAppUrl("http://localhost:3000/")).toBe(
      "http://localhost:3000"
    );
    expect(normalizeAppUrl("localhost:3000/")).toBe("http://localhost:3000");
    expect(normalizeAppUrl("   ")).toBeNull();
  });

  it("ưu tiên 1: EMAIL_BASE_URL luôn thắng mọi biến khác (kể cả khi đang dev local)", () => {
    expect(
      getEmailAppUrl({
        EMAIL_BASE_URL: "  tingvi.vercel.app/ ",
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        VERCEL_PROJECT_PRODUCTION_URL: "other.vercel.app",
        VERCEL_URL: "preview.vercel.app",
      })
    ).toBe("https://tingvi.vercel.app");
  });

  it("bỏ qua NEXT_PUBLIC_SITE_URL và NEXT_PUBLIC_APP_URL chứa localhost/127.0.0.1 khi đang có VERCEL_PROJECT_PRODUCTION_URL", () => {
    expect(
      getEmailAppUrl({
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
        VERCEL_PROJECT_PRODUCTION_URL: "tingvi.vercel.app",
        VERCEL_URL: "tingvi-abc123.vercel.app",
      })
    ).toBe("https://tingvi.vercel.app");
  });

  it("ưu tiên 2 & 3: dùng NEXT_PUBLIC_SITE_URL trước NEXT_PUBLIC_APP_URL nếu là domain thật", () => {
    expect(
      getEmailAppUrl({
        NEXT_PUBLIC_SITE_URL: "https://tingvi.vn/",
        NEXT_PUBLIC_APP_URL: "https://app.tingvi.vn/",
        VERCEL_PROJECT_PRODUCTION_URL: "tingvi.vercel.app",
      })
    ).toBe("https://tingvi.vn");

    expect(
      getEmailAppUrl({
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        NEXT_PUBLIC_APP_URL: "https://app.tingvi.vn/",
        VERCEL_PROJECT_PRODUCTION_URL: "tingvi.vercel.app",
      })
    ).toBe("https://app.tingvi.vn");
  });

  it("ưu tiên 5: rơi về VERCEL_URL (tự thêm https://) khi không có VERCEL_PROJECT_PRODUCTION_URL", () => {
    expect(
      getEmailAppUrl({
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        VERCEL_URL: "tingvi-git-feature.vercel.app",
      })
    ).toBe("https://tingvi-git-feature.vercel.app");
  });

  it("ưu tiên 6: chỉ fallback về http://localhost:3000 khi không có biến nào được cấu hình", () => {
    expect(getEmailAppUrl({})).toBe("http://localhost:3000");
  });

  it("getSiteMetadataUrl cũng bỏ qua localhost trên Vercel để giữ Open Graph chuẩn domain thật", () => {
    expect(
      getSiteMetadataUrl({
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        VERCEL_PROJECT_PRODUCTION_URL: "tingvi.vercel.app",
      })
    ).toBe("https://tingvi.vercel.app");
  });
});
