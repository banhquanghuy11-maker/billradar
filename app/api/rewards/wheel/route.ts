import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  countUserActiveTxDays,
  loadAndSyncWheelPrizesWithStatus,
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
import { DEFAULT_REWARD_ECONOMY_SETTINGS } from "@/src/lib/reward-economy";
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

    let db: ReturnType<typeof createAdminClient> | typeof supabase = supabase;
    let hasServiceRole = false;
    try {
      db = createAdminClient();
      hasServiceRole = true;
    } catch (adminErr) {
      console.warn(
        "[GET /api/rewards/wheel] Service role unavailable; using authenticated client:",
        adminErr
      );
    }

    const todayISO = getTodayInHoChiMinh();

    const [
      prizesResult,
      economySettings,
      profileRes,
      todaySpinsRes,
      winSpinsRes,
      payoutsRes,
      activityStats,
    ] = await Promise.all([
      loadAndSyncWheelPrizesWithStatus(db, {
        allowWriteSync: hasServiceRole,
      }),
      getRewardEconomySettings(db).catch((settingsErr) => {
        console.error(
          "[GET /api/rewards/wheel] reward_economy_settings fallback:",
          settingsErr
        );
        return { ...DEFAULT_REWARD_ECONOMY_SETTINGS };
      }),
      db
        .from("profiles")
        .select(
          "ting_coins, mascot_xp, mascot_stage, bank_bin, bank_account_no, bank_account_name"
        )
        .eq("id", user.id)
        .maybeSingle(),
      db
        .from("wheel_spins")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("spin_date", todayISO),
      db
        .from("wheel_spins")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(40),
      db
        .from("reward_payout_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(25),
      countUserActiveTxDays(db, user.id).catch((actErr) => {
        console.error("[GET /api/rewards/wheel] active days error:", actErr);
        return { activeDays: 0, totalTransactions: 0 };
      }),
    ]);

    // Nếu đọc bằng service role bị lỗi quyền/kết nối, thử lại bằng client authenticated (có RLS SELECT)
    let resolvedPrizesResult = prizesResult;
    if (resolvedPrizesResult.error && hasServiceRole) {
      resolvedPrizesResult = await loadAndSyncWheelPrizesWithStatus(supabase, {
        allowWriteSync: false,
      });
    }

    if (resolvedPrizesResult.error) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            resolvedPrizesResult.error,
            "Chưa tải được danh sách quà vòng quay. Bạn thử lại nhé."
          ),
        },
        { status: 503 }
      );
    }

    if (profileRes.error) {
      console.error("[GET /api/rewards/wheel] profile query error:", profileRes.error);
    }
    if (todaySpinsRes.error) {
      console.error(
        "[GET /api/rewards/wheel] todaySpins query error:",
        todaySpinsRes.error
      );
    }
    if (winSpinsRes.error) {
      console.error(
        "[GET /api/rewards/wheel] winSpins query error:",
        winSpinsRes.error
      );
    }
    if (payoutsRes.error) {
      console.error(
        "[GET /api/rewards/wheel] payouts query error:",
        payoutsRes.error
      );
    }

    const payouts: WheelPayoutRequestDTO[] = (payoutsRes.data ?? []).map((row) => {
      const r = row as unknown as Record<string, unknown>;
      const rawMethod = String(r.payout_type ?? r.payout_method ?? "bank");
      const rawStatus = String(r.status ?? "pending");
      return {
        id: String(r.id ?? ""),
        user_id: String(r.user_id ?? ""),
        spin_id: String(r.spin_id ?? ""),
        prize_code: String(r.prize_code ?? ""),
        prize_name: String(r.prize_name ?? r.prize_label ?? r.prize_code ?? ""),
        payout_type: (rawMethod === "phone_card" || rawMethod === "card"
          ? "phone_card"
          : "bank") as PayoutType,
        amount: Math.max(0, Number(r.amount ?? r.amount_vnd ?? 0) || 0),
        bank_bin: (r.bank_bin ?? r.bank_code ?? null) as string | null,
        bank_name: (r.bank_name ?? null) as string | null,
        bank_account_no: (r.bank_account_no ?? r.bank_account ?? null) as
          | string
          | null,
        bank_account_name: (r.bank_account_name ?? null) as string | null,
        phone_number: (r.phone_number ?? null) as string | null,
        telco: (r.telco ?? r.carrier ?? null) as string | null,
        status: (rawStatus === "completed" || rawStatus === "rejected"
          ? rawStatus
          : "pending") as PayoutStatus,
        admin_note: (r.admin_note ?? null) as string | null,
        points_refunded: Boolean(r.points_refunded),
        processed_at: (r.processed_at ?? null) as string | null,
        created_at: String(r.created_at ?? ""),
      };
    });

    const claimedSpinIds = new Set(payouts.map((p) => p.spin_id));
    const unclaimedSpins: UnclaimedWinSpinDTO[] = (winSpinsRes.data ?? [])
      .map((row) => row as unknown as Record<string, unknown>)
      .filter((s) => {
        const isReal =
          typeof s.requires_payout === "boolean"
            ? s.requires_payout
            : s.prize_code === "cash_20k" ||
              s.prize_code === "coffee_20k" ||
              s.prize_code === "card_10k";
        return isReal && !claimedSpinIds.has(String(s.id ?? ""));
      })
      .map((s) => {
        const code = String(s.prize_code ?? "");
        const fallbackType = code === "card_10k" ? "phone_card" : "cash_bank";
        const fallbackVal = code === "card_10k" ? 10_000 : 20_000;
        return {
          id: String(s.id ?? ""),
          prize_code: code,
          prize_name: String(s.prize_name ?? s.prize_label ?? code),
          reward_type: normalizeWheelRewardType(
            String(s.reward_type ?? fallbackType)
          ),
          reward_value: Math.max(
            0,
            Number(s.reward_value ?? s.value_amount ?? fallbackVal) || fallbackVal
          ),
          created_at: String(s.created_at ?? ""),
        };
      });

    const spinsToday = Number(todaySpinsRes.count ?? 0);
    const maxDailySpins = economySettings.wheel_max_daily_spins;
    const spinCost = economySettings.wheel_spin_cost;
    const mascotXp = Math.max(0, Number(profileRes.data?.mascot_xp ?? 0));
    const mascotStage = getMascotStageForXp(mascotXp);

    const prizes = buildEightSliceWheelPrizes(resolvedPrizesResult.prizes);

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
