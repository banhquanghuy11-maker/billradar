import { NextResponse } from "next/server";
import { countUserActiveTxDays } from "@/lib/mascot/xp-server";
import {
  getMonthlyEconomyStats,
  getRewardEconomySettings,
} from "@/lib/rewards/economy-server";
import { checkUserAndIpRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  CASH_20K_VALUE_VND,
  computeProRewardProgress,
  evaluateCashRewardAvailability,
  evaluateRewardRedemption,
} from "@/src/lib/reward-shop";
import { isUserPro } from "@/src/lib/subscription";
import { getVnMonthKey } from "@/src/lib/wallets";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const rl = checkUserAndIpRateLimit({
      namespace: "reward-redeem",
      userId: user.id,
      request,
      limit: 6,
      windowMs: 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Bạn thao tác nhanh quá, chờ chút xíu rồi thử lại nhé!" },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      reward_code?: unknown;
    } | null;

    const admin = createAdminClient();
    const { data: profile, error: readErr } = await admin
      .from("profiles")
      .select(
        "id, ting_coins, plan, pro_expires_at, excel_export_credits, streak_freezes"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (readErr || !profile) {
      return NextResponse.json(
        { error: "Không tìm thấy hồ sơ tài khoản để đổi thưởng." },
        { status: 404 }
      );
    }

    const currentPoints = Math.max(0, Number(profile.ting_coins ?? 0));
    const currentExcelCredits = Math.max(
      0,
      Number(profile.excel_export_credits ?? 0)
    );
    const currentStreakFreezes = Math.max(
      0,
      Number(profile.streak_freezes ?? 1)
    );

    let cashRewardAvailable = true;
    let cashUnavailableReason: string | null = null;
    let economySettingsCache: Awaited<
      ReturnType<typeof getRewardEconomySettings>
    > | null = null;

    if (body?.reward_code === "cash_20k") {
      const currentMonthStartDate = `${getVnMonthKey()}-01`;
      const [economySettings, activityStats30d, monthRealWinsRes] =
        await Promise.all([
          getRewardEconomySettings(admin),
          countUserActiveTxDays(admin, user.id, { windowDays: 30 }),
          admin
            .from("wheel_spins")
            .select("*")
            .eq("user_id", user.id)
            .gte("spin_date", currentMonthStartDate),
        ]);
      economySettingsCache = economySettings;

      const realWinsThisMonth = (monthRealWinsRes.data ?? []).filter((row) => {
        const r = row as unknown as Record<string, unknown>;
        if (typeof r.requires_payout === "boolean") return r.requires_payout;
        const code = String(r.prize_code ?? "");
        return code === "cash_20k" || code === "coffee_20k" || code === "card_10k";
      }).length;

      const monthlyStats = await getMonthlyEconomyStats(admin, economySettings);
      const cashStatus = evaluateCashRewardAvailability({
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
      cashRewardAvailable = cashStatus.available;
      cashUnavailableReason = cashStatus.reason;
    }

    const evaluation = evaluateRewardRedemption({
      rewardCode: body?.reward_code,
      currentPoints,
      plan: profile.plan,
      proExpiresAt: profile.pro_expires_at,
      currentExcelCredits,
      currentStreakFreezes,
      cashRewardAvailable,
      cashUnavailableReason,
    });

    if (!evaluation.ok) {
      return NextResponse.json(
        { error: evaluation.error, reason: evaluation.reason },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const updatePayload: Database["public"]["Tables"]["profiles"]["Update"] = {
      ting_coins: evaluation.nextPoints,
      plan: evaluation.nextPlan,
      pro_expires_at: evaluation.nextProExpiresAt,
      excel_export_credits: evaluation.nextExcelCredits,
      streak_freezes: evaluation.nextStreakFreezes,
      updated_at: nowIso,
    };

    // Khóa điều kiện chống bấm đúp / trừ âm điểm
    const { data: updatedProfile, error: updateErr } = await admin
      .from("profiles")
      .update(updatePayload)
      .eq("id", user.id)
      .eq("ting_coins", currentPoints)
      .gte("ting_coins", evaluation.pointsSpent)
      .select(
        "ting_coins, plan, pro_expires_at, excel_export_credits, streak_freezes"
      )
      .maybeSingle();

    if (updateErr) {
      console.error("[POST /api/rewards/redeem] update error:", updateErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            updateErr,
            "Chưa đổi được quà lúc này, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    if (!updatedProfile) {
      return NextResponse.json(
        { error: "Số dư Điểm Ting vừa thay đổi, bạn thử bấm lại nhé!" },
        { status: 409 }
      );
    }

    let cashSpinId: string | null = null;
    if (evaluation.requiresPayout) {
      const cashValue = evaluation.item.cashValueVnd ?? CASH_20K_VALUE_VND;
      const { data: spinRow, error: spinErr } = await admin
        .from("wheel_spins")
        .insert({
          user_id: user.id,
          prize_id: null,
          prize_code: evaluation.item.code,
          prize_name: evaluation.item.title,
          reward_type: "cash_bank",
          reward_value: cashValue,
          cost_points: evaluation.pointsSpent,
          spin_date: getTodayInHoChiMinh(),
          requires_payout: true,
        })
        .select("id")
        .single();

      if (spinErr || !spinRow) {
        console.error("[POST /api/rewards/redeem] spin insert error:", spinErr);
        await admin
          .from("profiles")
          .update({ ting_coins: currentPoints, updated_at: new Date().toISOString() })
          .eq("id", user.id);
        return NextResponse.json(
          { error: "Chưa khởi tạo được đơn Lì xì, Điểm Ting đã được hoàn nguyên." },
          { status: 500 }
        );
      }

      // Kiểm tra lại trần quỹ sau khi giữ chỗ để chống vượt trần khi nhiều người đổi cùng lúc
      const verifySettings =
        economySettingsCache ?? (await getRewardEconomySettings(admin));
      const postStats = await getMonthlyEconomyStats(admin, verifySettings);
      const postMonthlyUsed = postStats.spentVnd + postStats.pendingVnd;
      const postWeeklyUsed =
        postStats.weeklySpentVnd + postStats.weeklyPendingVnd;
      const exceededMonthly =
        postMonthlyUsed > postStats.effectiveMonthlyBudgetVnd;
      const exceededWeekly =
        verifySettings.weekly_cap_vnd > 0 &&
        postWeeklyUsed > verifySettings.weekly_cap_vnd;

      if (
        verifySettings.emergency_pause_cash_prizes ||
        exceededMonthly ||
        exceededWeekly
      ) {
        await admin.from("wheel_spins").delete().eq("id", spinRow.id);
        await admin
          .from("profiles")
          .update({ ting_coins: currentPoints, updated_at: new Date().toISOString() })
          .eq("id", user.id);
        return NextResponse.json(
          {
            error:
              "Quỹ Lì xì vừa chạm hạn mức giới hạn. Điểm Ting của bạn đã được hoàn nguyên.",
          },
          { status: 409 }
        );
      }

      cashSpinId = spinRow.id;
    }

    const redemptionMetadata = cashSpinId
      ? {
          cash_value_vnd: evaluation.item.cashValueVnd ?? CASH_20K_VALUE_VND,
          payout_type: "bank",
          spin_id: cashSpinId,
        }
      : evaluation.metadata;

    const { data: redemptionRow } = await admin
      .from("reward_redemptions")
      .insert({
        user_id: user.id,
        reward_code: evaluation.item.code,
        points_spent: evaluation.pointsSpent,
        reward_label: evaluation.item.title,
        metadata: redemptionMetadata,
        created_at: nowIso,
      })
      .select("id, reward_code, points_spent, reward_label, metadata, created_at")
      .maybeSingle();

    const finalCoins = Math.max(0, Number(updatedProfile.ting_coins ?? 0));
    const finalIsPro = isUserPro(
      {
        plan: updatedProfile.plan,
        pro_expires_at: updatedProfile.pro_expires_at,
      },
      user.email
    );

    return NextResponse.json({
      ok: true,
      reward_code: evaluation.item.code,
      reward_label: evaluation.item.title,
      points_spent: evaluation.pointsSpent,
      message: evaluation.successMessage,
      ting_coins: finalCoins,
      plan: finalIsPro ? "pro" : "free",
      is_pro: finalIsPro,
      pro_expires_at: updatedProfile.pro_expires_at ?? null,
      excel_export_credits: Math.max(
        0,
        Number(updatedProfile.excel_export_credits ?? 0)
      ),
      streak_freezes: Math.max(0, Number(updatedProfile.streak_freezes ?? 0)),
      pro_progress: computeProRewardProgress(finalCoins),
      requires_payout: evaluation.requiresPayout,
      spin_id: cashSpinId,
      payout_target: cashSpinId
        ? {
            spinId: cashSpinId,
            prizeName: evaluation.item.title,
            rewardType: "cash_bank",
            amount: evaluation.item.cashValueVnd ?? CASH_20K_VALUE_VND,
          }
        : null,
      redemption: redemptionRow ?? null,
    });
  } catch (err) {
    console.error("[POST /api/rewards/redeem] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa đổi được quà lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
