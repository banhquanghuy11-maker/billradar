import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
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
type ServerSupabaseClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;
type ReadableSupabaseClient = AdminSupabaseClient | ServerSupabaseClient;

const LEGACY_REAL_PRIZE_VALUES: Record<string, number> = {
  cash_20k: 20_000,
  coffee_20k: 20_000,
  card_10k: 10_000,
};

function isSpinRealPayoutRow(row: Record<string, unknown>): boolean {
  if (typeof row.requires_payout === "boolean") {
    return row.requires_payout;
  }
  const type = String(row.reward_type ?? row.prize_type ?? "");
  if (type === "cash_bank" || type === "phone_card") {
    return true;
  }
  const code = String(row.prize_code ?? "");
  return code in LEGACY_REAL_PRIZE_VALUES;
}

function getSpinRewardValue(row: Record<string, unknown>): number {
  const raw =
    row.reward_value ??
    row.value_amount ??
    row.amount_vnd ??
    LEGACY_REAL_PRIZE_VALUES[String(row.prize_code ?? "")] ??
    0;
  return Math.max(0, Number(raw) || 0);
}

/**
 * Đọc cấu hình Kinh tế Điểm & Quỹ Thưởng từ `reward_economy_settings` (singleton id = 1).
 * Đọc tương thích cả cột chuẩn (`wheel_spin_cost`, `wheel_max_daily_spins`, ...)
 * lẫn cột legacy Singapore (`spin_cost_points`, `daily_spin_limit`, `referral_signup_points`).
 * Ném lỗi nếu truy vấn thất bại (fail-closed cho luồng quay thưởng & đổi tiền thật).
 */
export async function getRewardEconomySettings(
  admin: ReadableSupabaseClient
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

  const raw = data as unknown as Record<string, unknown>;
  // Ưu tiên cột thật trên Supabase Singapore (`spin_cost_points`, `daily_spin_limit`, `referral_signup_points`)
  const wheelSpinCost = raw.spin_cost_points ?? raw.wheel_spin_cost ?? 20;
  const parsedSpinCost = Number(wheelSpinCost);
  const resolvedSpinCost =
    Number.isFinite(parsedSpinCost) && parsedSpinCost >= 0
      ? Math.floor(parsedSpinCost)
      : 20;
  const maxDailySpins = raw.daily_spin_limit ?? raw.wheel_max_daily_spins ?? 2;
  const refReferrer =
    raw.referral_signup_points ?? raw.referral_signup_referrer_points ?? 30;
  const refReferred =
    raw.referral_signup_referred_points ?? raw.referral_signup_points ?? 20;

  return {
    monthly_budget_vnd: Math.min(
      REWARD_MONTHLY_HARD_CAP_VND,
      Math.max(0, Number(raw.monthly_budget_vnd ?? 50_000))
    ),
    revenue_share_percent: Math.min(
      100,
      Math.max(0, Number(raw.revenue_share_percent ?? 50))
    ),
    seed_budget_vnd: Math.max(0, Number(raw.seed_budget_vnd ?? 0)),
    weekly_cap_vnd: Math.max(0, Number(raw.weekly_cap_vnd ?? 20_000)),
    emergency_pause_cash_prizes: Boolean(raw.emergency_pause_cash_prizes),
    wheel_spin_cost: resolvedSpinCost,
    wheel_max_daily_spins: Math.max(1, Number(maxDailySpins) || 2),
    daily_checkin_points: Math.max(0, Number(raw.daily_checkin_points ?? 5)),
    referral_signup_referrer_points: Math.max(0, Number(refReferrer) || 0),
    referral_signup_referred_points: Math.max(0, Number(refReferred) || 0),
    referral_active_bonus_points: Math.max(
      0,
      Number(raw.referral_active_bonus_points ?? 50)
    ),
    weekly_share_points: Math.max(0, Number(raw.weekly_share_points ?? 10)),
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : undefined,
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
 * Sử dụng `select("*")` trên `reward_payout_requests` & `wheel_spins` để đọc tương thích
 * cả schema chuẩn (`amount`, `reward_value`, `requires_payout`) lẫn schema legacy (`amount_vnd`).
 */
export async function getMonthlyEconomyStats(
  admin: ReadableSupabaseClient,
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

  const [payoutsRes, ordersRes, spinsRes, cashRedemptionsRes] = await Promise.all([
    admin.from("reward_payout_requests").select("*"),
    admin
      .from("pro_orders")
      .select("amount, status, approved_at, updated_at, created_at")
      .in("status", ["approved", "completed"]),
    admin
      .from("wheel_spins")
      .select("*")
      .gte("spin_date", spinCommitmentStartKey)
      .lt("spin_date", spinCommitmentEndKey),
    admin
      .from("reward_redemptions")
      .select("id, reward_code, created_at")
      .eq("reward_code", "cash_20k"),
  ]);
  if (payoutsRes.error) {
    throw new Error(`Không đọc được yêu cầu nhận quà: ${payoutsRes.error.message}`);
  }
  if (ordersRes.error) {
    throw new Error(`Không đọc được đơn Pro đã duyệt: ${ordersRes.error.message}`);
  }
  if (spinsRes.error) {
    throw new Error(`Không đọc được lượt trúng quà thật: ${spinsRes.error.message}`);
  }

  let spentVnd = 0;
  let pendingVnd = 0;
  let weeklySpentVnd = 0;
  let weeklyPendingVnd = 0;
  const claimedSpinIds = new Set<string>();
  const claimedRedemptionIds = new Set<string>();

  for (const row of payoutsRes.data ?? []) {
    const raw = row as unknown as Record<string, unknown>;
    if (typeof raw.spin_id === "string" && raw.spin_id.length > 0) {
      claimedSpinIds.add(raw.spin_id);
    }
    if (typeof raw.redemption_id === "string" && raw.redemption_id.length > 0) {
      claimedRedemptionIds.add(raw.redemption_id);
    }
    const status = String(raw.status ?? "");
    if (status !== "pending" && status !== "completed") continue;
    const processedAt =
      typeof raw.processed_at === "string" ? raw.processed_at : null;
    const createdAt =
      typeof raw.created_at === "string" ? raw.created_at : new Date().toISOString();
    const refIso = status === "completed" ? processedAt || createdAt : createdAt;
    const vnDateKey = getVnDateKey(refIso);
    const amt = Math.max(0, Number(raw.amount_vnd ?? raw.amount ?? 0) || 0);
    if (getVnMonthKey(refIso) === monthKey) {
      if (status === "completed") spentVnd += amt;
      else if (status === "pending") pendingVnd += amt;
    }
    if (vnDateKey >= weekStartKey && vnDateKey < nextWeekStartKey) {
      if (status === "completed") weeklySpentVnd += amt;
      else if (status === "pending") weeklyPendingVnd += amt;
    }
  }

  const realSpins = (spinsRes.data ?? [])
    .map((spin) => spin as unknown as Record<string, unknown>)
    .filter(isSpinRealPayoutRow)
    .map((spin) => ({
      id: String(spin.id ?? ""),
      reward_value: getSpinRewardValue(spin),
      spin_date: String(spin.spin_date ?? ""),
    }));

  const unclaimed = sumUnclaimedPayoutPrizes(realSpins, claimedSpinIds, {
    monthKey,
    weekStartKey,
    nextWeekStartKey,
  });
  pendingVnd += unclaimed.monthlyVnd;
  weeklyPendingVnd += unclaimed.weeklyVnd;

  for (const red of cashRedemptionsRes.data ?? []) {
    const redId = String(red.id ?? "");
    if (!redId || claimedRedemptionIds.has(redId)) continue;
    const createdAt = String(red.created_at ?? "");
    if (getVnMonthKey(createdAt) === monthKey) pendingVnd += 20_000;
    const vnDate = getVnDateKey(createdAt);
    if (vnDate >= weekStartKey && vnDate < nextWeekStartKey) {
      weeklyPendingVnd += 20_000;
    }
  }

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
