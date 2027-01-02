import { createAdminClient } from "@/lib/supabase/admin";
import {
  computeEffectiveMonthlyBudgetVnd,
  DEFAULT_REWARD_ECONOMY_SETTINGS,
  REWARD_MONTHLY_HARD_CAP_VND,
  sumUnclaimedPayoutPrizes,
  type RewardEconomySettingsDTO,
} from "@/src/lib/reward-economy";
import { formatISODate, parseISODate } from "@/src/lib/billing-date";
import { getVnDateKey, getVnMonthKey } from "@/src/lib/wallets";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

/**
 * Đọc cấu hình Kinh tế Điểm & Quỹ Thưởng từ `reward_economy_settings` (singleton id = 1).
 * Tự fallback an toàn về mặc định nếu bảng chưa được seed.
 */
export async function getRewardEconomySettings(
  admin: AdminSupabaseClient
): Promise<RewardEconomySettingsDTO> {
  const { data, error } = await admin
    .from("reward_economy_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    throw new Error(`Không đọc được cấu hình Quỹ thưởng: ${error.message}`);
  }
  if (!data) {
    return { ...DEFAULT_REWARD_ECONOMY_SETTINGS };
  }

  return {
    monthly_budget_vnd: Math.min(
      REWARD_MONTHLY_HARD_CAP_VND,
      Math.max(0, Number(data.monthly_budget_vnd ?? 50_000))
    ),
    revenue_share_percent: Math.min(
      100,
      Math.max(0, Number(data.revenue_share_percent ?? 50))
    ),
    seed_budget_vnd: Math.max(0, Number(data.seed_budget_vnd ?? 0)),
    weekly_cap_vnd: Math.max(0, Number(data.weekly_cap_vnd ?? 20_000)),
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
}

export interface MonthlyEconomyStatsDTO {
  monthKey: string;
  monthlyBudgetVnd: number;
  effectiveMonthlyBudgetVnd: number;
  spentVnd: number;
  pendingVnd: number;
  monthlyUsedVnd: number;
  remainingBudgetVnd: number;
  weeklySpentVnd: number;
  weeklyPendingVnd: number;
  weeklyUsedVnd: number;
  weeklyCapVnd: number;
  proRevenueMonthVnd: number;
  netBalanceVnd: number;
}

function getVnWeekStartKey(dateKey: string): string {
  const { year, month, day } = parseISODate(dateKey);
  const date = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return formatISODate(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate()
  );
}

function getNextWeekStartKey(weekStartKey: string): string {
  const { year, month, day } = parseISODate(weekStartKey);
  const date = new Date(Date.UTC(year, month - 1, day + 7));
  return formatISODate(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate()
  );
}

/**
 * Tổng hợp doanh thu Pro đã duyệt và cam kết quà theo tháng/tuần Việt Nam.
 */
export async function getMonthlyEconomyStats(
  admin: AdminSupabaseClient,
  settings?: RewardEconomySettingsDTO
): Promise<MonthlyEconomyStatsDTO> {
  const monthKey = getVnMonthKey();
  const resolvedSettings = settings ?? (await getRewardEconomySettings(admin));
  const currentVnDateKey = getVnDateKey(new Date());
  const weekStartKey = getVnWeekStartKey(currentVnDateKey);
  const nextWeekStartKey = getNextWeekStartKey(weekStartKey);
  const monthStartKey = `${monthKey}-01`;
  const monthParts = parseISODate(monthStartKey);
  const nextMonthDate = new Date(
    Date.UTC(monthParts.year, monthParts.month, 1)
  );
  const nextMonthStartKey = formatISODate(
    nextMonthDate.getUTCFullYear(),
    nextMonthDate.getUTCMonth() + 1,
    nextMonthDate.getUTCDate()
  );
  const spinCommitmentStartKey =
    weekStartKey < monthStartKey ? weekStartKey : monthStartKey;
  const spinCommitmentEndKey =
    nextWeekStartKey > nextMonthStartKey
      ? nextWeekStartKey
      : nextMonthStartKey;

  const [payoutsRes, ordersRes, realSpinsRes] = await Promise.all([
    admin
      .from("reward_payout_requests")
      .select("spin_id, amount, status, created_at, processed_at"),
    admin
      .from("pro_orders")
      .select("amount, status, approved_at, updated_at, created_at")
      .in("status", ["approved", "completed"]),
    admin
      .from("wheel_spins")
      .select("id, reward_value, spin_date")
      .eq("requires_payout", true)
      .gte("spin_date", spinCommitmentStartKey)
      .lt("spin_date", spinCommitmentEndKey),
  ]);
  if (payoutsRes.error) {
    throw new Error(`Không đọc được yêu cầu nhận quà: ${payoutsRes.error.message}`);
  }
  if (ordersRes.error) {
    throw new Error(`Không đọc được đơn Pro đã duyệt: ${ordersRes.error.message}`);
  }
  if (realSpinsRes.error) {
    throw new Error(`Không đọc được lượt trúng quà thật: ${realSpinsRes.error.message}`);
  }

  let spentVnd = 0;
  let pendingVnd = 0;
  let weeklySpentVnd = 0;
  let weeklyPendingVnd = 0;
  for (const row of payoutsRes.data ?? []) {
    if (row.status !== "pending" && row.status !== "completed") continue;
    const refIso =
      row.status === "completed"
        ? row.processed_at || row.created_at
        : row.created_at;
    const vnDateKey = getVnDateKey(refIso);
    const amt = Math.max(0, Number(row.amount ?? 0));
    if (getVnMonthKey(refIso) === monthKey) {
      if (row.status === "completed") spentVnd += amt;
      else if (row.status === "pending") pendingVnd += amt;
    }
    if (vnDateKey >= weekStartKey && vnDateKey < nextWeekStartKey) {
      if (row.status === "completed") weeklySpentVnd += amt;
      else if (row.status === "pending") weeklyPendingVnd += amt;
    }
  }

  const unclaimed = sumUnclaimedPayoutPrizes(
    (realSpinsRes.data ?? []).map((spin) => ({
      id: spin.id,
      reward_value: Number(spin.reward_value ?? 0),
      spin_date: spin.spin_date,
    })),
    new Set((payoutsRes.data ?? []).map((payout) => payout.spin_id)),
    { monthKey, weekStartKey, nextWeekStartKey }
  );
  pendingVnd += unclaimed.monthlyVnd;
  weeklyPendingVnd += unclaimed.weeklyVnd;

  let proRevenueMonthVnd = 0;
  for (const ord of ordersRes.data ?? []) {
    const refIso =
      ord.status === "completed"
        ? ord.updated_at || ord.approved_at || ord.created_at
        : ord.approved_at || ord.updated_at || ord.created_at;
    if (getVnMonthKey(refIso) !== monthKey) continue;
    proRevenueMonthVnd += Math.max(0, Number(ord.amount ?? 0));
  }

  const monthlyBudgetVnd = resolvedSettings.monthly_budget_vnd;
  const monthlyUsedVnd = spentVnd + pendingVnd;
  const weeklyUsedVnd = weeklySpentVnd + weeklyPendingVnd;
  const effectiveMonthlyBudgetVnd = computeEffectiveMonthlyBudgetVnd({
    monthlyBudgetVnd,
    proRevenueMonthVnd,
    revenueSharePercent: resolvedSettings.revenue_share_percent,
    seedBudgetVnd: resolvedSettings.seed_budget_vnd,
  });
  const remainingBudgetVnd = Math.max(
    0,
    effectiveMonthlyBudgetVnd - monthlyUsedVnd
  );
  const netBalanceVnd = proRevenueMonthVnd - monthlyUsedVnd;

  return {
    monthKey,
    monthlyBudgetVnd,
    effectiveMonthlyBudgetVnd,
    spentVnd,
    pendingVnd,
    monthlyUsedVnd,
    remainingBudgetVnd,
    weeklySpentVnd,
    weeklyPendingVnd,
    weeklyUsedVnd,
    weeklyCapVnd: resolvedSettings.weekly_cap_vnd,
    proRevenueMonthVnd,
    netBalanceVnd,
  };
}
