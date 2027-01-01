import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  countUserActiveTxDays,
  loadAndSyncWheelPrizes,
} from "@/lib/mascot/xp-server";
import { getRewardEconomySettings } from "@/lib/rewards/economy-server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import {
  buildEightSliceWheelPrizes,
  normalizeWheelRewardType,
  type UnclaimedWinSpinDTO,
  type WheelPayoutRequestDTO,
  type WheelStateDTO,
} from "@/src/lib/lucky-wheel";
import { getMascotStageForXp } from "@/src/lib/mascot-evolution";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { PayoutStatus, PayoutType } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const todayISO = getTodayInHoChiMinh();

    const [
      rawPrizes,
      economySettings,
      profileRes,
      todaySpinsRes,
      winSpinsRes,
      payoutsRes,
      activityStats,
    ] = await Promise.all([
      loadAndSyncWheelPrizes(admin),
      getRewardEconomySettings(admin),
      admin
        .from("profiles")
        .select(
          "ting_coins, mascot_xp, mascot_stage, bank_bin, bank_account_no, bank_account_name"
        )
        .eq("id", user.id)
        .maybeSingle(),
      admin
        .from("wheel_spins")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("spin_date", todayISO),
      admin
        .from("wheel_spins")
        .select("id, prize_code, prize_name, reward_type, reward_value, created_at")
        .eq("user_id", user.id)
        .eq("requires_payout", true)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("reward_payout_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(25),
      countUserActiveTxDays(admin, user.id),
    ]);

    const payouts: WheelPayoutRequestDTO[] = (payoutsRes.data ?? []).map((r) => ({
      id: r.id,
      user_id: r.user_id,
      spin_id: r.spin_id,
      prize_code: r.prize_code,
      prize_name: r.prize_name,
      payout_type: (r.payout_type === "phone_card"
        ? "phone_card"
        : "bank") as PayoutType,
      amount: Number(r.amount ?? 0),
      bank_bin: r.bank_bin ?? null,
      bank_name: r.bank_name ?? null,
      bank_account_no: r.bank_account_no ?? null,
      bank_account_name: r.bank_account_name ?? null,
      phone_number: r.phone_number ?? null,
      telco: r.telco ?? null,
      status: (r.status === "completed" || r.status === "rejected"
        ? r.status
        : "pending") as PayoutStatus,
      admin_note: r.admin_note ?? null,
      points_refunded: Boolean(r.points_refunded),
      processed_at: r.processed_at ?? null,
      created_at: r.created_at,
    }));

    const claimedSpinIds = new Set(payouts.map((p) => p.spin_id));
    const unclaimedSpins: UnclaimedWinSpinDTO[] = (winSpinsRes.data ?? [])
      .filter((s) => !claimedSpinIds.has(s.id))
      .map((s) => ({
        id: s.id,
        prize_code: s.prize_code,
        prize_name: s.prize_name,
        reward_type: normalizeWheelRewardType(s.reward_type),
        reward_value: Number(s.reward_value ?? 0),
        created_at: s.created_at,
      }));

    const spinsToday = Number(todaySpinsRes.count ?? 0);
    const maxDailySpins = economySettings.wheel_max_daily_spins;
    const spinCost = economySettings.wheel_spin_cost;
    const mascotXp = Math.max(0, Number(profileRes.data?.mascot_xp ?? 0));
    const mascotStage = getMascotStageForXp(mascotXp);

    const prizes = buildEightSliceWheelPrizes(rawPrizes);

    const payload: WheelStateDTO = {
      prizes,
      ting_coins: Math.max(0, Number(profileRes.data?.ting_coins ?? 50)),
      mascot_xp: mascotXp,
      mascot_stage: mascotStage,
      spins_today: spinsToday,
      max_daily_spins: maxDailySpins,
      remaining_spins_today: Math.max(0, maxDailySpins - spinsToday),
      spin_cost: spinCost,
      active_days: activityStats.activeDays,
      unclaimed_spins: unclaimedSpins,
      payout_requests: payouts,
      saved_bank: {
        bank_bin: profileRes.data?.bank_bin ?? null,
        bank_account_no: profileRes.data?.bank_account_no ?? null,
        bank_account_name: profileRes.data?.bank_account_name ?? null,
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[GET /api/rewards/wheel] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được dữ liệu Vòng quay lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
