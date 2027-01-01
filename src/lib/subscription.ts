import type { ProOrderStatus, ProPlanCode, ProPlanType } from "@/types/database";
import {
  calculateStackedProExpiry,
  getProPlanByType,
  PRO_VIP_PLANS,
} from "./pro-plans";

export interface ProPlanDefinition {
  code: ProPlanCode;
  type: ProPlanType;
  name: string;
  shortLabel: string;
  price: number;
  originalPrice: number | null;
  durationDays: number;
  badge: string | null;
  tagline: string;
}

export const PRO_PLANS: Record<ProPlanCode, ProPlanDefinition> = {
  pro_month: {
    code: "pro_month",
    type: "monthly",
    name: PRO_VIP_PLANS.monthly.name,
    shortLabel: PRO_VIP_PLANS.monthly.shortLabel,
    price: PRO_VIP_PLANS.monthly.price,
    originalPrice: PRO_VIP_PLANS.monthly.originalPrice,
    durationDays: PRO_VIP_PLANS.monthly.durationDays,
    badge: PRO_VIP_PLANS.monthly.badge,
    tagline: PRO_VIP_PLANS.monthly.tagline,
  },
  pro_year: {
    code: "pro_year",
    type: "yearly",
    name: PRO_VIP_PLANS.yearly.name,
    shortLabel: PRO_VIP_PLANS.yearly.shortLabel,
    price: PRO_VIP_PLANS.yearly.price,
    originalPrice: PRO_VIP_PLANS.yearly.originalPrice,
    durationDays: PRO_VIP_PLANS.yearly.durationDays,
    badge: PRO_VIP_PLANS.yearly.badge,
    tagline: PRO_VIP_PLANS.yearly.tagline,
  },
  pro_lifetime: {
    code: "pro_lifetime",
    type: "lifetime",
    name: PRO_VIP_PLANS.lifetime.name,
    shortLabel: PRO_VIP_PLANS.lifetime.shortLabel,
    price: PRO_VIP_PLANS.lifetime.price,
    originalPrice: PRO_VIP_PLANS.lifetime.originalPrice,
    durationDays: PRO_VIP_PLANS.lifetime.durationDays,
    badge: PRO_VIP_PLANS.lifetime.badge,
    tagline: PRO_VIP_PLANS.lifetime.tagline,
  },
};

export const PRO_PLAN_LIST: ProPlanDefinition[] = [
  PRO_PLANS.pro_month,
  PRO_PLANS.pro_year,
  PRO_PLANS.pro_lifetime,
];

export const FREE_MAX_OWNED_GROUPS = 1;

export type ProFeatureKey =
  | "calendar_sync"
  | "recap_csv"
  | "sinking_quick_add"
  | "unlimited_groups"
  | "pro_badge";

export interface ProFeatureMeta {
  key: ProFeatureKey;
  title: string;
  description: string;
}

export const PRO_FEATURES_LIST: ProFeatureMeta[] = [
  {
    key: "calendar_sync",
    title: "Đồng bộ vào Lịch điện thoại",
    description:
      "Đăng ký lịch 1 chạm vào iPhone & Android — điện thoại tự reo chuông nhắc kể cả khi không mở web.",
  },
  {
    key: "recap_csv",
    title: "Tổng kết tháng & Tải bảng Excel",
    description:
      "Tải ảnh tổng kết cuối tháng tỷ lệ 9:16 sắc nét để khoe Story và tải bảng báo cáo mở ngon trên Excel.",
  },
  {
    key: "sinking_quick_add",
    title: "Tiết kiệm dài kỳ & Thêm nhanh 1 dòng",
    description:
      "Chia nhỏ khoản đóng theo Quý / Năm để trích dần mỗi tháng và gõ tiếng Việt tự nhiên tự điền trong 1 giây.",
  },
  {
    key: "unlimited_groups",
    title: "Tạo không giới hạn Nhóm chung",
    description:
      "Tạo nhiều nhóm Phòng trọ, Gia đình, Share Netflix, Đi chơi tùy thích (gói Free tạo tối đa 1 nhóm; gia nhập nhóm bạn bè luôn miễn phí).",
  },
  {
    key: "pro_badge",
    title: "Huy hiệu Vương miện PRO nổi bật",
    description:
      "Hiển thị huy hiệu PRO sáng rực bên cạnh tên trên Trang cá nhân và trong danh sách thành viên Nhóm chung.",
  },
];

export function isValidProPlanCode(raw: unknown): raw is ProPlanCode {
  return raw === "pro_month" || raw === "pro_year" || raw === "pro_lifetime";
}

export function getProPlan(code: string | null | undefined): ProPlanDefinition | null {
  if (isValidProPlanCode(code)) {
    return PRO_PLANS[code];
  }
  const byType = getProPlanByType(code);
  if (byType) {
    return PRO_PLANS[byType.legacyCode];
  }
  return null;
}

export interface ProCheckProfileInput {
  plan?: string | null;
  pro_expires_at?: string | null;
}

export interface IsUserProOptions {
  adminEmails?: string[];
  now?: Date;
}

function parseAdminEmailList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0);
}

/**
 * Kiểm tra người dùng có quyền TingVí Pro hay không.
 * Trả về `true` nếu:
 * 1) `email` nằm trong danh sách `ADMIN_EMAIL` (Admin mặc định có full quyền Pro miễn phí để dùng & test), HOẶC
 * 2) `profile.plan === 'pro'` và (`profile.pro_expires_at` là `null` hoặc lớn hơn thời điểm hiện tại).
 */
export function isUserPro(
  profile: ProCheckProfileInput | null | undefined,
  email?: string | null,
  options: IsUserProOptions = {}
): boolean {
  const normalizedEmail = email?.trim().toLowerCase() ?? "";
  if (normalizedEmail) {
    const adminList =
      options.adminEmails ??
      parseAdminEmailList(
        typeof process !== "undefined" ? process.env.ADMIN_EMAIL : undefined
      );
    if (adminList.some((e) => e.trim().toLowerCase() === normalizedEmail)) {
      return true;
    }
  }

  if (!profile || profile.plan !== "pro") {
    return false;
  }

  if (!profile.pro_expires_at) {
    return true;
  }

  const expiresMs = Date.parse(profile.pro_expires_at);
  if (!Number.isFinite(expiresMs)) {
    return false;
  }

  const nowMs = (options.now ?? new Date()).getTime();
  return expiresMs > nowMs;
}

/**
 * Tính thời điểm hết hạn Pro mới khi Admin duyệt đơn:
 * - Nếu người dùng đang còn hạn Pro trong tương lai -> cộng nối tiếp từ `currentExpiresAt`.
 * - Ngược lại -> cộng từ thời điểm hiện tại `now`.
 */
export function computeNextProExpiry(
  currentExpiresAt: string | null | undefined,
  durationDays: number,
  now: Date = new Date()
): string {
  return calculateStackedProExpiry(currentExpiresAt, durationDays, now);
}

export function formatProExpiryDateVn(iso: string | null | undefined): string {
  if (!iso) return "Không giới hạn";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(d);
  } catch {
    return iso;
  }
}

export interface ProOrderDTO {
  id: string;
  user_id: string;
  plan_code: ProPlanCode;
  plan_type: ProPlanType;
  plan_name: string;
  original_amount: number;
  discount_amount: number;
  voucher_code: string | null;
  amount: number;
  transfer_code: string;
  status: ProOrderStatus;
  user_note: string | null;
  admin_note: string | null;
  user_marked_paid_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  qr_url: string;
}

export const PRO_ORDER_STATUS_LABELS: Record<ProOrderStatus, string> = {
  pending: "Chờ chuyển khoản",
  confirmed_by_user: "Chờ Admin duyệt",
  approved: "Đã kích hoạt",
  rejected: "Từ chối",
};

export function normalizeProOrderStatus(raw: string | null | undefined): ProOrderStatus {
  if (
    raw === "pending" ||
    raw === "confirmed_by_user" ||
    raw === "approved" ||
    raw === "rejected"
  ) {
    return raw;
  }
  return "pending";
}
