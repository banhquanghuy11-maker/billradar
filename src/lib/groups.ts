import type { GroupMode, GroupRole } from "@/types/database";
import { isReminderHourMatch } from "@/src/lib/billing-date";
import type { SimplifiedTransfer } from "@/src/lib/group-split-engine";

/**
 * Bảng chữ cái sinh mã mời 6 ký tự — loại bỏ hoàn toàn các ký tự dễ nhầm lẫn: 0, O, 1, I.
 */
export const INVITE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 6;
export const MAX_GROUP_MEMBERS = 10;

export const GROUP_ICON_KEYS = [
  "home",
  "users",
  "heart",
  "tv",
  "plane",
  "utensils",
  "sparkles",
] as const;

export type GroupIconKey = (typeof GROUP_ICON_KEYS)[number];

export interface GroupIconOption {
  key: GroupIconKey;
  label: string;
  bgClass: string;
  borderClass: string;
}

export const GROUP_ICON_OPTIONS: GroupIconOption[] = [
  {
    key: "home",
    label: "Phòng trọ",
    bgClass: "bg-amber-500 text-white",
    borderClass: "border-amber-200 dark:border-amber-800",
  },
  {
    key: "heart",
    label: "Gia đình",
    bgClass: "bg-rose-500 text-white",
    borderClass: "border-rose-200 dark:border-rose-800",
  },
  {
    key: "tv",
    label: "Share gói",
    bgClass: "bg-violet-500 text-white",
    borderClass: "border-violet-200 dark:border-violet-800",
  },
  {
    key: "plane",
    label: "Đi chơi",
    bgClass: "bg-sky-500 text-white",
    borderClass: "border-sky-200 dark:border-sky-800",
  },
  {
    key: "users",
    label: "Nhóm bạn",
    bgClass: "bg-pink-500 text-white",
    borderClass: "border-pink-200 dark:border-pink-800",
  },
  {
    key: "utensils",
    label: "Ăn uống",
    bgClass: "bg-emerald-500 text-white",
    borderClass: "border-emerald-200 dark:border-emerald-800",
  },
  {
    key: "sparkles",
    label: "Khác",
    bgClass: "bg-teal-500 text-white",
    borderClass: "border-teal-200 dark:border-teal-800",
  },
];

export function getGroupIconOption(icon?: string | null): GroupIconOption {
  return (
    GROUP_ICON_OPTIONS.find((opt) => opt.key === icon) ??
    GROUP_ICON_OPTIONS.find((opt) => opt.key === "users")!
  );
}

/**
 * Chuẩn hóa mã mời nhập từ người dùng (cắt khoảng trắng, bỏ dấu gạch nối, viết hoa).
 */
export function normalizeInviteCode(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

/**
 * Kiểm tra định dạng mã mời 6 ký tự chữ in hoa + số.
 */
export function isValidInviteCodeFormat(raw: string): boolean {
  const code = normalizeInviteCode(raw);
  return /^[A-Z0-9]{6}$/.test(code);
}

/**
 * Sinh mã mời ngẫu nhiên 6 ký tự (chữ in hoa + số, không chứa 0/O/1/I).
 */
export function generateInviteCode(
  length: number = INVITE_CODE_LENGTH
): string {
  const alphabetLen = INVITE_CODE_ALPHABET.length; // 32 (lũy thừa của 2 -> chia đều 100% không lệch phân phối)
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += INVITE_CODE_ALPHABET[bytes[i] % alphabetLen];
  }
  return result;
}

export interface GroupMemberDTO {
  /** Mã định danh chuẩn hóa cho engine chia tiền/cấn trừ: `u:<userId>` hoặc `g:<guestId>` */
  participant_id: string;
  /** ID gốc trong DB (auth user id hoặc guest id) */
  user_id: string;
  /** True nếu là thành viên ảo không cần tài khoản TingVí */
  is_guest: boolean;
  full_name: string;
  avatar_url: string | null;
  role: GroupRole;
  joined_at: string;
  is_me: boolean;
  is_pro?: boolean;
  bank_bin?: string | null;
  bank_account_no?: string | null;
  bank_account_name?: string | null;
}

export interface GroupDTO {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  invite_code: string;
  created_by: string;
  group_mode: GroupMode;
  fund_balance: number;
  low_fund_threshold: number;
  my_role: GroupRole;
  member_count: number;
  max_members: number;
  members: GroupMemberDTO[];
  /** Số dư ròng của bạn trong nhóm Chia tiền (+ dư / - nợ) */
  my_net_balance?: number;
  /** Số yêu cầu xác nhận đã chuyển đang chờ bạn duyệt */
  pending_incoming_settlements_count?: number;
  created_at: string;
  updated_at: string;
}

export interface GroupExpenseSplitDTO {
  id: string;
  expense_id: string;
  user_id: string;
  share_amount: number;
  is_settled: boolean;
}

export interface GroupExpenseDTO {
  id: string;
  group_id: string;
  paid_by: string;
  entry_type: "split_bill" | "fund_deposit" | "fund_spend";
  title: string;
  category: string;
  total_amount: number;
  split_method: "equal" | "custom";
  note: string | null;
  expense_date: string;
  created_at: string;
  splits: GroupExpenseSplitDTO[];
}

export interface GroupSettlementDTO {
  id: string;
  group_id: string;
  from_user_id: string;
  to_user_id: string;
  amount: number;
  status: "pending" | "confirmed" | "rejected";
  note: string | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface GroupDetailPayload {
  group: GroupDTO;
  expenses: GroupExpenseDTO[];
  simplifiedDebts: {
    balances: Record<string, number>;
    transfers: SimplifiedTransfer[];
  };
  settlements: GroupSettlementDTO[];
}

export function normalizeGroupMode(raw: string | null | undefined): GroupMode {
  return raw === "fund" ? "fund" : "split";
}

export interface GroupPreviewDTO {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  memberCount: number;
  maxMembers: number;
  alreadyJoined: boolean;
}

export interface GroupContributionDTO {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  amount: number;
  paid_at: string;
}

/**
 * Tạo khóa tra cứu nhanh trạng thái "Tôi đã đóng" cho 1 thành viên ở 1 kỳ hóa đơn.
 */
export function makeContributionKey(
  itemId: string,
  dueDate: string,
  userId: string
): string {
  return `${itemId}:${dueDate}:${userId}`;
}

export interface ReminderRecipientCheckInput {
  itemId: string;
  itemOwnerUserId: string;
  groupId: string | null;
  dueDate: string;
  groupMemberIds: string[];
  reminderHourByUserId: Map<string, number | null | undefined>;
  contributedKeys: Set<string>;
  currentHourVn: number;
  force?: boolean;
}

export interface ReminderRecipientCheckResult {
  recipientUserIds: string[];
  skippedPaidCount: number;
  skippedHourCount: number;
}

/**
 * Logic thuần xác định danh sách thành viên cần nhận nhắc hạn cho 1 khoản chi:
 * - Khoản cá nhân (groupId = null): chỉ xét itemOwnerUserId.
 * - Khoản nhóm (groupId != null): xét toàn bộ thành viên trong groupMemberIds,
 *   tự động bỏ qua người đã tích "Tôi đã đóng" kỳ này và lọc theo reminder_hour riêng của từng người.
 */
export function resolveReminderRecipients(
  input: ReminderRecipientCheckInput
): ReminderRecipientCheckResult {
  const candidates =
    input.groupId && input.groupMemberIds.length > 0
      ? Array.from(new Set(input.groupMemberIds))
      : [input.itemOwnerUserId];

  const recipientUserIds: string[] = [];
  let skippedPaidCount = 0;
  let skippedHourCount = 0;

  for (const userId of candidates) {
    if (
      input.groupId &&
      input.contributedKeys.has(
        makeContributionKey(input.itemId, input.dueDate, userId)
      )
    ) {
      skippedPaidCount += 1;
      continue;
    }

    const userHour = input.reminderHourByUserId.get(userId);
    if (!input.force && !isReminderHourMatch(userHour, input.currentHourVn)) {
      skippedHourCount += 1;
      continue;
    }

    recipientUserIds.push(userId);
  }

  return {
    recipientUserIds,
    skippedPaidCount,
    skippedHourCount,
  };
}
