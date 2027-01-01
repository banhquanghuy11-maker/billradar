export type GroupSplitMethod = "equal" | "custom";

export type ParticipantKind = "user" | "guest";

export interface ParsedParticipantId {
  kind: ParticipantKind;
  rawId: string;
  participantId: string;
}

export function toUserParticipantId(userId: string): string {
  const clean = userId.trim();
  return clean.startsWith("u:") ? clean : `u:${clean}`;
}

export function toGuestParticipantId(guestId: string): string {
  const clean = guestId.trim();
  return clean.startsWith("g:") ? clean : `g:${clean}`;
}

export function isGuestParticipantId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.trim().startsWith("g:");
}

/**
 * Chuẩn hóa mã định danh người tham gia chia tiền:
 * - `u:<userId>` -> thành viên thật có tài khoản TingVí
 * - `g:<guestId>` -> thành viên ảo (khách không cần tài khoản)
 * - UUID trần cũ (không có tiền tố) -> tự coi là thành viên thật `u:<uuid>` để tương thích ngược 100%.
 */
export function parseParticipantId(id: string): ParsedParticipantId | null {
  const trimmed = id.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("g:")) {
    const rawId = trimmed.slice(2).trim();
    if (!rawId) return null;
    return { kind: "guest", rawId, participantId: `g:${rawId}` };
  }
  if (trimmed.startsWith("u:")) {
    const rawId = trimmed.slice(2).trim();
    if (!rawId) return null;
    return { kind: "user", rawId, participantId: `u:${rawId}` };
  }
  return { kind: "user", rawId: trimmed, participantId: `u:${trimmed}` };
}

export function normalizeParticipantId(id: string): string {
  const parsed = parseParticipantId(id);
  return parsed ? parsed.participantId : id.trim();
}

export interface SplitAllocation {
  user_id: string;
  share_amount: number;
}

export interface CalculateSplitsInput {
  totalAmount: number;
  splitMethod: GroupSplitMethod;
  /** Danh sách user_id tham gia chia (dùng cho `equal`) */
  participantUserIds?: string[];
  /** Số tiền riêng từng người (dùng cho `custom`) */
  customShares?: Array<{ user_id: string; amount: number }>;
}

export type CalculateSplitsResult =
  | {
      ok: true;
      totalAmount: number;
      splits: SplitAllocation[];
    }
  | {
      ok: false;
      error: string;
      diff?: number;
    };

/**
 * Chia hóa đơn chính xác tới từng đồng VND:
 * - `equal`: chia đều cho danh sách thành viên chọn, phân bổ số dư lẻ (+1đ)
 *   vào các thành viên đầu danh sách để tổng phần chia LUÔN bằng 100% `totalAmount`.
 * - `custom`: kiểm tra hợp lệ từng phần >= 0 và tổng khớp tuyệt đối `totalAmount`.
 */
export function calculateExpenseSplits(
  input: CalculateSplitsInput
): CalculateSplitsResult {
  const totalAmount = Math.round(Number(input.totalAmount));
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return { ok: false, error: "Tổng số tiền hóa đơn phải lớn hơn 0." };
  }

  if (input.splitMethod === "equal") {
    const uniqueUsers = Array.from(
      new Set((input.participantUserIds ?? []).filter((id) => id.trim().length > 0))
    );
    if (uniqueUsers.length === 0) {
      return {
        ok: false,
        error: "Vui lòng chọn ít nhất 1 thành viên để chia tiền.",
      };
    }

    const count = uniqueUsers.length;
    const base = Math.floor(totalAmount / count);
    const remainder = totalAmount - base * count;

    const splits: SplitAllocation[] = uniqueUsers.map((userId, index) => ({
      user_id: userId,
      share_amount: base + (index < remainder ? 1 : 0),
    }));

    return { ok: true, totalAmount, splits };
  }

  // Chế độ nhập riêng từng người (`custom`)
  const mergedByUser = new Map<string, number>();
  for (const row of input.customShares ?? []) {
    if (!row.user_id || row.user_id.trim().length === 0) continue;
    const amt = Math.round(Number(row.amount));
    if (!Number.isFinite(amt) || amt < 0) {
      return { ok: false, error: "Số tiền chia của từng người không được âm." };
    }
    mergedByUser.set(row.user_id, (mergedByUser.get(row.user_id) ?? 0) + amt);
  }

  const splits: SplitAllocation[] = Array.from(mergedByUser.entries())
    .filter(([, amt]) => amt > 0)
    .map(([userId, amt]) => ({ user_id: userId, share_amount: amt }));

  if (splits.length === 0) {
    return {
      ok: false,
      error: "Vui lòng nhập số tiền lớn hơn 0 cho ít nhất 1 thành viên.",
    };
  }

  const sum = splits.reduce((acc, s) => acc + s.share_amount, 0);
  const diff = totalAmount - sum;
  if (diff !== 0) {
    const absDiff = Math.abs(diff).toLocaleString("vi-VN");
    return {
      ok: false,
      diff,
      error:
        diff > 0
          ? `Tổng phần chia còn thiếu ${absDiff}đ so với hóa đơn.`
          : `Tổng phần chia đang dư ${absDiff}đ so với hóa đơn.`,
    };
  }

  return { ok: true, totalAmount, splits };
}

export interface DebtEngineExpense {
  id: string;
  paid_by: string;
  total_amount: number;
  entry_type: string;
}

export interface DebtEngineSplit {
  expense_id: string;
  user_id: string;
  share_amount: number;
}

export interface DebtEngineSettlement {
  from_user_id: string;
  to_user_id: string;
  amount: number;
  status: string;
}

export interface SimplifiedTransfer {
  from_user_id: string;
  to_user_id: string;
  amount: number;
}

export interface SimplifyGroupDebtsInput {
  memberIds?: string[];
  expenses: DebtEngineExpense[];
  splits: DebtEngineSplit[];
  settlements: DebtEngineSettlement[];
}

export interface SimplifyGroupDebtsResult {
  /** Số dư ròng mỗi thành viên: > 0 là đang dư (được nhận lại), < 0 là đang nợ */
  balances: Record<string, number>;
  /** Danh sách lệnh chuyển tiền tối giản nhất sau khi tự cấn trừ nợ chéo */
  transfers: SimplifiedTransfer[];
}

/**
 * Tính số dư ròng từng thành viên và rút gọn nợ chéo bằng thuật toán tham lam:
 * VD: A nợ B 50k, B nợ C 50k -> rút gọn còn đúng 1 lệnh: A -> C: 50k.
 */
export function simplifyGroupDebts(
  input: SimplifyGroupDebtsInput
): SimplifyGroupDebtsResult {
  const net = new Map<string, number>();
  const ensureUser = (uid: string) => {
    if (uid && !net.has(uid)) net.set(uid, 0);
  };

  for (const uid of input.memberIds ?? []) {
    ensureUser(uid);
  }

  const splitBillExpenseIds = new Set<string>();

  // 1. Cộng khoản đã ứng trả cho người trả (`paid_by`) của các hóa đơn `split_bill`
  for (const exp of input.expenses) {
    if (exp.entry_type !== "split_bill") continue;
    const total = Math.round(Number(exp.total_amount) || 0);
    if (total <= 0) continue;
    splitBillExpenseIds.add(exp.id);
    ensureUser(exp.paid_by);
    net.set(exp.paid_by, (net.get(exp.paid_by) ?? 0) + total);
  }

  // 2. Trừ phần phải chịu (`share_amount`) của từng thành viên tham gia hóa đơn
  for (const sp of input.splits) {
    if (!splitBillExpenseIds.has(sp.expense_id)) continue;
    const share = Math.round(Number(sp.share_amount) || 0);
    if (share <= 0) continue;
    ensureUser(sp.user_id);
    net.set(sp.user_id, (net.get(sp.user_id) ?? 0) - share);
  }

  // 3. Cấn trừ các khoản tất toán đã được xác nhận (`status === 'confirmed'`)
  for (const st of input.settlements) {
    if (st.status !== "confirmed") continue;
    const amt = Math.round(Number(st.amount) || 0);
    if (amt <= 0 || st.from_user_id === st.to_user_id) continue;
    ensureUser(st.from_user_id);
    ensureUser(st.to_user_id);
    net.set(st.from_user_id, (net.get(st.from_user_id) ?? 0) + amt);
    net.set(st.to_user_id, (net.get(st.to_user_id) ?? 0) - amt);
  }

  const balances: Record<string, number> = {};
  const creditors: Array<{ userId: string; amount: number }> = [];
  const debtors: Array<{ userId: string; amount: number }> = [];

  for (const [uid, rawBal] of net.entries()) {
    const bal = Math.round(rawBal);
    balances[uid] = bal;
    if (bal > 0) {
      creditors.push({ userId: uid, amount: bal });
    } else if (bal < 0) {
      debtors.push({ userId: uid, amount: -bal });
    }
  }

  // Sắp xếp giảm dần theo số tiền (ổn định theo userId)
  creditors.sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));
  debtors.sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));

  const transfers: SimplifiedTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0) {
      transfers.push({
        from_user_id: debtor.userId,
        to_user_id: creditor.userId,
        amount: transferAmount,
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return { balances, transfers };
}
