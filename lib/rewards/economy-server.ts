import { createAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_REWARD_ECONOMY_SETTINGS,
  type RewardEconomySettingsDTO,
} from "@/src/lib/reward-economy";
import { getVnMonthKey } from "@/src/lib/wallets";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

/**
 * Đọc cấu hình Kinh tế Điểm & Quỹ Thưởng từ `reward_economy_settings` (singleton id = 1).
 * Tự fallback an toàn về mặc định nếu bảng chưa được seed.
 */
export async function getRewardEconomySettings(
  admin: AdminSupabaseClient
): Promise<RewardEconomySettingsDTO> {
  try {
    const { data, error } = await admin
      .from("reward_economy_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return { ...DEFAULT_REWARD_ECONOMY_SETTINGS };
    }

    return {
      monthly_budget_vnd: Math.max(0, Number(data.monthly_budget_vnd ?? 200_000)),
      emergency_pause_cash_prizes: Boolean(data.emergency_pause_cash_prizes),
      wheel_spin_cost: Math.max(1, Number(data.wheel_spin_cost ?? 50)),
      wheel_max_daily_spins: Math.max(1, Number(data.wheel_max_daily_spins ?? 2)),
      daily_checkin_points: Math.max(0, Number(data.daily_checkin_points ?? 5)),
      referral_signup_referrer_points: Math.max(
        0,
        Number(data.referral_signup_referrer_points ?? 30)
      ),
      referral_signup_referred_points: Math.max(
        0,
        Number(data.referral_signup_referred_points ?? 20)
      ),
      referral_active_bonus_points: Math.max(
        0,
        Number(data.referral_active_bonus_points ?? 50)
      ),
      weekly_share_points: Math.max(0, Number(data.weekly_share_points ?? 10)),
      updated_at: data.updated_at,
    };
  } catch {
    return { ...DEFAULT_REWARD_ECONOMY_SETTINGS };
  }
}

export interface MonthlyEconomyStatsDTO {
  monthKey: string;
  monthlyBudgetVnd: number;
  spentVnd: number;
  pendingVnd: number;
  remainingBudgetVnd: number;
  proRevenueThisMonthVnd: number;
  netBalanceVnd: number;
}

/**
 * Tổng hợp Quỹ thưởng tháng hiện tại (đã chi / đang chờ) và doanh thu gói Pro đã duyệt trong tháng.
 */
export async function getMonthlyEconomyStats(
  admin: AdminSupabaseClient,
  settings?: RewardEconomySettingsDTO
): Promise<MonthlyEconomyStatsDTO> {
  const monthKey = getVnMonthKey();
  const resolvedSettings = settings ?? (await getRewardEconomySettings(admin));

  const [payoutsRes, ordersRes] = await Promise.all([
    admin
      .from("reward_payout_requests")
      .select("amount, status, created_at, processed_at")
      .in("status", ["pending", "completed"]),
    admin
      .from("pro_orders")
      .select("amount, status, approved_at, updated_at, created_at")
      .eq("status", "approved"),
  ]);

  let spentVnd = 0;
  let pendingVnd = 0;
  for (const row of payoutsRes.data ?? []) {
    const refIso =
      row.status === "completed"
        ? row.processed_at || row.created_at
        : row.created_at;
    if (getVnMonthKey(refIso) !== monthKey) continue;
    const amt = Math.max(0, Number(row.amount ?? 0));
    if (row.status === "completed") spentVnd += amt;
    else if (row.status === "pending") pendingVnd += amt;
  }

  let proRevenueThisMonthVnd = 0;
  for (const ord of ordersRes.data ?? []) {
    const refIso = ord.approved_at || ord.updated_at || ord.created_at;
    if (getVnMonthKey(refIso) !== monthKey) continue;
    proRevenueThisMonthVnd += Math.max(0, Number(ord.amount ?? 0));
  }

  const monthlyBudgetVnd = resolvedSettings.monthly_budget_vnd;
  const remainingBudgetVnd = Math.max(0, monthlyBudgetVnd - spentVnd - pendingVnd);
  const netBalanceVnd = proRevenueThisMonthVnd - spentVnd;

  return {
    monthKey,
    monthlyBudgetVnd,
    spentVnd,
    pendingVnd,
    remainingBudgetVnd,
    proRevenueThisMonthVnd,
    netBalanceVnd,
  };
}
