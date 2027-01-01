import type { BillingCycle, ItemStatus, ItemType } from "@/types/database";
import type { RadarStatus } from "@/src/lib/billing-date";
import type { GroupContributionDTO } from "@/src/lib/groups";

export interface RecurringItemDTO {
  id: string;
  user_id: string;
  name: string;
  category: string;
  item_type: ItemType;
  amount: number;
  currency: string;
  is_variable_amount: boolean;
  split_count: number;
  billing_cycle: BillingCycle;
  custom_interval_days: number | null;
  anchor_day: number;
  next_due_date: string;
  remind_before_days: number;
  payment_source: string | null;
  auto_renew: boolean;
  cancel_url: string | null;
  status: ItemStatus;
  notes: string | null;
  sinking_saved_amount: number;
  default_wallet_id?: string | null;
  last_paid_amount?: number | null;
  group_id: string | null;
  group_name: string | null;
  group_icon: string | null;
  group_member_count: number;
  group_contributions: GroupContributionDTO[];
  my_contributed: boolean;
  is_owner: boolean;
  created_at: string;
  updated_at: string;
  days_left: number;
  radar_status: RadarStatus;
  my_share: number;
  amount_to_collect: number;
}

export interface ItemsSummaryDTO {
  total_count: number;
  active_count: number;
  monthly_burn: number;
  total_to_collect: number;
}

export interface ProfileDTO {
  id: string;
  full_name: string | null;
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  cover_theme?: string;
  share_bank_in_groups?: boolean;
  monthly_budget_limit: number;
  default_currency: string;
  timezone: string;
  bank_bin: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;
  email_notifications: boolean;
  push_notifications: boolean;
  reminder_hour?: number;
  plan?: string;
  pro_expires_at?: string | null;
  is_pro?: boolean;
  created_at: string;
  updated_at: string;
}

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  fixed_bill: "Hóa đơn cố định",
  subscription: "Gói đăng ký",
  trial: "Dùng thử",
};

export const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  weekly: "Hàng tuần",
  monthly: "Hàng tháng",
  quarterly: "Hàng quý (3 tháng)",
  yearly: "Hàng năm",
  custom_days: "Tùy chỉnh số ngày",
};

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  active: "Đang hoạt động",
  paused: "Tạm dừng",
  cancelled: "Đã hủy",
};
