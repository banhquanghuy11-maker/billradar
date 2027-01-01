import { createAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_WALLETS_SEED,
  normalizeWalletColor,
  normalizeWalletType,
  type WalletDTO,
} from "@/src/lib/wallets";
import type { Database } from "@/types/database";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;
type WalletRow = Database["public"]["Tables"]["wallets"]["Row"];

export function formatWalletRow(row: WalletRow): WalletDTO {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    type: normalizeWalletType(row.type),
    balance: Number(row.balance ?? 0),
    icon: row.icon || "wallet",
    color: normalizeWalletColor(row.color),
    is_default: Boolean(row.is_default),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * Lấy danh sách ví của người dùng. Nếu chưa có ví nào, tự động khởi tạo 3 ví mặc định:
 * Tiền mặt (xanh ngọc, mặc định), Ngân hàng (xanh trời), Ví điện tử (hồng pastel).
 */
export async function ensureDefaultWallets(
  admin: AdminSupabaseClient,
  userId: string
): Promise<WalletDTO[]> {
  const { data: existing, error: fetchError } = await admin
    .from("wallets")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  if (fetchError) {
    throw new Error(`Không thể tải danh sách ví: ${fetchError.message}`);
  }

  if (existing && existing.length > 0) {
    return existing.map(formatWalletRow);
  }

  const nowIso = new Date().toISOString();
  const seedRows = DEFAULT_WALLETS_SEED.map((w) => ({
    user_id: userId,
    name: w.name,
    type: w.type,
    balance: w.balance,
    icon: w.icon,
    color: w.color,
    is_default: w.is_default,
    created_at: nowIso,
    updated_at: nowIso,
  }));

  const { data: inserted, error: insertError } = await admin
    .from("wallets")
    .insert(seedRows)
    .select("*");

  if (insertError) {
    // Trường hợp 2 request song song cùng seed -> đọc lại lần nữa
    const { data: retryRows } = await admin
      .from("wallets")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true });
    if (retryRows && retryRows.length > 0) {
      return retryRows.map(formatWalletRow);
    }
    throw new Error(`Không thể tạo ví mặc định: ${insertError.message}`);
  }

  return (inserted ?? []).map(formatWalletRow);
}

/**
 * Cộng hoặc trừ số dư của 1 ví thuộc userId và trả về ví sau khi cập nhật.
 */
export async function adjustWalletBalance(
  admin: AdminSupabaseClient,
  userId: string,
  walletId: string,
  delta: number
): Promise<WalletDTO | null> {
  if (!walletId || !Number.isFinite(delta) || delta === 0) {
    return null;
  }

  const { data: current, error: readError } = await admin
    .from("wallets")
    .select("*")
    .eq("id", walletId)
    .eq("user_id", userId)
    .maybeSingle();

  if (readError || !current) {
    return null;
  }

  const nextBalance = Math.round(Number(current.balance ?? 0) + delta);
  const { data: updated, error: updateError } = await admin
    .from("wallets")
    .update({
      balance: nextBalance,
      updated_at: new Date().toISOString(),
    })
    .eq("id", walletId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (updateError || !updated) {
    throw new Error(
      `Không thể cập nhật số dư ví: ${updateError?.message ?? "Lỗi không xác định"}`
    );
  }

  return formatWalletRow(updated);
}

export function txBalanceDelta(type: "expense" | "income", amount: number): number {
  const safe = Math.max(0, Math.round(amount));
  return type === "income" ? safe : -safe;
}
