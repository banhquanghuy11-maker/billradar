import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient as createServerClient } from "@/lib/supabase/server";
import { countUserActiveTxDays } from "@/lib/mascot/xp-server";
import {
  formatISODate,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";
import { isLifetimeProProfile } from "@/src/lib/reward-shop";
import {
  buildOrderedWheelSlices,
  CASH_PRIZE_MIN_ACTIVE_DAYS,
  CASH_PRIZE_VALUE_VND,
  DEFAULT_DAILY_SPIN_LIMIT,
  DEFAULT_SPIN_COST_POINTS,
  evaluateCashBudgetAllowance,
  MONTHLY_REWARD_HARD_CAP_VND,
  REDEEM_CATALOG,
  type CashBudgetCheckResult,
  type PayoutStatusCode,
  type RedemptionHistoryItem,
  type RewardPayoutRecord,
  type RewardStoreStateDTO,
  type UnclaimedPayoutItem,
  type WheelSliceItem,
} from "@/src/lib/reward-store";
import { isUserPro } from "@/src/lib/subscription";
import { getVnDateKey, getVnMonthKey } from "@/src/lib/wallets";

type AdminClient = ReturnType<typeof createAdminClient>;
type ServerClient = Awaited<ReturnType<typeof createServerClient>>;
type DbClient = AdminClient | ServerClient;

export interface SingaporeEconomySettings {
  monthly_budget_vnd: number;
  emergency_pause_cash_prizes: boolean;
  spin_cost_points: number;
  daily_spin_limit: number;
  revenue_share_percent: number;
  seed_budget_vnd: number;
  weekly_cap_vnd: number;
}

const DEFAULT_SETTINGS: SingaporeEconomySettings = {
  monthly_budget_vnd: MONTHLY_REWARD_HARD_CAP_VND,
  emergency_pause_cash_prizes: false,
  spin_cost_points: DEFAULT_SPIN_COST_POINTS,
  daily_spin_limit: DEFAULT_DAILY_SPIN_LIMIT,
  revenue_share_percent: 50,
  seed_budget_vnd: 0,
  weekly_cap_vnd: 20_000,
};

function getVnWeekBounds(todayVn: string): { weekStart: string; nextWeekStart: string } {
  const { year, month, day } = parseISODate(todayVn);
  const d = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - daysSinceMonday);
  const weekStart = formatISODate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  d.setUTCDate(d.getUTCDate() + 7);
  const nextWeekStart = formatISODate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  return { weekStart, nextWeekStart };
}

export async function readSingaporeEconomySettings(
  db: DbClient
): Promise<SingaporeEconomySettings> {
  const { data, error } = await db
    .from("reward_economy_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    console.error("[reward-store] readSingaporeEconomySettings error:", error);
    return { ...DEFAULT_SETTINGS };
  }
  if (!data) {
    return { ...DEFAULT_SETTINGS };
  }

  const raw = data as unknown as Record<string, unknown>;
  const rawCost = Number(raw.spin_cost_points ?? raw.wheel_spin_cost ?? DEFAULT_SPIN_COST_POINTS);
  const rawLimit = Number(raw.daily_spin_limit ?? raw.wheel_max_daily_spins ?? DEFAULT_DAILY_SPIN_LIMIT);

  return {
    monthly_budget_vnd: Math.min(
      MONTHLY_REWARD_HARD_CAP_VND,
      Math.max(0, Math.floor(Number(raw.monthly_budget_vnd ?? MONTHLY_REWARD_HARD_CAP_VND) || 0))
    ),
    emergency_pause_cash_prizes: Boolean(raw.emergency_pause_cash_prizes),
    spin_cost_points:
      Number.isFinite(rawCost) && rawCost >= 0
        ? Math.floor(rawCost)
        : DEFAULT_SPIN_COST_POINTS,
    daily_spin_limit:
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.floor(rawLimit)
        : DEFAULT_DAILY_SPIN_LIMIT,
    revenue_share_percent: Math.min(
      100,
      Math.max(0, Math.floor(Number(raw.revenue_share_percent ?? 50) || 0))
    ),
    seed_budget_vnd: Math.max(0, Math.floor(Number(raw.seed_budget_vnd ?? 0) || 0)),
    weekly_cap_vnd: Math.max(0, Math.floor(Number(raw.weekly_cap_vnd ?? 20_000) || 0)),
  };
}

export async function readWheelSlicesFromDb(
  db: DbClient
): Promise<WheelSliceItem[]> {
  let res = await db
    .from("wheel_prizes")
    .select("*")
    .order("sort_order", { ascending: true });

  if (res.error) {
    console.error("[reward-store] wheel_prizes ordered query error:", res.error);
    res = await db.from("wheel_prizes").select("*");
  }

  if (res.error || !res.data) {
    console.error("[reward-store] wheel_prizes fallback to canonical slices:", res.error);
    return buildOrderedWheelSlices([]);
  }

  return buildOrderedWheelSlices(res.data as unknown as Array<Record<string, unknown>>);
}

function isCashCode(code: unknown): boolean {
  const c = String(code ?? "");
  return c === "cash_20k" || c === "coffee_20k" || c === "card_10k";
}

function getCashAmountFromCode(code: unknown): number {
  return String(code ?? "") === "card_10k" ? 10_000 : CASH_PRIZE_VALUE_VND;
}

/**
 * Tính cờ `p_allow_cash` 100% trên server theo đúng công thức khóa lỗ:
 * - Fail-closed: nếu bất kỳ query quỹ nào lỗi -> trả `allowCash: false` (0đ rủi ro, người dùng vẫn quay 7 ô còn lại bình thường).
 */
export async function computeServerCashAllowance(
  admin: AdminClient,
  userId: string,
  options?: {
    settings?: SingaporeEconomySettings;
    minActiveDays?: number;
  }
): Promise<CashBudgetCheckResult> {
  try {
    const settings = options?.settings ?? (await readSingaporeEconomySettings(admin));
    const todayVn = getTodayInHoChiMinh();
    const monthKey = getVnMonthKey();
    const monthStart = `${monthKey}-01`;
    const { weekStart, nextWeekStart } = getVnWeekBounds(todayVn);
    const rangeStart = weekStart < monthStart ? weekStart : monthStart;

    const [
      payoutsRes,
      ordersRes,
      cashSpinsRes,
      cashRedemptionsRes,
      activityStats,
    ] = await Promise.all([
      admin.from("reward_payout_requests").select("*"),
      admin
        .from("pro_orders")
        .select("amount, status, approved_at, updated_at, created_at")
        .in("status", ["approved", "completed"]),
      admin
        .from("wheel_spins")
        .select("id, user_id, prize_code, spin_date")
        .gte("spin_date", rangeStart),
      admin
        .from("reward_redemptions")
        .select("id, user_id, reward_code, created_at")
        .eq("reward_code", "cash_20k"),
      countUserActiveTxDays(admin, userId, { windowDays: 30 }).catch(() => ({
        activeDays: 0,
        totalTransactions: 0,
      })),
    ]);

    if (payoutsRes.error || ordersRes.error || cashSpinsRes.error) {
      console.error("[reward-store] cash allowance query failed (fail-closed):", {
        payoutsError: payoutsRes.error?.message,
        ordersError: ordersRes.error?.message,
        spinsError: cashSpinsRes.error?.message,
      });
      return {
        allowCash: false,
        lockedByBudget: true,
        effectiveMonthlyBudgetVnd: 0,
        remainingMonthlyVnd: 0,
        remainingWeeklyVnd: 0,
      };
    }

    let monthlyCommittedVnd = 0;
    let weeklyCommittedVnd = 0;
    const claimedSpinIds = new Set<string>();
    const claimedRedemptionIds = new Set<string>();

    for (const row of payoutsRes.data ?? []) {
      const r = row as unknown as Record<string, unknown>;
      if (typeof r.spin_id === "string" && r.spin_id) claimedSpinIds.add(r.spin_id);
      if (typeof r.redemption_id === "string" && r.redemption_id) {
        claimedRedemptionIds.add(r.redemption_id);
      }
      const status = String(r.status ?? "");
      if (status !== "pending" && status !== "completed") continue;

      const refIso =
        status === "completed"
          ? String(r.processed_at ?? r.created_at ?? new Date().toISOString())
          : String(r.created_at ?? new Date().toISOString());
      const amt = Math.max(0, Number(r.amount_vnd ?? r.amount ?? 0) || 0);
      const vnDate = getVnDateKey(refIso);

      if (getVnMonthKey(refIso) === monthKey) monthlyCommittedVnd += amt;
      if (vnDate >= weekStart && vnDate < nextWeekStart) weeklyCommittedVnd += amt;
    }

    let userCashWinsThisMonth = 0;

    for (const row of cashSpinsRes.data ?? []) {
      const r = row as unknown as Record<string, unknown>;
      if (!isCashCode(r.prize_code)) continue;
      const spinId = String(r.id ?? "");
      const spinDate = String(r.spin_date ?? "");
      const amt = getCashAmountFromCode(r.prize_code);

      if (String(r.user_id ?? "") === userId && spinDate.startsWith(`${monthKey}-`)) {
        userCashWinsThisMonth += 1;
      }

      if (claimedSpinIds.has(spinId)) continue;
      if (spinDate.startsWith(`${monthKey}-`)) monthlyCommittedVnd += amt;
      if (spinDate >= weekStart && spinDate < nextWeekStart) weeklyCommittedVnd += amt;
    }

    for (const row of cashRedemptionsRes.data ?? []) {
      const r = row as unknown as Record<string, unknown>;
      const redId = String(r.id ?? "");
      const createdAt = String(r.created_at ?? "");
      const vnDate = getVnDateKey(createdAt);

      if (String(r.user_id ?? "") === userId && getVnMonthKey(createdAt) === monthKey) {
        userCashWinsThisMonth += 1;
      }

      if (claimedRedemptionIds.has(redId)) continue;
      if (getVnMonthKey(createdAt) === monthKey) monthlyCommittedVnd += CASH_PRIZE_VALUE_VND;
      if (vnDate >= weekStart && vnDate < nextWeekStart) {
        weeklyCommittedVnd += CASH_PRIZE_VALUE_VND;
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

    return evaluateCashBudgetAllowance({
      monthlyBudgetVnd: settings.monthly_budget_vnd,
      revenueSharePercent: settings.revenue_share_percent,
      seedBudgetVnd: settings.seed_budget_vnd,
      weeklyCapVnd: settings.weekly_cap_vnd,
      emergencyPauseCashPrizes: settings.emergency_pause_cash_prizes,
      proRevenueMonthVnd,
      monthlyCommittedVnd,
      weeklyCommittedVnd,
      activeDays30d: activityStats.activeDays,
      cashWinsThisMonth: userCashWinsThisMonth,
      minActiveDays: options?.minActiveDays ?? CASH_PRIZE_MIN_ACTIVE_DAYS,
    });
  } catch (err) {
    console.error("[reward-store] computeServerCashAllowance unexpected error:", err);
    return {
      allowCash: false,
      lockedByBudget: true,
      effectiveMonthlyBudgetVnd: 0,
      remainingMonthlyVnd: 0,
      remainingWeeklyVnd: 0,
    };
  }
}

function normalizePayoutRow(row: Record<string, unknown>): RewardPayoutRecord {
  const rawStatus = String(row.status ?? "pending");
  const status: PayoutStatusCode =
    rawStatus === "completed" || rawStatus === "rejected" ? rawStatus : "pending";

  return {
    id: String(row.id ?? ""),
    user_id: String(row.user_id ?? ""),
    spin_id: typeof row.spin_id === "string" && row.spin_id ? row.spin_id : null,
    redemption_id:
      typeof row.redemption_id === "string" && row.redemption_id
        ? row.redemption_id
        : null,
    prize_code: String(row.prize_code ?? "cash_20k"),
    prize_label: String(
      row.prize_label ?? row.prize_name ?? row.prize_code ?? "Lì xì 20.000đ"
    ),
    amount_vnd: Math.max(
      0,
      Number(row.amount_vnd ?? row.amount ?? CASH_PRIZE_VALUE_VND) || CASH_PRIZE_VALUE_VND
    ),
    payout_method: String(row.payout_method ?? row.payout_type ?? "bank"),
    bank_code: (row.bank_code ?? row.bank_bin ?? null) as string | null,
    bank_account: (row.bank_account ?? row.bank_account_no ?? null) as string | null,
    bank_account_name: (row.bank_account_name ?? null) as string | null,
    status,
    admin_note: (row.admin_note ?? null) as string | null,
    processed_at: (row.processed_at ?? null) as string | null,
    created_at: String(row.created_at ?? ""),
  };
}

/**
 * Tải toàn bộ trạng thái "Cửa hàng Điểm Ting" (Vòng quay + Đổi quà + Đơn nhận Lì xì)
 * trong 1 lần gọi duy nhất cho `GET /api/rewards/store`.
 */
export async function loadRewardStoreState(
  admin: AdminClient,
  user: { id: string; email?: string | null }
): Promise<RewardStoreStateDTO> {
  const todayVn = getTodayInHoChiMinh();

  const [
    settings,
    prizes,
    profileRes,
    todaySpinsRes,
    recentSpinsRes,
    payoutsRes,
    redemptionsRes,
  ] = await Promise.all([
    readSingaporeEconomySettings(admin),
    readWheelSlicesFromDb(admin),
    admin
      .from("profiles")
      .select(
        "id, plan, pro_expires_at, ting_coins, streak_freezes, bank_bin, bank_account_no, bank_account_name"
      )
      .eq("id", user.id)
      .maybeSingle(),
    admin
      .from("wheel_spins")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("spin_date", todayVn),
    admin
      .from("wheel_spins")
      .select("id, prize_code, prize_label, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("reward_payout_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("reward_redemptions")
      .select("id, reward_code, points_spent, reward_label, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const cashSlice = prizes.find((p) => p.code === "cash_20k");
  const cashCheck = await computeServerCashAllowance(admin, user.id, {
    settings,
    minActiveDays: cashSlice?.min_active_days ?? CASH_PRIZE_MIN_ACTIVE_DAYS,
  });

  const payoutRequests: RewardPayoutRecord[] = (payoutsRes.data ?? []).map((row) =>
    normalizePayoutRow(row as unknown as Record<string, unknown>)
  );
  const claimedSpinIds = new Set(
    payoutRequests.map((p) => p.spin_id).filter((id): id is string => Boolean(id))
  );
  const claimedRedemptionIds = new Set(
    payoutRequests
      .map((p) => p.redemption_id)
      .filter((id): id is string => Boolean(id))
  );

  const unclaimedPayouts: UnclaimedPayoutItem[] = [];

  for (const spin of recentSpinsRes.data ?? []) {
    const r = spin as unknown as Record<string, unknown>;
    const id = String(r.id ?? "");
    if (!id || claimedSpinIds.has(id)) continue;
    if (!isCashCode(r.prize_code)) continue;
    unclaimedPayouts.push({
      source: "spin",
      id,
      prize_code: String(r.prize_code ?? "cash_20k"),
      prize_label: String(r.prize_label ?? "Lì xì 20.000đ"),
      amount_vnd: getCashAmountFromCode(r.prize_code),
      created_at: String(r.created_at ?? ""),
    });
  }

  for (const red of redemptionsRes.data ?? []) {
    const r = red as unknown as Record<string, unknown>;
    const id = String(r.id ?? "");
    if (!id || claimedRedemptionIds.has(id)) continue;
    if (String(r.reward_code ?? "") !== "cash_20k") continue;
    unclaimedPayouts.push({
      source: "redemption",
      id,
      prize_code: "cash_20k",
      prize_label: String(r.reward_label ?? "Lì xì 20.000đ"),
      amount_vnd: CASH_PRIZE_VALUE_VND,
      created_at: String(r.created_at ?? ""),
    });
  }

  const redemptionHistory: RedemptionHistoryItem[] = (redemptionsRes.data ?? []).map(
    (row) => ({
      id: String(row.id),
      reward_code: String(row.reward_code),
      points_spent: Math.max(0, Number(row.points_spent ?? 0)),
      reward_label: String(row.reward_label),
      created_at: String(row.created_at),
    })
  );

  const prof = profileRes.data;
  const tingCoins = Math.max(0, Number(prof?.ting_coins ?? 50));
  const streakFreezes = Math.max(0, Number(prof?.streak_freezes ?? 1));
  const rawPlan: "free" | "pro" = prof?.plan === "pro" ? "pro" : "free";
  const proExpiresAt = prof?.pro_expires_at ?? null;
  const isPro = isUserPro({ plan: rawPlan, pro_expires_at: proExpiresAt }, user.email);
  const isLifetime = isLifetimeProProfile({
    plan: rawPlan,
    proExpiresAt,
  });

  const spinsToday = Math.max(0, Number(todaySpinsRes.count ?? 0));
  const dailySpinLimit = settings.daily_spin_limit;

  return {
    ting_coins: tingCoins,
    streak_freezes: streakFreezes,
    plan: isPro ? "pro" : "free",
    is_pro: isPro,
    is_lifetime: isLifetime,
    pro_expires_at: proExpiresAt,
    spin_cost_points: settings.spin_cost_points,
    daily_spin_limit: dailySpinLimit,
    spins_today: spinsToday,
    remaining_spins_today: Math.max(0, dailySpinLimit - spinsToday),
    allow_cash_redeem: cashCheck.allowCash,
    prizes,
    redeem_items: [...REDEEM_CATALOG],
    unclaimed_payouts: unclaimedPayouts,
    payout_requests: payoutRequests,
    redemption_history: redemptionHistory,
    saved_bank: {
      bank_bin: prof?.bank_bin ?? null,
      bank_account_no: prof?.bank_account_no ?? null,
      bank_account_name: prof?.bank_account_name ?? null,
    },
  };
}
