import { createAdminClient } from "@/lib/supabase/admin";
import { approveProOrder } from "@/src/lib/pro-order-service";
import {
  normalizeTransferCodeKey,
  parseVcbNotificationText,
} from "@/src/lib/vcb-parser";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export type BankNotifyLogStatus =
  | "matched"
  | "already_approved"
  | "unmatched"
  | "amount_mismatch"
  | "invalid"
  | "error";

export interface BankNotifyLogEntry {
  id: string;
  created_at: string;
  source: "macrodroid" | "simulate" | "order_history";
  status: BankNotifyLogStatus;
  amount: number | null;
  transfer_code: string | null;
  order_id: string | null;
  raw_preview: string;
  message: string;
}

const MAX_IN_MEMORY_LOGS = 25;

const globalLogsHolder = globalThis as typeof globalThis & {
  __tingviBankNotifyLogs?: BankNotifyLogEntry[];
};

function getLogBuffer(): BankNotifyLogEntry[] {
  if (!globalLogsHolder.__tingviBankNotifyLogs) {
    globalLogsHolder.__tingviBankNotifyLogs = [];
  }
  return globalLogsHolder.__tingviBankNotifyLogs;
}

function pushInMemoryLog(entry: BankNotifyLogEntry) {
  const buf = getLogBuffer();
  buf.unshift(entry);
  if (buf.length > MAX_IN_MEMORY_LOGS) {
    buf.length = MAX_IN_MEMORY_LOGS;
  }
}

export function getRecentBankNotifyLogs(limit = 10): BankNotifyLogEntry[] {
  return getLogBuffer().slice(0, limit);
}

export interface ProcessBankNotificationResult {
  ok: boolean;
  matched: boolean;
  status: BankNotifyLogStatus;
  orderId: string | null;
  transferCode: string | null;
  amount: number | null;
  message: string;
  log: BankNotifyLogEntry;
}

/**
 * Xử lý thông báo biến động số dư Vietcombank từ MacroDroid hoặc trình giả lập Admin:
 * - Phân tích số tiền & mã chuyển khoản TINGVI PRO XXXXXX
 * - Đối chiếu với đơn pending/confirmed_by_user
 * - Gọi approveProOrder() nguyên tử để nâng cấp Pro & gửi email chúc mừng
 */
export async function processMacrodroidBankNotification(
  admin: AdminSupabaseClient,
  rawText: string,
  source: "macrodroid" | "simulate" = "macrodroid"
): Promise<ProcessBankNotificationResult> {
  const nowIso = new Date().toISOString();
  const parsed = parseVcbNotificationText(rawText);
  const rawPreview = parsed.rawText.slice(0, 180);

  const buildLog = (
    status: BankNotifyLogStatus,
    message: string,
    orderId: string | null = null
  ): BankNotifyLogEntry => {
    const entry: BankNotifyLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      created_at: nowIso,
      source,
      status,
      amount: parsed.amount,
      transfer_code: parsed.transferCode,
      order_id: orderId,
      raw_preview: rawPreview,
      message,
    };
    pushInMemoryLog(entry);
    return entry;
  };

  if (!parsed.transferCode || parsed.amount === null) {
    const message = !parsed.transferCode
      ? "Không tìm thấy mã TINGVI PRO trong nội dung thông báo."
      : "Không nhận diện được số tiền chuyển khoản.";
    const log = buildLog("invalid", message);
    return {
      ok: true,
      matched: false,
      status: "invalid",
      orderId: null,
      transferCode: parsed.transferCode,
      amount: parsed.amount,
      message,
      log,
    };
  }

  // Tìm đơn phù hợp trong danh sách đơn gần nhất (so khớp chuẩn hóa không phụ thuộc khoảng trắng)
  const { data: recentOrders, error: queryError } = await admin
    .from("pro_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (queryError) {
    const message = `Lỗi truy vấn đơn Pro: ${queryError.message}`;
    const log = buildLog("error", message);
    return {
      ok: false,
      matched: false,
      status: "error",
      orderId: null,
      transferCode: parsed.transferCode,
      amount: parsed.amount,
      message,
      log,
    };
  }

  const targetKey = normalizeTransferCodeKey(parsed.transferCode);
  const matchedOrder = (recentOrders ?? []).find(
    (order) => normalizeTransferCodeKey(order.transfer_code) === targetKey
  );

  if (!matchedOrder) {
    const message = `Không tìm thấy đơn Pro khớp mã ${parsed.transferCode}.`;
    const log = buildLog("unmatched", message);
    return {
      ok: true,
      matched: false,
      status: "unmatched",
      orderId: null,
      transferCode: parsed.transferCode,
      amount: parsed.amount,
      message,
      log,
    };
  }

  if (matchedOrder.status === "approved") {
    const message = `Đơn ${matchedOrder.transfer_code} đã được duyệt trước đó.`;
    const log = buildLog("already_approved", message, matchedOrder.id);
    return {
      ok: true,
      matched: true,
      status: "already_approved",
      orderId: matchedOrder.id,
      transferCode: matchedOrder.transfer_code,
      amount: parsed.amount,
      message,
      log,
    };
  }

  const expectedAmount = Number(matchedOrder.amount);
  if (parsed.amount < expectedAmount) {
    const message = `Số tiền nhận (${parsed.amount.toLocaleString("vi-VN")}đ) nhỏ hơn giá gói (${expectedAmount.toLocaleString("vi-VN")}đ).`;
    const log = buildLog("amount_mismatch", message, matchedOrder.id);
    return {
      ok: true,
      matched: false,
      status: "amount_mismatch",
      orderId: matchedOrder.id,
      transferCode: matchedOrder.transfer_code,
      amount: parsed.amount,
      message,
      log,
    };
  }

  const note =
    source === "simulate"
      ? `Tự động duyệt qua Giả lập VCB (+${parsed.amount.toLocaleString("vi-VN")}đ)`
      : `Tự động duyệt qua MacroDroid (+${parsed.amount.toLocaleString("vi-VN")}đ)`;

  const approveRes = await approveProOrder(admin, matchedOrder.id, { note });

  if (!approveRes.ok) {
    const status: BankNotifyLogStatus =
      approveRes.code === "already_processed" ? "already_approved" : "error";
    const log = buildLog(status, approveRes.message, matchedOrder.id);
    return {
      ok: approveRes.code === "already_processed",
      matched: approveRes.code === "already_processed",
      status,
      orderId: matchedOrder.id,
      transferCode: matchedOrder.transfer_code,
      amount: parsed.amount,
      message: approveRes.message,
      log,
    };
  }

  const log = buildLog("matched", approveRes.message, matchedOrder.id);
  return {
    ok: true,
    matched: true,
    status: "matched",
    orderId: matchedOrder.id,
    transferCode: matchedOrder.transfer_code,
    amount: parsed.amount,
    message: approveRes.message,
    log,
  };
}
