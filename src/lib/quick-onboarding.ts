/**
 * Quản lý trạng thái luồng "Nhập môn 20 giây" (Welcome 1 bước + Spotlight Tour 3 bước)
 * tách biệt theo từng `userId` trong localStorage để mỗi tài khoản mới chỉ thấy đúng 1 lần.
 */

export const WELCOME_BUDGET_PRESETS = [
  { label: "3 triệu", value: 3_000_000 },
  { label: "5 triệu", value: 5_000_000 },
  { label: "8 triệu", value: 8_000_000 },
  { label: "10 triệu", value: 10_000_000 },
] as const;

export interface QuickSpotlightStep {
  id: "daily_allowance" | "quick_add" | "bottom_nav";
  title: string;
  description: string;
  /** Thứ tự selector ưu tiên (chọn phần tử đầu tiên đang hiển thị có kích thước > 0) */
  selectors: readonly string[];
}

export const QUICK_SPOTLIGHT_STEPS: readonly QuickSpotlightStep[] = [
  {
    id: "daily_allowance",
    title: "Hôm nay được tiêu",
    description:
      "Mỗi sáng chỉ cần liếc con số này để biết hôm nay tiêu bao nhiêu cho khỏi hụt cuối tháng.",
    selectors: ['[data-tour="daily-allowance"]'],
  },
  {
    id: "quick_add",
    title: "Ghi nhanh trong 3 giây",
    description:
      "Vừa trả tiền cơm, cà phê hay đổ xăng — chạm 1 cái là ghi xong trong 3 giây. Bấm nhầm có nút Hoàn tác.",
    selectors: ['[data-tour="quick-add"]', '[data-tour="quick-add-fab"]'],
  },
  {
    id: "bottom_nav",
    title: "Đủ tính năng ở thanh này",
    description:
      "Theo dõi trả góp, vay nợ, chia tiền đi ăn nhóm (có sẵn QR) đều nằm gọn ở thanh này.",
    selectors: ['[data-tour="bottom-nav"]', '[data-tour="desktop-nav"]'],
  },
] as const;

export function getOnboardingStorageKey(userId: string): string {
  return `tingvi_onboarding_done_${userId}`;
}

export function getQuickTourStorageKey(userId: string): string {
  return `tingvi_quick_tour_done_${userId}`;
}

export function hasCompletedOnboardingLocal(userId: string): boolean {
  if (!userId || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(getOnboardingStorageKey(userId)) === "true";
  } catch {
    return false;
  }
}

export function markOnboardingCompletedLocal(userId: string): void {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getOnboardingStorageKey(userId), "true");
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

export function hasCompletedQuickTourLocal(userId: string): boolean {
  if (!userId || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(getQuickTourStorageKey(userId)) === "true";
  } catch {
    return false;
  }
}

export function markQuickTourCompletedLocal(userId: string): void {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getQuickTourStorageKey(userId), "true");
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

/**
 * Màn hình khởi động 1 bước chỉ tự bật khi:
 * - Có `userId` hợp lệ
 * - Tài khoản chưa xong onboarding (cả DB lẫn localStorage của user đó)
 * - Tài khoản chưa có giao dịch nào (người mới hoàn toàn)
 */
export function shouldAutoShowWelcomeOnboarding(params: {
  userId: string;
  dbOnboardingCompleted: boolean;
  localOnboardingDone: boolean;
  hasTransactions: boolean;
}): boolean {
  if (!params.userId.trim()) return false;
  if (params.dbOnboardingCompleted) return false;
  if (params.localOnboardingDone) return false;
  if (params.hasTransactions) return false;
  return true;
}

/**
 * Tính nhanh mức chi gợi ý mỗi ngày từ tổng dự kiến tháng để hiển thị ngay trên modal khởi động.
 */
export function estimateDailyBudgetPreview(
  plannedAmountVnd: number,
  remainingDaysInMonth: number
): number {
  const safeAmount = Math.max(0, Math.round(Number(plannedAmountVnd) || 0));
  const safeDays = Math.max(1, Math.trunc(Number(remainingDaysInMonth) || 1));
  if (safeAmount <= 0) return 0;
  return Math.floor(safeAmount / safeDays);
}

export interface SpotlightCutoutBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Tính vị trí thẻ chú thích đèn rọi an toàn tuyệt đối trên mobile 360px–430px:
 * - Không tràn mép trái/phải (cách biên tối thiểu 12px)
 * - Không bị thanh đáy hoặc cạnh màn hình che mất nút "Tiếp theo / Đã hiểu"
 */
export function computeQuickSpotlightPlacement(params: {
  viewportWidth: number;
  viewportHeight: number;
  cutout: SpotlightCutoutBox;
  cardHeight: number;
}): { width: number; top: number; left: number } {
  const { viewportWidth, viewportHeight, cutout, cardHeight } = params;
  const isMobile = viewportWidth < 768;
  const width = Math.min(340, Math.max(240, viewportWidth - 24));
  const isBottomTarget = cutout.y + cutout.h > viewportHeight - 110;
  // Chừa thêm khoảng thoáng cho nút [+] tròn nổi (-mt-6) trên thanh điều hướng di động
  const gap = isBottomTarget && isMobile ? 24 : 14;
  const safeTop = 16;
  const safeBottom = isBottomTarget ? 16 : isMobile ? 84 : 20;
  const maxAllowedTop = Math.max(safeTop, viewportHeight - safeBottom - cardHeight);

  let top: number;
  if (isBottomTarget) {
    top = Math.max(safeTop, Math.min(maxAllowedTop, cutout.y - gap - cardHeight));
  } else {
    const spaceBelow = viewportHeight - safeBottom - (cutout.y + cutout.h + gap);
    const spaceAbove = cutout.y - gap - safeTop;
    if (spaceBelow >= cardHeight) {
      top = cutout.y + cutout.h + gap;
    } else if (spaceAbove >= cardHeight) {
      top = cutout.y - gap - cardHeight;
    } else if (spaceBelow >= spaceAbove) {
      top = Math.min(maxAllowedTop, cutout.y + cutout.h + gap);
    } else {
      top = Math.max(safeTop, cutout.y - gap - cardHeight);
    }
    top = Math.max(safeTop, Math.min(maxAllowedTop, top));
  }

  const preferredLeft = isMobile
    ? (viewportWidth - width) / 2
    : cutout.x + cutout.w / 2 - width / 2;
  const left = Math.max(12, Math.min(viewportWidth - width - 12, preferredLeft));

  return { width, top, left };
}
