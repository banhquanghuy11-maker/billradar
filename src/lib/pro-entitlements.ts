/**
 * Cấu hình tập trung duy nhất cho quyền lợi Miễn phí vs TingVí Pro
 * (dùng chung cho cả Server API lẫn Giao diện Client).
 */

export const PRO_LIMIT_REACHED_CODE = "PRO_LIMIT_REACHED" as const;

export type ProEntitlementFeature =
  | "wallets"
  | "piggy"
  | "budgets"
  | "excel_export"
  | "royal_outfit"
  | "vip_story";

export type LimitedResourceFeature = "wallets" | "piggy" | "budgets";

export interface EntitlementLimits {
  maxWallets: number | null;
  maxPiggyBanks: number | null;
  maxCategoryBudgets: number | null;
  coinMultiplier: number;
  maxDailyCoins: number;
  maxStreakFreezes: number;
  monthlyProFreezeGrant: number;
  royalOutfitsUnlocked: boolean;
  excelExportUnlocked: boolean;
  vipStoryThemesUnlocked: boolean;
}

export const FREE_LIMITS: EntitlementLimits = {
  maxWallets: 3,
  maxPiggyBanks: 3, // Chỉ tính các ống heo đang mở (chưa hoàn thành)
  maxCategoryBudgets: 3,
  coinMultiplier: 1,
  maxDailyCoins: 60,
  maxStreakFreezes: 3,
  monthlyProFreezeGrant: 0,
  royalOutfitsUnlocked: false,
  excelExportUnlocked: false,
  vipStoryThemesUnlocked: false,
};

export const PRO_LIMITS: EntitlementLimits = {
  maxWallets: null, // Không giới hạn
  maxPiggyBanks: null, // Không giới hạn
  maxCategoryBudgets: null, // Không giới hạn
  coinMultiplier: 2,
  maxDailyCoins: 120,
  maxStreakFreezes: 6,
  monthlyProFreezeGrant: 2,
  royalOutfitsUnlocked: true,
  excelExportUnlocked: true,
  vipStoryThemesUnlocked: true,
};

/**
 * Kiểm tra người dùng có đang còn hạn TingVí Pro dựa trên `proExpiresAt` hay không.
 */
export function isProUser(
  proExpiresAt?: string | null,
  now: Date = new Date()
): boolean {
  if (!proExpiresAt) return false;
  const expiresMs = Date.parse(proExpiresAt);
  if (!Number.isFinite(expiresMs)) return false;
  return expiresMs > now.getTime();
}

export function getEntitlementLimits(isPro: boolean): EntitlementLimits {
  return isPro ? PRO_LIMITS : FREE_LIMITS;
}

export function getResourceLimit(
  feature: LimitedResourceFeature,
  isPro: boolean
): number | null {
  const limits = getEntitlementLimits(isPro);
  if (feature === "wallets") return limits.maxWallets;
  if (feature === "piggy") return limits.maxPiggyBanks;
  return limits.maxCategoryBudgets;
}

export function canCreateLimitedResource(
  feature: LimitedResourceFeature,
  currentCount: number,
  isPro: boolean
): {
  allowed: boolean;
  limit: number | null;
  remaining: number | null;
} {
  const limit = getResourceLimit(feature, isPro);
  if (limit === null) {
    return { allowed: true, limit: null, remaining: null };
  }
  const safeCount = Math.max(0, Math.trunc(currentCount));
  return {
    allowed: safeCount < limit,
    limit,
    remaining: Math.max(0, limit - safeCount),
  };
}

/**
 * Trả về chuỗi tháng hiện tại theo giờ Việt Nam (`Asia/Ho_Chi_Minh`) định dạng `YYYY-MM`.
 */
export function getCurrentVnYearMonth(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "2027";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

/**
 * Kiểm tra điều kiện tự động tặng +2 Khiên giữ chuỗi đầu mỗi tháng cho thành viên Pro
 * (tối đa giữ 6 khiên).
 */
export function evaluateMonthlyProFreezeGrant(params: {
  isPro: boolean;
  lastGrantMonth: string | null | undefined;
  currentFreezes: number;
  currentMonth?: string;
}): {
  eligible: boolean;
  grantedAmount: number;
  nextFreezes: number;
  grantMonth: string;
} {
  const grantMonth = params.currentMonth ?? getCurrentVnYearMonth();
  const safeCurrent = Math.max(0, Math.trunc(params.currentFreezes || 0));

  if (!params.isPro) {
    return {
      eligible: false,
      grantedAmount: 0,
      nextFreezes: safeCurrent,
      grantMonth,
    };
  }

  if (params.lastGrantMonth === grantMonth) {
    return {
      eligible: false,
      grantedAmount: 0,
      nextFreezes: safeCurrent,
      grantMonth,
    };
  }

  const maxCap = PRO_LIMITS.maxStreakFreezes;
  const grantQty = PRO_LIMITS.monthlyProFreezeGrant;
  const nextFreezes = Math.min(maxCap, safeCurrent + grantQty);
  const grantedAmount = Math.max(0, nextFreezes - safeCurrent);

  return {
    eligible: true,
    grantedAmount,
    nextFreezes,
    grantMonth,
  };
}

export function buildProLimitReachedBody(feature: ProEntitlementFeature): {
  error: string;
  code: typeof PRO_LIMIT_REACHED_CODE;
  feature: ProEntitlementFeature;
} {
  if (feature === "excel_export") {
    return {
      error:
        "Xuất bảng chi tiêu Excel là đặc quyền của TingVí Pro. Nâng cấp để tải ngay chỉ 1 chạm nhé!",
      code: PRO_LIMIT_REACHED_CODE,
      feature,
    };
  }
  if (feature === "royal_outfit") {
    return {
      error:
        "Bộ phụ kiện Hoàng gia được mở khóa sẵn cho thành viên TingVí Pro!",
      code: PRO_LIMIT_REACHED_CODE,
      feature,
    };
  }
  if (feature === "vip_story") {
    return {
      error:
        "Khung ảnh Tổng kết VIP dành riêng cho thành viên TingVí Pro!",
      code: PRO_LIMIT_REACHED_CODE,
      feature,
    };
  }
  return {
    error:
      "Bản miễn phí hỗ trợ tối đa 3 mục. Nâng cấp TingVí Pro để tạo không giới hạn nhé!",
    code: PRO_LIMIT_REACHED_CODE,
    feature,
  };
}
