import { NextResponse } from "next/server";
import { countUserActiveTxDays } from "@/lib/mascot/xp-server";
import {
  getMonthlyEconomyStats,
  getRewardEconomySettings,
} from "@/lib/rewards/economy-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  CASH_20K_VALUE_VND,
  computeProRewardProgress,
  EARN_POINTS_TIPS,
  evaluateCashRewardAvailability,
  isLifetimeProProfile,
  REWARD_SHOP_ITEMS,
  type CashRewardAvailabilityStatus,
} from "@/src/lib/reward-shop";
import { isUserPro } from "@/src/lib/subscription";
import { getVnMonthKey } from "@/src/lib/wallets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOCKED_CASH_FALLBACK: CashRewardAvailabilityStatus = {
  available: false,
  lockedByBudget: true,
  reason: "Mở tự động khi quỹ thưởng đủ điều kiện.",
  remainingBudgetVnd: 0,
  remainingWeeklyVnd: 0,
};

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    let db: ReturnType<typeof createAdminClient> | typeof supabase = supabase;
    try {
      db = createAdminClient();
    } catch (adminErr) {
      console.warn(
        "[GET /api/rewards] Service role unavailable; using authenticated client:",
        adminErr
      );
    }

    const currentMonthStartDate = `${getVnMonthKey()}-01`;

    const [
      profileRes,
      historyRes,
      activityStats30d,
      monthRealWinsRes,
    ] = await Promise.all([
      db
        .from("profiles")
        .select(
          "ting_coins, plan, pro_expires_at, excel_export_credits, streak_freezes, bank_bin, bank_account_no, bank_account_name"
        )
        .eq("id", user.id)
        .maybeSingle(),
      db
        .from("reward_redemptions")
        .select("id, reward_code, points_spent, reward_label, metadata, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
      countUserActiveTxDays(db, user.id, { windowDays: 30 }).catch(() => ({
        activeDays: 0,
        totalTransactions: 0,
      })),
      db
        .from("wheel_spins")
        .select("*")
        .eq("user_id", user.id)
        .gte("spin_date", currentMonthStartDate),
    ]);

    const realWinsThisMonth = (monthRealWinsRes.data ?? []).filter((row) => {
      const r = row as unknown as Record<string, unknown>;
      if (typeof r.requires_payout === "boolean") return r.requires_payout;
      const code = String(r.prize_code ?? "");
      return code === "cash_20k" || code === "coffee_20k" || code === "card_10k";
    }).length;

    // Fail-closed: nếu không đọc được quỹ thưởng, mặc định khóa Lì xì 20K thay vì làm lỗi cả cửa hàng
    let cashRewardStatus: CashRewardAvailabilityStatus = LOCKED_CASH_FALLBACK;
    try {
      const economySettings = await getRewardEconomySettings(db);
      const monthlyStats = await getMonthlyEconomyStats(db, economySettings);
      cashRewardStatus = evaluateCashRewardAvailability({
        cashValueVnd: CASH_20K_VALUE_VND,
        effectiveMonthlyBudgetVnd: monthlyStats.effectiveMonthlyBudgetVnd,
        spentVnd: monthlyStats.spentVnd,
        pendingVnd: monthlyStats.pendingVnd,
        weeklyCapVnd: economySettings.weekly_cap_vnd,
        weeklySpentVnd: monthlyStats.weeklySpentVnd,
        weeklyPendingVnd: monthlyStats.weeklyPendingVnd,
        emergencyPauseCashPrizes: economySettings.emergency_pause_cash_prizes,
        activeDays30d: activityStats30d.activeDays,
        realWinsThisMonth,
      });
    } catch (economyErr) {
      console.error(
        "[GET /api/rewards] Failed reading reward economy (cash locked):",
        economyErr
      );
      cashRewardStatus = LOCKED_CASH_FALLBACK;
    }

    const p = profileRes.data;
    const tingCoins = Math.max(0, Number(p?.ting_coins ?? 50));
    const excelExportCredits = Math.max(
      0,
      Number(p?.excel_export_credits ?? 0)
    );
    const streakFreezes = Math.max(0, Number(p?.streak_freezes ?? 1));
    const plan = p?.plan === "pro" ? "pro" : "free";
    const proExpiresAt = p?.pro_expires_at ?? null;
    const isPro = isUserPro({ plan, pro_expires_at: proExpiresAt }, user.email);
    const isLifetime = isLifetimeProProfile({
      plan,
      proExpiresAt,
    });

    return NextResponse.json({
      ting_coins: tingCoins,
      plan: isPro ? "pro" : "free",
      is_pro: isPro,
      is_lifetime: isLifetime,
      pro_expires_at: proExpiresAt,
      excel_export_credits: excelExportCredits,
      streak_freezes: streakFreezes,
      pro_progress: computeProRewardProgress(tingCoins),
      cash_reward_status: cashRewardStatus,
      saved_bank: {
        bank_bin: p?.bank_bin ?? null,
        bank_account_no: p?.bank_account_no ?? null,
        bank_account_name: p?.bank_account_name ?? null,
      },
      items: REWARD_SHOP_ITEMS,
      earn_tips: EARN_POINTS_TIPS,
      history: historyRes.data ?? [],
    });
  } catch (err) {
    console.error("[GET /api/rewards] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được Cửa hàng Điểm Ting lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
