import {
  calculateStackedProExpiry,
  isLifetimeProExpiry,
} from "@/src/lib/pro-plans";
import type { Json } from "@/types/database";

export type RewardCode =
  | "pro_3d"
  | "pro_7d"
  | "excel_export_1x"
  | "streak_freeze_1x";

export interface RewardShopItem {
  code: RewardCode;
  title: string;
  shortTitle: string;
  emoji: string;
  points: number;
  description: string;
  badge?: string;
  durationDays?: number;
}

export const PRO_3D_POINTS_TARGET = 150;

export const REWARD_SHOP_ITEMS: RewardShopItem[] = [
  {
    code: "pro_3d",
    title: "Thẻ TingVí Pro 3 ngày",
    shortTitle: "Pro 3 ngày",
    emoji: "👑",
    points: 150,
    durationDays: 3,
    badge: "Phổ biến",
    description:
      "Mở toàn bộ tính năng Pro trong 3 ngày (cộng dồn nếu đang còn hạn).",
  },
  {
    code: "pro_7d",
    title: "Thẻ TingVí Pro 7 ngày",
    shortTitle: "Pro 7 ngày",
    emoji: "⚡",
    points: 300,
    durationDays: 7,
    badge: "Tiết kiệm",
    description:
      "Dùng toàn bộ tính năng Pro trọn 1 tuần (cộng dồn vào hạn hiện tại).",
  },
  {
    code: "excel_export_1x",
    title: "+1 lượt Xuất báo cáo Excel",
    shortTitle: "+1 lượt Excel",
    emoji: "📊",
    points: 100,
    description:
      "Cho phép tài khoản Miễn phí tải 1 bảng chi tiêu mở thẳng trên Excel.",
  },
  {
    code: "streak_freeze_1x",
    title: "+1 Khiên bảo vệ chuỗi Streak",
    shortTitle: "+1 Khiên chuỗi",
    emoji: "🛡️",
    points: 80,
    description:
      "Tự động cứu chuỗi ghi chi tiêu khi bạn lỡ quên ghi 1 ngày.",
  },
];

export const REWARD_SHOP_MAP: Record<RewardCode, RewardShopItem> = {
  pro_3d: REWARD_SHOP_ITEMS[0],
  pro_7d: REWARD_SHOP_ITEMS[1],
  excel_export_1x: REWARD_SHOP_ITEMS[2],
  streak_freeze_1x: REWARD_SHOP_ITEMS[3],
};

export interface EarnPointsTip {
  id: string;
  emoji: string;
  title: string;
  rewardLabel: string;
}

export const EARN_POINTS_TIPS: EarnPointsTip[] = [
  {
    id: "log_tx",
    emoji: "✍️",
    title: "Ghi chi tiêu / thu nhập mỗi ngày",
    rewardLabel: "+5 đến +10 điểm",
  },
  {
    id: "pay_bill",
    emoji: "✅",
    title: "Đóng hóa đơn định kỳ đúng hạn",
    rewardLabel: "+10 điểm",
  },
  {
    id: "under_budget",
    emoji: "🎯",
    title: "Giữ chi tiêu trong hạn mức ngày",
    rewardLabel: "+15 điểm",
  },
  {
    id: "streak",
    emoji: "🔥",
    title: "Duy trì chuỗi Streak 3 ngày / 7 ngày",
    rewardLabel: "+20 điểm",
  },
];

export function isValidRewardCode(raw: unknown): raw is RewardCode {
  return (
    raw === "pro_3d" ||
    raw === "pro_7d" ||
    raw === "excel_export_1x" ||
    raw === "streak_freeze_1x"
  );
}

export function getRewardShopItem(code: unknown): RewardShopItem | null {
  if (!isValidRewardCode(code)) return null;
  return REWARD_SHOP_MAP[code];
}

export function isLifetimeProProfile(params: {
  plan?: string | null;
  proExpiresAt?: string | null;
  now?: Date;
}): boolean {
  if (params.plan !== "pro") return false;
  if (!params.proExpiresAt) return true;
  return isLifetimeProExpiry(params.proExpiresAt, params.now);
}

export function computePro3dProgress(currentPoints: number): {
  current: number;
  target: number;
  remaining: number;
  percent: number;
  canRedeem: boolean;
} {
  const safe = Math.max(0, Math.trunc(Number(currentPoints) || 0));
  const target = PRO_3D_POINTS_TARGET;
  const remaining = Math.max(0, target - safe);
  const percent = Math.min(100, Math.round((safe / target) * 100));
  return {
    current: safe,
    target,
    remaining,
    percent,
    canRedeem: safe >= target,
  };
}

export interface EvaluateRedeemInput {
  rewardCode: unknown;
  currentPoints: number;
  plan?: string | null;
  proExpiresAt?: string | null;
  currentExcelCredits?: number;
  currentStreakFreezes?: number;
  now?: Date;
}

export type EvaluateRedeemResult =
  | {
      ok: false;
      reason: "INVALID_REWARD" | "ALREADY_LIFETIME" | "INSUFFICIENT_POINTS";
      error: string;
      missingPoints?: number;
    }
  | {
      ok: true;
      item: RewardShopItem;
      pointsSpent: number;
      nextPoints: number;
      nextPlan: "free" | "pro";
      nextProExpiresAt: string | null;
      nextExcelCredits: number;
      nextStreakFreezes: number;
      metadata: Json;
      successMessage: string;
    };

/**
 * Hàm thuần kiểm tra điều kiện và tính trạng thái sau khi đổi quà bằng Điểm Ting.
 */
export function evaluateRewardRedemption(
  input: EvaluateRedeemInput
): EvaluateRedeemResult {
  const item = getRewardShopItem(input.rewardCode);
  if (!item) {
    return {
      ok: false,
      reason: "INVALID_REWARD",
      error: "Phần thưởng không hợp lệ.",
    };
  }

  const now = input.now ?? new Date();
  const safePoints = Math.max(0, Math.trunc(Number(input.currentPoints) || 0));
  const safeExcel = Math.max(
    0,
    Math.trunc(Number(input.currentExcelCredits) || 0)
  );
  const safeFreezes = Math.max(
    0,
    Math.trunc(Number(input.currentStreakFreezes) || 0)
  );
  const currentPlan: "free" | "pro" = input.plan === "pro" ? "pro" : "free";
  const currentExpiresAt = input.proExpiresAt ?? null;

  const isProDayReward = item.code === "pro_3d" || item.code === "pro_7d";
  if (
    isProDayReward &&
    isLifetimeProProfile({
      plan: currentPlan,
      proExpiresAt: currentExpiresAt,
      now,
    })
  ) {
    return {
      ok: false,
      reason: "ALREADY_LIFETIME",
      error: "Bạn đang sở hữu TingVí Pro Trọn đời rồi",
    };
  }

  if (safePoints < item.points) {
    const missing = item.points - safePoints;
    return {
      ok: false,
      reason: "INSUFFICIENT_POINTS",
      missingPoints: missing,
      error: `Còn thiếu ${missing} Điểm Ting để đổi ${item.shortTitle}.`,
    };
  }

  const nextPoints = safePoints - item.points;

  if (isProDayReward) {
    const days = item.durationDays ?? 3;
    const nextExpiry = calculateStackedProExpiry(currentExpiresAt, days, now);
    return {
      ok: true,
      item,
      pointsSpent: item.points,
      nextPoints,
      nextPlan: "pro",
      nextProExpiresAt: nextExpiry,
      nextExcelCredits: safeExcel,
      nextStreakFreezes: safeFreezes,
      metadata: {
        days_added: days,
        previous_expires_at: currentExpiresAt,
        next_expires_at: nextExpiry,
      },
      successMessage: `🎉 Đã kích hoạt ${item.title}! Chúc bạn trải nghiệm vui vẻ.`,
    };
  }

  if (item.code === "excel_export_1x") {
    const nextExcel = safeExcel + 1;
    return {
      ok: true,
      item,
      pointsSpent: item.points,
      nextPoints,
      nextPlan: currentPlan,
      nextProExpiresAt: currentExpiresAt,
      nextExcelCredits: nextExcel,
      nextStreakFreezes: safeFreezes,
      metadata: { credits_added: 1, next_credits: nextExcel },
      successMessage: `📊 Đã cộng +1 lượt Xuất Excel miễn phí (hiện có ${nextExcel} lượt)!`,
    };
  }

  const nextFreezes = safeFreezes + 1;
  return {
    ok: true,
    item,
    pointsSpent: item.points,
    nextPoints,
    nextPlan: currentPlan,
    nextProExpiresAt: currentExpiresAt,
    nextExcelCredits: safeExcel,
    nextStreakFreezes: nextFreezes,
    metadata: { freezes_added: 1, next_freezes: nextFreezes },
    successMessage: `🛡️ Đã thêm +1 Khiên bảo vệ chuỗi (hiện có ${nextFreezes} khiên)!`,
  };
}
