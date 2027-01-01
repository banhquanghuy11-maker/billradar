import { formatVND } from "@/src/lib/billing-date";

export type DebtDirection = "lent" | "borrowed";

export interface PersonalDebtDTO {
  id: string;
  user_id: string;
  direction: DebtDirection;
  person_name: string;
  amount: number;
  note: string;
  due_date: string | null;
  wallet_id: string | null;
  wallet_name?: string | null;
  is_settled: boolean;
  settled_at: string | null;
  created_at: string;
}

export interface DebtSummary {
  lentOpenTotal: number;
  borrowedOpenTotal: number;
  lentOpenCount: number;
  borrowedOpenCount: number;
  settledCount: number;
  netBalance: number;
}

export function normalizeDebtDirection(val: unknown): DebtDirection {
  return val === "borrowed" ? "borrowed" : "lent";
}

/**
 * Tổng hợp số tiền đang cho mượn và đang đi mượn (chỉ tính các khoản chưa tất toán).
 */
export function computeDebtSummary(
  debts: Array<Pick<PersonalDebtDTO, "direction" | "amount" | "is_settled">>
): DebtSummary {
  let lentOpenTotal = 0;
  let borrowedOpenTotal = 0;
  let lentOpenCount = 0;
  let borrowedOpenCount = 0;
  let settledCount = 0;

  for (const d of debts) {
    const amount = Math.max(0, Math.round(Number(d.amount) || 0));
    if (d.is_settled) {
      settledCount += 1;
      continue;
    }
    if (d.direction === "borrowed") {
      borrowedOpenTotal += amount;
      borrowedOpenCount += 1;
    } else {
      lentOpenTotal += amount;
      lentOpenCount += 1;
    }
  }

  return {
    lentOpenTotal,
    borrowedOpenTotal,
    lentOpenCount,
    borrowedOpenCount,
    settledCount,
    netBalance: lentOpenTotal - borrowedOpenTotal,
  };
}

/**
 * Soạn sẵn tin nhắn tiếng Việt lịch sự, nhẹ nhàng để sao chép dán thẳng Zalo / Messenger.
 */
export function buildPoliteDebtReminder(params: {
  personName: string;
  amount: number;
  note?: string | null;
  dueDate?: string | null;
}): string {
  const name = params.personName.trim() || "bạn";
  const amountText = formatVND(Math.max(0, Math.round(params.amount)));
  const cleanNote = params.note?.trim();
  const reasonPart = cleanNote ? ` (${cleanNote})` : "";
  let datePart = "";
  if (params.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)) {
    const [, m, d] = params.dueDate.split("-");
    datePart = ` (hẹn ${d}/${m})`;
  }

  return `Ê ${name} ơi, nhắn nhẹ xíu nha 😊 Hôm trước mình có ứng hộ ${amountText}${reasonPart}${datePart}. Lúc nào tiện thì gửi lại giúp mình nhé, cảm ơn ${name} nhiều! 💚`;
}

export interface QuickPinSeed {
  title: string;
  amount: number;
  category: string;
  type: "expense" | "income";
  emoji: string;
  sort_order: number;
}

export const DEFAULT_QUICK_PINS: QuickPinSeed[] = [
  {
    title: "Cà phê",
    amount: 20000,
    category: "snack",
    type: "expense",
    emoji: "☕",
    sort_order: 1,
  },
  {
    title: "Ăn trưa",
    amount: 35000,
    category: "food",
    type: "expense",
    emoji: "🍜",
    sort_order: 2,
  },
  {
    title: "Đổ xăng",
    amount: 50000,
    category: "transport",
    type: "expense",
    emoji: "⛽",
    sort_order: 3,
  },
  {
    title: "Trà sữa",
    amount: 35000,
    category: "snack",
    type: "expense",
    emoji: "🧋",
    sort_order: 4,
  },
];
