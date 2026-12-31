import type { ItemStatus, ItemType } from "@/types/database";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";

export interface GamificationPaymentInput {
  paid_at: string;
  due_date_snapshot: string;
}

export interface GamificationItemInput {
  item_type: ItemType;
  status: ItemStatus;
  next_due_date: string;
}

export interface GamificationInput {
  payments: GamificationPaymentInput[];
  items: GamificationItemInput[];
  groupsCount: number;
  hasBankConfig: boolean;
  todayIso?: string;
}

export type BadgeIconKey =
  | "check"
  | "flame"
  | "crown"
  | "shield"
  | "users"
  | "qr";

export interface GamificationBadge {
  id: string;
  name: string;
  description: string;
  iconKey: BadgeIconKey;
  colorClass: string;
  unlocked: boolean;
  current: number;
  target: number;
  progressPercent: number;
}

export interface GamificationSummary {
  currentStreak: number;
  bestStreak: number;
  onTimeCount: number;
  totalPaidCount: number;
  cancelledTrialsCount: number;
  groupsCount: number;
  badges: GamificationBadge[];
  unlockedBadgesCount: number;
}

/**
 * Đổi timestamp ISO sang ngày YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 */
function toVnDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp.slice(0, 10);
  }
  return getTodayInHoChiMinh(date);
}

/**
 * Tính chuỗi đóng đúng hạn (Streak), 4 chỉ số cá nhân & 6 huy hiệu thành tích TingVí.
 * - Một kỳ thanh toán được tính là "đúng hạn" nếu ngày đóng (giờ VN) <= due_date_snapshot.
 * - Chuỗi lửa hiện tại bị đặt về 0 nếu đang có khoản hoạt động nào quá hạn hôm nay.
 */
export function computeGamification(
  input: GamificationInput
): GamificationSummary {
  const today = input.todayIso ?? getTodayInHoChiMinh();

  // Sắp xếp lịch sử thanh toán tăng dần theo thời gian đóng để tính chuỗi chính xác
  const sortedPayments = [...input.payments].sort(
    (a, b) => Date.parse(a.paid_at) - Date.parse(b.paid_at)
  );

  let onTimeCount = 0;
  let runningStreak = 0;
  let bestStreak = 0;

  for (const payment of sortedPayments) {
    const paidDateVn = toVnDate(payment.paid_at);
    const isOnTime = paidDateVn <= payment.due_date_snapshot;
    if (isOnTime) {
      onTimeCount += 1;
      runningStreak += 1;
      if (runningStreak > bestStreak) {
        bestStreak = runningStreak;
      }
    } else {
      runningStreak = 0;
    }
  }

  // Nếu đang có hóa đơn cố định/gói đăng ký hoạt động bị quá hạn -> chuỗi hiện tại tạm ngắt
  const hasOverdueActiveBill = input.items.some(
    (item) =>
      item.status === "active" &&
      item.item_type !== "trial" &&
      item.next_due_date < today
  );

  const currentStreak = hasOverdueActiveBill ? 0 : runningStreak;

  const cancelledTrialsCount = input.items.filter(
    (item) => item.item_type === "trial" && item.status === "cancelled"
  ).length;

  const groupsCount = Math.max(0, input.groupsCount);

  const makeBadge = (params: {
    id: string;
    name: string;
    description: string;
    iconKey: BadgeIconKey;
    colorClass: string;
    current: number;
    target: number;
  }): GamificationBadge => {
    const clampedCurrent = Math.max(0, params.current);
    const unlocked = clampedCurrent >= params.target;
    const progressPercent = Math.min(
      100,
      Math.round((clampedCurrent / params.target) * 100)
    );
    return {
      ...params,
      current: Math.min(clampedCurrent, params.target),
      unlocked,
      progressPercent,
    };
  };

  const badges: GamificationBadge[] = [
    makeBadge({
      id: "first-step",
      name: "Bước đầu gọn ví",
      description: "Hoàn thành kỳ thanh toán đúng hạn đầu tiên.",
      iconKey: "check",
      colorClass: "from-emerald-400 to-teal-500",
      current: onTimeCount,
      target: 1,
    }),
    makeBadge({
      id: "streak-3",
      name: "Chuỗi lửa 3 kỳ",
      description: "Đóng đúng hạn 3 kỳ liên tiếp không trễ ngày nào.",
      iconKey: "flame",
      colorClass: "from-amber-400 to-orange-500",
      current: bestStreak,
      target: 3,
    }),
    makeBadge({
      id: "streak-10",
      name: "Bậc thầy đúng hạn",
      description: "Chạm mốc kỷ lục 10 kỳ đóng đúng hạn liên tiếp.",
      iconKey: "crown",
      colorClass: "from-yellow-400 to-amber-500",
      current: bestStreak,
      target: 10,
    }),
    makeBadge({
      id: "trial-hunter",
      name: "Thợ săn Trial",
      description: "Chặn kịp ít nhất 1 gói Dùng thử trước khi bị trừ tiền oan.",
      iconKey: "shield",
      colorClass: "from-rose-400 to-pink-500",
      current: cancelledTrialsCount,
      target: 1,
    }),
    makeBadge({
      id: "team-player",
      name: "Đồng đội siêu xịn",
      description: "Tạo hoặc tham gia ít nhất 1 Nhóm chung trên TingVí.",
      iconKey: "users",
      colorClass: "from-sky-400 to-blue-500",
      current: groupsCount,
      target: 1,
    }),
    makeBadge({
      id: "qr-pro",
      name: "Chủ xị VietQR",
      description: "Thiết lập tài khoản ngân hàng tạo thẻ chia tiền VietQR.",
      iconKey: "qr",
      colorClass: "from-violet-400 to-purple-500",
      current: input.hasBankConfig ? 1 : 0,
      target: 1,
    }),
  ];

  return {
    currentStreak,
    bestStreak,
    onTimeCount,
    totalPaidCount: sortedPayments.length,
    cancelledTrialsCount,
    groupsCount,
    badges,
    unlockedBadgesCount: badges.filter((b) => b.unlocked).length,
  };
}
