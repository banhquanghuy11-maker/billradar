import { describe, expect, it } from "vitest";
import { isAdminEmail, parseAdminEmails } from "@/lib/auth/admin";

describe("admin auth: parseAdminEmails & isAdminEmail", () => {
  it("tách đúng 1 hoặc nhiều email cách nhau bằng dấu phẩy và bỏ khoảng trắng", () => {
    expect(parseAdminEmails("admin@tingvi.app")).toEqual(["admin@tingvi.app"]);
    expect(
      parseAdminEmails("  Admin@TingVi.app ,  owner@gmail.com, , invalid ")
    ).toEqual(["admin@tingvi.app", "owner@gmail.com"]);
    expect(parseAdminEmails("")).toEqual([]);
  });

  it("so sánh email Admin không phân biệt hoa thường và từ chối user thường", () => {
    const env = "AdminOne@gmail.com, boss@tingvi.app";
    expect(isAdminEmail("adminone@gmail.com", env)).toBe(true);
    expect(isAdminEmail("BOSS@TINGVI.APP", env)).toBe(true);
    expect(isAdminEmail("  boss@tingvi.app  ", env)).toBe(true);
    expect(isAdminEmail("user@gmail.com", env)).toBe(false);
    expect(isAdminEmail(null, env)).toBe(false);
    expect(isAdminEmail("adminone@gmail.com", "")).toBe(false);
  });
});
