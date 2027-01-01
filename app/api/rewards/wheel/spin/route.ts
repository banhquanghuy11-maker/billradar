import { NextResponse } from "next/server";
import {
  detectBudgetThresholdCrossing,
  scheduleAdminEssential,
} from "@/lib/notifications/admin-alerts";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  countUserActiveTxDays,
  grantMascotXp,
  loadAndSyncWheelPrizes,
} from "@/lib/mascot/xp-server";
import {
  getMonthlyEconomyStats,
  getRewardEconomySettings,
} from "@/lib/rewards/economy-server";
import { checkUserAndIpRateLimit } from "@/lib/security/rate-limit";
import { formatVND, getTodayInHoChiMinh } from "@/src/lib/billing-date";
import {
  buildEightSliceWheelPrizes,
  filterRealPrizesForUserEligibility,
  getMissWheelMessage,
  isMissPrizeType,
  isRealPrizeType,
  pickWeightedWheelPrize,
  WHEEL_SPIN_XP,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import { applyRewardBudgetCircuitBreaker } from "@/src/lib/reward-economy";
import { FREE_LIMITS, PRO_LIMITS } from "@/src/lib/pro-entitlements";
import { computeNextProExpiry, isUserPro } from "@/src/lib/subscription";
import { getVnMonthKey } from "@/src/lib/wallets";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pickVirtualFallback(
  prizes: WheelPrizeDTO[],
  activeDays: number
): WheelPrizeDTO | null {
  const virtualPrizes = prizes.filter(
    (prize) => !isRealPrizeType(prize.reward_type)
  );
  return pickWeightedWheelPrize(virtualPrizes, activeDays);
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const rl = checkUserAndIpRateLimit({
      namespace: "wheel-spin",
      userId: user.id,
      request,
      limit: 6,
      windowMs: 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Bạn quay nhanh quá, chờ chút xíu rồi thử lại nhé!" },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const todayISO = getTodayInHoChiMinh();

    const currentMonthStartDate = `${getVnMonthKey()}-01`;

    const [
      rawPrizes,
      economySettings,
      profileRes,
      todaySpinsRes,
      activityStats30d,
      monthRealWinsRes,
    ] = await Promise.all([
      loadAndSyncWheelPrizes(admin),
      getRewardEconomySettings(admin),
      admin
        .from("profiles")
        .select(
          "ting_coins, streak_freezes, plan, pro_expires_at, mascot_xp, mascot_stage"
        )
        .eq("id", user.id)
        .maybeSingle(),
      admin
        .from("wheel_spins")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("spin_date", todayISO),
      countUserActiveTxDays(admin, user.id, { windowDays: 30 }),
      admin
        .from("wheel_spins")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("requires_payout", true)
        .gte("spin_date", currentMonthStartDate),
    ]);

    const maxDailySpins = economySettings.wheel_max_daily_spins;
    const spinCost = economySettings.wheel_spin_cost;

    const spinsToday = Number(todaySpinsRes.count ?? 0);
    if (spinsToday >= maxDailySpins) {
      return NextResponse.json(
        {
          error: `Hôm nay bạn đã quay hết ${maxDailySpins} lượt rồi. Hẹn ngày mai quay tiếp nha!`,
        },
        { status: 400 }
      );
    }

    const currentCoins = Math.max(0, Number(profileRes.data?.ting_coins ?? 50));
    if (currentCoins < spinCost) {
      return NextResponse.json(
        {
          error: `Cần ${spinCost} Điểm Ting mỗi lượt quay (bạn còn thiếu ${spinCost - currentCoins} điểm).`,
        },
        { status: 400 }
      );
    }

    const prizes = buildEightSliceWheelPrizes(rawPrizes);

    if (prizes.length === 0) {
      return NextResponse.json(
        { error: "Vòng quay đang bảo trì, vui lòng quay lại sau." },
        { status: 503 }
      );
    }

    // Kiểm tra Cầu dao Quỹ Thưởng tháng hiện tại + Luật chống thợ săn quà (7 ngày GD thật/30 ngày & tối đa 1 suất thật/tháng)
    const monthlyStats = await getMonthlyEconomyStats(admin, economySettings);
    const { allowedPrizes: budgetPrizes } = applyRewardBudgetCircuitBreaker(
      prizes,
      {
        effectiveMonthlyBudgetVnd: monthlyStats.effectiveMonthlyBudgetVnd,
        spentVnd: monthlyStats.spentVnd,
        pendingVnd: monthlyStats.pendingVnd,
        weeklyCapVnd: economySettings.weekly_cap_vnd,
        weeklySpentVnd: monthlyStats.weeklySpentVnd,
        weeklyPendingVnd: monthlyStats.weeklyPendingVnd,
        emergencyPauseCashPrizes: economySettings.emergency_pause_cash_prizes,
      }
    );

    const { eligiblePrizes: allowedPrizes } =
      filterRealPrizesForUserEligibility(budgetPrizes, {
        activeDays30d: activityStats30d.activeDays,
        realWinsThisMonth: Number(monthRealWinsRes.count ?? 0),
      });

    // 1. Trừ Điểm Ting nguyên tử theo phí cấu hình động (chống double-click âm điểm)
    const now = new Date();
    const nowIso = now.toISOString();
    const coinsAfterCost = currentCoins - spinCost;

    const { data: deducted, error: deductErr } = await admin
      .from("profiles")
      .update({
        ting_coins: coinsAfterCost,
        updated_at: nowIso,
      })
      .eq("id", user.id)
      .gte("ting_coins", spinCost)
      .select("id, ting_coins")
      .maybeSingle();

    if (deductErr || !deducted) {
      return NextResponse.json(
        { error: "Số dư Điểm Ting không đủ hoặc đang xử lý lượt quay trước." },
        { status: 400 }
      );
    }

    // 2. Bốc thăm 100% trên server từ danh sách ĐÃ QUA CẦU DAO QUỸ THƯỞNG & LỌC THỢ SĂN QUÀ
    let chosen: WheelPrizeDTO | null = pickWeightedWheelPrize(
      allowedPrizes,
      activityStats30d.activeDays
    );

    if (!chosen) {
      chosen = pickVirtualFallback(prizes, activityStats30d.activeDays);
    }

    if (!chosen) {
      // Hoàn lại điểm nếu không có ô thưởng hợp lệ
      await admin
        .from("profiles")
        .update({ ting_coins: currentCoins, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      return NextResponse.json(
        { error: "Hiện chưa có phần thưởng khả dụng để quay." },
        { status: 400 }
      );
    }

    // 3. Nếu trúng quà thật -> trừ kho nguyên tử (`remaining_stock > 0`) để không bao giờ âm kho
    let updatedRemainingStock = chosen.remaining_stock;
    if (isRealPrizeType(chosen.reward_type) && chosen.remaining_stock !== null) {
      const targetStock = Math.max(0, chosen.remaining_stock - 1);
      const { data: stockClaimed } = await admin
        .from("wheel_prizes")
        .update({
          remaining_stock: targetStock,
          updated_at: nowIso,
        })
        .eq("id", chosen.id)
        .eq("remaining_stock", chosen.remaining_stock)
        .gt("remaining_stock", 0)
        .select("id, remaining_stock")
        .maybeSingle();

      if (stockClaimed) {
        updatedRemainingStock = Number(stockClaimed.remaining_stock ?? targetStock);
      } else {
        // Bị người khác lấy mất suất cuối cùng đồng thời -> tự động bốc lại trong nhóm quà 0đ
        const fallback = pickVirtualFallback(prizes, activityStats30d.activeDays);
        if (!fallback) {
          await admin
            .from("profiles")
            .update({ ting_coins: currentCoins, updated_at: new Date().toISOString() })
            .eq("id", user.id);
          return NextResponse.json(
            { error: "Suất quà vừa hết, đã hoàn lại 50 Điểm Ting cho bạn." },
            { status: 409 }
          );
        }
        chosen = fallback;
        updatedRemainingStock = chosen.remaining_stock;
      }
    }

    const isMiss = isMissPrizeType(chosen.reward_type);
    const requiresPayout = !isMiss && isRealPrizeType(chosen.reward_type);
    const prizeUuid = UUID_REGEX.test(chosen.id) ? chosen.id : null;

    // 4. Lưu lịch sử lượt quay `wheel_spins`
    const { data: spinRow, error: spinErr } = await admin
      .from("wheel_spins")
      .insert({
        user_id: user.id,
        prize_id: prizeUuid,
        prize_code: chosen.code,
        prize_name: chosen.name,
        reward_type: chosen.reward_type,
        reward_value: isMiss ? 0 : chosen.reward_value,
        cost_points: spinCost,
        spin_date: todayISO,
        requires_payout: requiresPayout,
      })
      .select("id, created_at")
      .single();

    if (spinErr || !spinRow) {
      // Hoàn điểm nếu không ghi được lịch sử quay
      await admin
        .from("profiles")
        .update({ ting_coins: currentCoins, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      return NextResponse.json(
        { error: "Không thể lưu kết quả vòng quay. Đã hoàn điểm cho bạn." },
        { status: 500 }
      );
    }

    const beforeCommittedVnd = monthlyStats.spentVnd + monthlyStats.pendingVnd;
    const afterCommittedVnd =
      beforeCommittedVnd + Math.max(0, Number(chosen.reward_value) || 0);
    const budgetCrossing = requiresPayout
      ? detectBudgetThresholdCrossing(
          beforeCommittedVnd,
          afterCommittedVnd,
          monthlyStats.effectiveMonthlyBudgetVnd
        )
      : null;
    if (budgetCrossing) {
      const thresholdLabel = budgetCrossing === "limit" ? "100%" : "80%";
      const usagePercent =
        monthlyStats.effectiveMonthlyBudgetVnd > 0
          ? Math.round(
              (afterCommittedVnd / monthlyStats.effectiveMonthlyBudgetVnd) * 100
            )
          : 100;
      scheduleAdminEssential({
        event: "budget_threshold",
        title:
          budgetCrossing === "limit"
            ? "🚨 Quỹ thưởng vừa chạm trần tháng"
            : "⚠️ Quỹ thưởng vừa chạm ngưỡng 80%",
        body: `Một lượt quay trúng quà thật đã đưa quỹ tới ${usagePercent}% (mốc ${thresholdLabel}). Đã chi: ${formatVND(monthlyStats.spentVnd)} · Đang chờ duyệt: ${formatVND(monthlyStats.pendingVnd)} · Quà mới: ${formatVND(Number(chosen.reward_value))} · Tổng cam kết: ${formatVND(afterCommittedVnd)} / ${formatVND(monthlyStats.effectiveMonthlyBudgetVnd)}.`,
        adminPath: "/admin",
      });
    }

    // 5. Nếu trúng quà 0đ -> cộng quyền lợi ngay lập tức vào hồ sơ
    let finalCoins = coinsAfterCost;
    let finalFreezes = Math.max(0, Number(profileRes.data?.streak_freezes ?? 1));
    let finalProExpiresAt = profileRes.data?.pro_expires_at ?? null;
    let rewardMessage = `Chúc mừng bạn quay trúng ${chosen.name}!`;

    const isProNow = isUserPro(
      {
        plan: profileRes.data?.plan,
        pro_expires_at: profileRes.data?.pro_expires_at,
      },
      user.email
    );

    if (isMiss) {
      // Ô trượt: KHÔNG cộng điểm hay quà, chỉ trừ lượt quay & điểm quay
      rewardMessage = getMissWheelMessage(chosen.code);
    } else if (chosen.reward_type === "points" && chosen.reward_value > 0) {
      finalCoins = coinsAfterCost + chosen.reward_value;
      await admin
        .from("profiles")
        .update({ ting_coins: finalCoins, updated_at: nowIso })
        .eq("id", user.id);
      rewardMessage = `Hoàn ngay +${chosen.reward_value} Điểm Ting vào ví điểm!`;
    } else if (chosen.reward_type === "pro_days" && chosen.reward_value > 0) {
      finalProExpiresAt = computeNextProExpiry(
        profileRes.data?.pro_expires_at,
        chosen.reward_value,
        now
      );
      await admin
        .from("profiles")
        .update({
          plan: "pro",
          pro_expires_at: finalProExpiresAt,
          updated_at: nowIso,
        })
        .eq("id", user.id);
      rewardMessage = `Đã cộng ngay +${chosen.reward_value} ngày TingVí Pro vào tài khoản!`;
    } else if (chosen.reward_type === "shield" && chosen.reward_value > 0) {
      const cap = isProNow
        ? PRO_LIMITS.maxStreakFreezes
        : FREE_LIMITS.maxStreakFreezes;
      finalFreezes = Math.min(cap, finalFreezes + chosen.reward_value);
      await admin
        .from("profiles")
        .update({ streak_freezes: finalFreezes, updated_at: nowIso })
        .eq("id", user.id);
      rewardMessage = `Đã tặng ngay +${chosen.reward_value} Khiên giữ chuỗi!`;
    } else if (requiresPayout) {
      rewardMessage = `Tuyệt đỉnh! Bạn trúng ${chosen.name} — điền thông tin nhận quà ngay nhé!`;
    }

    // 6. Cộng +15 mascot_xp cho Bé Ví (chỉ khi trúng thưởng hoặc luôn giữ trải nghiệm tiến hóa nhẹ)
    const xpResult = await grantMascotXp(admin, user.id, isMiss ? 0 : WHEEL_SPIN_XP);
    const prizeIndex = Math.max(
      0,
      prizes.findIndex((p) => p.id === chosen!.id)
    );

    return NextResponse.json({
      ok: true,
      spinId: spinRow.id,
      prizeIndex,
      prize_type: chosen.reward_type,
      isMiss,
      requiresPayout,
      prize: {
        ...chosen,
        prize_type: chosen.reward_type,
        remaining_stock: updatedRemainingStock,
      },
      message: rewardMessage,
      ting_coins: finalCoins,
      streak_freezes: finalFreezes,
      pro_expires_at: finalProExpiresAt,
      mascot_xp: xpResult.mascot_xp,
      mascot_stage: xpResult.mascot_stage,
      leveled_up: xpResult.leveled_up,
      spins_today: spinsToday + 1,
      remaining_spins_today: Math.max(0, maxDailySpins - (spinsToday + 1)),
    });
  } catch (err) {
    console.error("[POST /api/rewards/wheel/spin] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa quay thưởng được lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
