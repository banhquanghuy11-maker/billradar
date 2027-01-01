import { describe, expect, it } from "vitest";
import {
  AUTH_FRIENDLY_ERROR,
  DEFAULT_FRIENDLY_ERROR,
  NETWORK_FRIENDLY_ERROR,
  toFriendlyErrorMessage,
} from "@/src/lib/friendly-error";

const FORBIDDEN_TECHNICAL_PATTERNS = [
  /permission denied/i,
  /relation/i,
  /does not exist/i,
  /pgrst/i,
  /\bjwt\b/i,
  /failed to fetch/i,
  /networkerror/i,
  /fetcherror/i,
  /violates/i,
  /duplicate key/i,
  /syntax error/i,
  /supabase/i,
  /postgres/i,
  /installments/i,
  /row-level security/i,
];

function expectNoTechnicalLeak(output: string) {
  for (const pattern of FORBIDDEN_TECHNICAL_PATTERNS) {
    expect(output).not.toMatch(pattern);
  }
}

describe("toFriendlyErrorMessage", () => {
  it("chuyển lỗi mạng / Fetch thành thông báo mất kết nối tiếng Việt", () => {
    const cases: unknown[] = [
      "Failed to fetch",
      new TypeError("Failed to fetch"),
      "NetworkError when attempting to fetch resource.",
      "FetchError: request to https://api.example.com failed",
      "Load failed",
      new Error("ECONNREFUSED 127.0.0.1:5432"),
    ];

    for (const err of cases) {
      const msg = toFriendlyErrorMessage(err);
      expect(msg).toBe(NETWORK_FRIENDLY_ERROR);
      expectNoTechnicalLeak(msg);
    }
  });

  it("chuyển lỗi phiên đăng nhập / JWT / 401 thành thông báo đăng nhập lại", () => {
    const cases: unknown[] = [
      "JWT expired",
      new Error("Invalid JWT: token is expired"),
      { status: 401, message: "Unauthorized" },
      { code: "PGRST301", message: "JWSError JWSInvalidSignature" },
      "Auth session missing!",
    ];

    for (const err of cases) {
      const msg = toFriendlyErrorMessage(err);
      expect(msg).toBe(AUTH_FRIENDLY_ERROR);
      expectNoTechnicalLeak(msg);
    }
  });

  it("ẩn hoàn toàn lỗi Postgres, PostgREST, Supabase và HTTP 500 bằng fallback tiếng Việt", () => {
    const technicalErrors: unknown[] = [
      "permission denied for table installments",
      'relation "public.installments" does not exist',
      { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" },
      'new row violates row-level security policy for table "wallets"',
      'duplicate key value violates unique constraint "wallets_pkey"',
      'syntax error at or near "SELECT"',
      "HTTP 500 Internal Server Error",
      "Không thể tải danh sách trả góp: permission denied for table installments",
      "Invalid input: expected number, received NaN",
      "Something unexpected happened in database driver",
      null,
      undefined,
      "",
    ];

    for (const err of technicalErrors) {
      const msg = toFriendlyErrorMessage(err);
      expect(msg).toBe(DEFAULT_FRIENDLY_ERROR);
      expectNoTechnicalLeak(msg);
    }
  });

  it("hỗ trợ fallback tùy chỉnh cho lỗi kỹ thuật", () => {
    const customFallback = "Chưa tải được danh sách trả góp, bạn thử lại nhé.";
    const msg = toFriendlyErrorMessage(
      "permission denied for table installments",
      customFallback
    );
    expect(msg).toBe(customFallback);
    expectNoTechnicalLeak(msg);
  });

  it("giữ nguyên các thông báo nghiệp vụ tiếng Việt sạch cho người dùng", () => {
    const userMessages = [
      "Số tiền phải lớn hơn 0.",
      "Vui lòng chọn 2 ví khác nhau để chuyển tiền.",
      "Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k!",
      "Hũ Ăn vặt 500k đã chạm mức trần tháng này.",
    ];

    for (const msg of userMessages) {
      expect(toFriendlyErrorMessage(msg)).toBe(msg);
    }
  });
});
