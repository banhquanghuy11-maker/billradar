import type { ProPlanCode, ProPlanType } from "@/types/database";

export interface ProPlanConfig {
  type: ProPlanType;
  legacyCode: ProPlanCode;
  name: string;
  shortLabel: string;
  price: number;
  originalPrice: number | null;
  durationDays: number;
  durationLabel: string;
  tagline: string;
  badge: string | null;
  popularLabel: string | null;
  isDefault: boolean;
  isLifetime: boolean;
}

export const PRO_VIP_PLANS: Record<ProPlanType, ProPlanConfig> = {
  monthly: {
    type: "monthly",
    legacyCode: "pro_month",
    name: "Gói Tháng",
    shortLabel: "1 Tháng",
    price: 19_000,
    originalPrice: null,
    durationDays: 30,
    durationLabel: "30 ngày",
    tagline: "Chỉ bằng nửa ly trà sữa",
    badge: null,
    popularLabel: null,
    isDefault: false,
    isLifetime: false,
  },
  yearly: {
    type: "yearly",
    legacyCode: "pro_year",
    name: "Gói Năm",
    shortLabel: "1 Năm",
    price: 119_000,
    originalPrice: 228_000,
    durationDays: 365,
    durationLabel: "365 ngày",
    tagline: "Chỉ ~10k/tháng cả năm",
    badge: "🔥 Tiết kiệm 48%",
    popularLabel: "🔥 Phổ biến nhất",
    isDefault: true,
    isLifetime: false,
  },
  lifetime: {
    type: "lifetime",
    legacyCode: "pro_lifetime",
    name: "Gói Trọn đời",
    shortLabel: "Trọn đời",
    price: 249_000,
    originalPrice: null,
    durationDays: 36_500,
    durationLabel: "Dùng mãi mãi",
    tagline: "Trả 1 lần · Dùng mãi mãi",
    badge: "👑 VIP",
    popularLabel: "👑 VIP",
    isDefault: false,
    isLifetime: true,
  },
};

export const PRO_VIP_PLAN_LIST: ProPlanConfig[] = [
  PRO_VIP_PLANS.monthly,
  PRO_VIP_PLANS.yearly,
  PRO_VIP_PLANS.lifetime,
];

export const DEFAULT_PRO_PLAN_TYPE: ProPlanType = "yearly";

export interface ProComparisonRow {
  label: string;
  freeValue: string;
  proValue: string;
}

export const PRO_COMPARISON_ROWS: ProComparisonRow[] = [
  {
    label: "Ghi chi tiêu giọng nói & Hóa đơn định kỳ",
    freeValue: "Có",
    proValue: "Có",
  },
  {
    label: "Số lượng Ống heo & Ví tiền",
    freeValue: "Tối đa 3",
    proValue: "Không giới hạn",
  },
  {
    label: "Tốc độ nhận Xu nuôi Bé Ví",
    freeValue: "1x",
    proValue: "x2 Xu mỗi ngày",
  },
  {
    label: "Bộ Vương miện & Phụ kiện Hoàng gia",
    freeValue: "Khóa",
    proValue: "Mở khóa sẵn",
  },
  {
    label: "Khiên giữ chuỗi lửa",
    freeValue: "Mua bằng Xu",
    proValue: "Tặng 2 khiên/tháng",
  },
  {
    label: "Khung ảnh khoe VIP & Xuất báo cáo Excel",
    freeValue: "Cơ bản",
    proValue: "Đầy đủ",
  },
];

/**
 * Chuẩn hóa `plan_type` mới (`monthly` | `yearly` | `lifetime`)
 * đồng thời tương thích ngược 100% với `plan_code` cũ (`pro_month` | `pro_year` | `pro_lifetime`).
 */
export function normalizeProPlanType(raw: unknown): ProPlanType | null {
  if (typeof raw !== "string") return null;
  const val = raw.trim().toLowerCase();
  if (val === "monthly" || val === "pro_month") return "monthly";
  if (val === "yearly" || val === "pro_year") return "yearly";
  if (val === "lifetime" || val === "pro_lifetime") return "lifetime";
  return null;
}

export function getProPlanByType(raw: unknown): ProPlanConfig | null {
  const planType = normalizeProPlanType(raw);
  if (!planType) return null;
  return PRO_VIP_PLANS[planType];
}

/**
 * Xác định đúng gói từ bản ghi `pro_orders` (ưu tiên `plan_type`, fallback `plan_code`).
 */
export function resolveOrderPlan(order: {
  plan_type?: string | null;
  plan_code?: string | null;
}): ProPlanConfig {
  return (
    getProPlanByType(order.plan_type) ??
    getProPlanByType(order.plan_code) ??
    PRO_VIP_PLANS.monthly
  );
}

/**
 * Cộng dồn số ngày Pro vào hạn hiện tại (nếu đang còn hạn trong tương lai),
 * hoặc tính từ hiện tại nếu chưa có Pro / đã hết hạn.
 */
export function calculateStackedProExpiry(
  currentExpiresAt: string | null | undefined,
  durationDays: number,
  now: Date = new Date()
): string {
  const nowMs = now.getTime();
  const currentMs = currentExpiresAt ? Date.parse(currentExpiresAt) : NaN;
  const baseMs =
    Number.isFinite(currentMs) && currentMs > nowMs ? currentMs : nowMs;
  const safeDays = Math.max(1, Math.trunc(durationDays));
  const nextMs = baseMs + safeDays * 24 * 60 * 60 * 1000;
  return new Date(nextMs).toISOString();
}

const LIFETIME_THRESHOLD_DAYS = 3_650 * 2; // > 20 năm coi là Thành viên Trọn đời

export function isLifetimeProExpiry(
  proExpiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!proExpiresAt) return false;
  const expMs = Date.parse(proExpiresAt);
  if (!Number.isFinite(expMs)) return false;
  const diffDays = (expMs - now.getTime()) / (24 * 60 * 60 * 1000);
  return diffDays >= LIFETIME_THRESHOLD_DAYS;
}

export function getProRemainingDays(
  proExpiresAt: string | null | undefined,
  now: Date = new Date()
): number | null {
  if (!proExpiresAt) return null;
  const expMs = Date.parse(proExpiresAt);
  if (!Number.isFinite(expMs)) return null;
  const diffMs = expMs - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}
