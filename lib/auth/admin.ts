import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Đọc danh sách email Admin từ biến môi trường server-side ADMIN_EMAIL.
 * Hỗ trợ 1 email hoặc nhiều email phân cách bằng dấu phẩy (vd: a@gmail.com,b@gmail.com).
 */
export function parseAdminEmails(rawEnv?: string | null): string[] {
  const source = rawEnv ?? process.env.ADMIN_EMAIL ?? "";
  return source
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0 && entry.includes("@"));
}

/**
 * So sánh không phân biệt hoa/thường email người dùng với danh sách ADMIN_EMAIL.
 */
export function isAdminEmail(
  email: string | null | undefined,
  rawEnv?: string | null
): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;

  const allowed = parseAdminEmails(rawEnv);
  return allowed.includes(normalized);
}

export type AdminAuthResult =
  | { ok: true; user: User }
  | { ok: false; status: 401; reason: "unauthenticated" }
  | { ok: false; status: 403; reason: "forbidden"; user: User };

/**
 * Kiểm tra quyền Admin hoàn toàn ở phía Server (Server Component & Route Handlers).
 */
export async function requireAdmin(): Promise<AdminAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false, status: 401, reason: "unauthenticated" };
  }

  if (!isAdminEmail(user.email)) {
    return { ok: false, status: 403, reason: "forbidden", user };
  }

  return { ok: true, user };
}
