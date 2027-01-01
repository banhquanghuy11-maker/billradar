import {
  calculateDaysLeft,
  getTodayInHoChiMinh,
} from "@/src/lib/billing-date";
import type { WalletColorKey } from "@/src/lib/wallets";

export interface PiggyBankDTO {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  icon: string;
  color: WalletColorKey;
  cover_url: string | null;
  deadline_date: string | null;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface PiggyLogDTO {
  id: string;
  piggy_bank_id: string;
  user_id: string;
  wallet_id: string | null;
  wallet_name?: string | null;
  amount: number;
  note: string;
  created_at: string;
}

export const PIGGY_ICON_OPTIONS = [
  { key: "📱", label: "Điện thoại" },
  { key: "✈️", label: "Du lịch" },
  { key: "🏍️", label: "Xe cộ" },
  { key: "🎁", label: "Quà tặng" },
  { key: "🏠", label: "Nhà cửa" },
  { key: "🐷", label: "Heo đất" },
];

export const PIGGY_QUICK_DEPOSITS = [
  { amount: 20_000, label: "+20k" },
  { amount: 50_000, label: "+50k" },
  { amount: 100_000, label: "+100k" },
  { amount: 500_000, label: "+500k" },
];

export function resolvePiggyEmoji(icon: string | null | undefined): string {
  if (!icon) return "🐷";
  if (icon === "piggy") return "🐷";
  if (icon === "phone") return "📱";
  if (icon === "travel") return "✈️";
  if (icon === "bike") return "🏍️";
  if (icon === "gift") return "🎁";
  if (icon === "home") return "🏠";
  return icon;
}

export function formatShortCompactVnd(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  if (abs >= 1_000_000) {
    const tr = abs / 1_000_000;
    const text = Number.isInteger(tr)
      ? String(tr)
      : tr.toFixed(1).replace(/\.0$/, "");
    return `${text}tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(abs / 1_000)}k`;
  }
  return `${abs}đ`;
}

export interface PiggyProgressStats {
  percent: number;
  remaining: number;
  completed: boolean;
  daysLeft: number | null;
  dailyNeed: number | null;
}

export function calculatePiggyStats(
  piggy: Pick<PiggyBankDTO, "current_amount" | "target_amount" | "deadline_date">,
  todayISO: string = getTodayInHoChiMinh()
): PiggyProgressStats {
  const target = Math.max(1, Math.round(piggy.target_amount || 1));
  const current = Math.max(0, Math.round(piggy.current_amount || 0));
  const remaining = Math.max(0, target - current);
  const completed = current >= target;
  const percent = Math.min(100, Math.round((current / target) * 100));

  let daysLeft: number | null = null;
  let dailyNeed: number | null = null;

  if (piggy.deadline_date && !completed) {
    const rawDays = calculateDaysLeft(piggy.deadline_date, todayISO);
    daysLeft = Math.max(1, rawDays);
    dailyNeed = Math.ceil(remaining / daysLeft);
  }

  return {
    percent,
    remaining,
    completed,
    daysLeft,
    dailyNeed,
  };
}
