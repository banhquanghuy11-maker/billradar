import type { ProOrderStatus } from "@/types/database";
import type { AdminVoucherRow } from "./admin-vouchers-card";

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  active_items_count: number;
  total_items_count: number;
  has_budget_limit: boolean;
  monthly_budget_limit: number | null;
  push_devices_count: number;
  has_vietqr: boolean;
  is_pro: boolean;
  is_admin?: boolean;
  pro_expires_at: string | null;
  ting_coins?: number;
  streak_freezes?: number;
  mascot_affection?: number;
  referral_code?: string | null;
  referrals_count?: number;
  transactions_count?: number;
}

export interface AdminProOrderRow {
  id: string;
  user_id: string;
  user_name: string | null;
  user_email: string;
  plan_code: string;
  plan_type?: string | null;
  plan_name: string;
  original_amount?: number;
  discount_amount?: number;
  voucher_code?: string | null;
  user_marked_paid_at?: string | null;
  amount: number;
  transfer_code: string;
  status: ProOrderStatus;
  user_note: string | null;
  admin_note: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminAnnouncementRow {
  id: string;
  title: string;
  message: string;
  cta_label: string | null;
  cta_href: string | null;
  tone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminDailyPoint {
  date: string;
  label: string;
  new_users: number;
  pro_revenue: number;
  approved_orders: number;
}

export interface BankNotifyLogRow {
  id: string;
  created_at: string;
  source: "macrodroid" | "simulate" | "order_history";
  status:
    | "matched"
    | "already_approved"
    | "unmatched"
    | "amount_mismatch"
    | "invalid"
    | "error";
  amount: number | null;
  transfer_code: string | null;
  order_id: string | null;
  raw_preview: string;
  message: string;
}

export interface AdminLogRow {
  id: string;
  sent_at: string;
  channel: "push" | "email";
  status: string;
  error_detail: string | null;
  days_before: number;
  due_date_snapshot: string;
  user_email: string;
  user_name: string | null;
  item_name: string;
}

export interface AdminOverviewDTO {
  kpis: {
    total_users: number;
    new_users_today?: number;
    new_users_7d: number;
    active_items_total: number;
    active_items_breakdown: {
      fixed_bill: number;
      subscription: number;
      trial: number;
    };
    active_groups_total?: number;
    group_members_total?: number;
    pro_members_count: number;
    pro_revenue_total: number;
    pro_revenue_this_month?: number;
    pro_pending_orders_count: number;
    pro_confirmed_waiting_count: number;
    push_enabled_users: number;
    push_adoption_percent: number;
    total_push_devices: number;
    notifications_7d_total: number;
    notifications_7d_sent: number;
    notifications_7d_failed: number;
  };
  daily_7d_series?: AdminDailyPoint[];
  users: AdminUserRow[];
  pro_orders: AdminProOrderRow[];
  pro_vouchers?: AdminVoucherRow[];
  announcements?: AdminAnnouncementRow[];
  bank_notify_logs?: BankNotifyLogRow[];
  feedback_inbox_email?: string | null;
  email_base_url?: string;
  system_status: {
    supabase_db: boolean;
    vapid_push: boolean;
    gmail_smtp: boolean;
    cron_secret: boolean;
    macrodroid?: boolean;
    quick_action?: boolean;
  };
  recent_logs: AdminLogRow[];
  generated_at: string;
}

export function formatAdminShortTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatAdminVnDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatPlanShortBadge(order: AdminProOrderRow): string {
  const type = order.plan_type || "";
  if (type === "lifetime" || order.plan_code === "pro_lifetime") {
    return "Trọn đời 20k";
  }
  if (type === "yearly" || order.plan_code === "pro_year") {
    return "Gói Năm 10k";
  }
  return "Gói Tháng 2k";
}
