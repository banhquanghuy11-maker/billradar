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
import { formatVND } from "@/src/lib/billing-date";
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
import { isUserPro } from "@/src/lib/subscription";
import { getVnMonthKey } from "@/src/lib/wallets";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AtomicSpinResult =
  | {
      ok: true;
      spin_id: string;
      created_at: string;
      ting_coins: number;
      streak_freezes: number;
      pro_expires_at: string | null;
      remaining_stock: number | null;
      spins_today: number;
    }
  | { ok: false; reason?: string };

function parseAtomicSpinResult(value: unknown): AtomicSpinResult | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result = value as Record<string, unknown>;
  if (typeof result.ok !== "boolean") return null;
  if (!result.ok) {
    return typeof result.reason === "string"
      ? { ok: false, reason: result.reason }
      : { ok: false };
  }

  if (
    typeof result.spin_id !== "string" ||
    typeof result.created_at !== "string" ||
    typeof result.ting_coins !== "number" ||
    typeof result.streak_freezes !== "number" ||
    typeof result.spins_today !== "number" ||
    (result.pro_expires_at !== null &&
      typeof result.pro_expires_at !== "string") ||
    (result.remaining_stock !== null &&
      typeof result.remaining_stock !== "number")
  ) {
    return null;
  }

  return {
    ok: true,
    spin_id: result.spin_id,
    created_at: result.created_at,
    ting_coins: result.ting_coins,
    streak_freezes: result.streak_freezes,
    pro_expires_at: result.pro_expires_at,
    remaining_stock: result.remaining_stock,
    spins_today: result.spins_today,
  };
}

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

    const currentMonthStartDate = `${getVnMonthKey()}-01`;

    const [
      rawPrizes,
      economySettings,
      profileRes,
      activityStats30d,
      monthRealWinsRes,
    ] = await Promise.all([
      loadAndSyncWheelPrizes(admin),
      getRewardEconomySettings(admin),
      admin
        .from("profiles")
        .select(
          "id, ting_coins, streak_freezes, plan, pro_expires_at, mascot_xp, mascot_stage"
        )
        .eq("id", user.id)
        .maybeSingle(),
      countUserActiveTxDays(admin, user.id, { windowDays: 30 }).catch((err) => {
        console.error("[POST /api/rewards/wheel/spin] activeDays error:", err);
        return { activeDays: 0, totalTransactions: 0 };
      }),
      admin
        .from("wheel_spins")
        .select("*")
        .eq("user_id", user.id)
        .gte("spin_date", currentMonthStartDate),
    ]);

    if (profileRes.error) {
      console.error("[POST /api/rewards/wheel/spin] profile read error:", profileRes.error);
    }

    // Đảm bảo tài khoản mới luôn có dòng profiles (khóa chính id = user.id) trước khi gọi RPC
    if (!profileRes.data) {
      const { error: ensureProfileErr } = await admin
        .from("profiles")
        .upsert({ id: user.id, updated_at: new Date().toISOString() }, { onConflict: "id" });
      if (ensureProfileErr) {
        console.error(
          "[POST /api/rewards/wheel/spin] ensure profile error:",
          ensureProfileErr
        );
      }
    }

    const realWinsThisMonth = (monthRealWinsRes.data ?? []).filter((row) => {
      const r = row as unknown as Record<string, unknown>;
      if (typeof r.requires_payout === "boolean") return r.requires_payout;
      const code = String(r.prize_code ?? "");
      return code === "cash_20k" || code === "coffee_20k" || code === "card_10k";
    }).length;

    const maxDailySpins = economySettings.wheel_max_daily_spins;
    const spinCost = economySettings.wheel_spin_cost;
    const currentCoins = Math.max(0, Number(profileRes.data?.ting_coins ?? 50));

    const prizes = buildEightSliceWheelPrizes(rawPrizes);

    if (prizes.length === 0) {
      return NextResponse.json(
        { error: "Vòng quay đang bảo trì, vui lòng quay lại sau." },
        { status: 503 }
      );
    }

    // Kiểm tra Cầu dao Quỹ Thưởng tháng hiện tại + Luật chống thợ săn quà (7 ngày GD thật/30 ngày & tối đa 1 suất thật/tháng).
    // Nếu truy vấn thống kê quỹ lỗi -> fail-closed (khóa 100% quà tiền mặt, tự dồn xác suất sang Pro / Khiên / Điểm Ting) thay vì chặn người dùng quay.
    let monthlyStats: Awaited<ReturnType<typeof getMonthlyEconomyStats>>;
    let forceLockCash = false;
    try {
      monthlyStats = await getMonthlyEconomyStats(admin, economySettings);
    } catch (statsErr) {
      console.error(
        "[POST /api/rewards/wheel/spin] getMonthlyEconomyStats fallback (cash locked):",
        statsErr
      );
      forceLockCash = true;
      monthlyStats = {
        monthKey: getVnMonthKey(),
        monthlyBudgetVnd: economySettings.monthly_budget_vnd,
        effectiveMonthlyBudgetVnd: 0,
        spentVnd: 0,
        pendingVnd: 0,
        monthlyUsedVnd: 0,
        remainingBudgetVnd: 0,
        weeklySpentVnd: 0,
        weeklyPendingVnd: 0,
        weeklyUsedVnd: 0,
        weeklyCapVnd: economySettings.weekly_cap_vnd,
        proRevenueMonthVnd: 0,
        netBalanceVnd: 0,
      };
    }

    const { allowedPrizes: budgetPrizes } = applyRewardBudgetCircuitBreaker(
      prizes,
      {
        effectiveMonthlyBudgetVnd: monthlyStats.effectiveMonthlyBudgetVnd,
        spentVnd: monthlyStats.spentVnd,
        pendingVnd: monthlyStats.pendingVnd,
        weeklyCapVnd: economySettings.weekly_cap_vnd,
        weeklySpentVnd: monthlyStats.weeklySpentVnd,
        weeklyPendingVnd: monthlyStats.weeklyPendingVnd,
        emergencyPauseCashPrizes:
          forceLockCash || economySettings.emergency_pause_cash_prizes,
      }
    );

    const { eligiblePrizes: allowedPrizes } =
      filterRealPrizesForUserEligibility(budgetPrizes, {
        activeDays30d: activityStats30d.activeDays,
        realWinsThisMonth,
      });

    let chosen: WheelPrizeDTO | null = pickWeightedWheelPrize(
      allowedPrizes,
      activityStats30d.activeDays
    );

    if (!chosen) {
      chosen = pickVirtualFallback(prizes, activityStats30d.activeDays);
    }

    if (!chosen) {
      return NextResponse.json(
        { error: "Hiện chưa có phần thưởng khả dụng để quay." },
        { status: 400 }
      );
    }

    const profileIsPro = isUserPro(
      {
        plan: profileRes.data?.plan,
        pro_expires_at: profileRes.data?.pro_expires_at,
      },
      user.email
    );
    const freezeCap = profileIsPro
      ? PRO_LIMITS.maxStreakFreezes
      : FREE_LIMITS.maxStreakFreezes;
    const spinUserId = user.id;
    const rawPrizeByCode = new Map(rawPrizes.map((row) => [row.code, row]));

    async function commitChosenPrize(prize: WheelPrizeDTO) {
      const dbRow = rawPrizeByCode.get(prize.code);
      const canUseDbRow = Boolean(
        dbRow &&
          dbRow.is_active &&
          UUID_REGEX.test(dbRow.id) &&
          dbRow.reward_type === prize.reward_type &&
          dbRow.reward_value === prize.reward_value
      );
      return admin.rpc("spin_wheel_atomic", {
        p_user_id: spinUserId,
        p_prize_id: canUseDbRow ? dbRow!.id : null,
        p_prize_code: prize.code,
        p_prize_name: canUseDbRow ? dbRow!.name : prize.name,
        p_reward_type: prize.reward_type,
        p_reward_value: prize.reward_value,
        p_streak_freeze_cap: freezeCap,
      });
    }

    let commitResponse = await commitChosenPrize(chosen);
    if (commitResponse.error) {
      console.error("[POST /api/rewards/wheel/spin] Atomic spin RPC error:", {
        code: commitResponse.error.code,
        message: commitResponse.error.message,
        details: commitResponse.error.details,
        hint: commitResponse.error.hint,
        userId: user.id,
        prizeCode: chosen.code,
      });
      return NextResponse.json(
        { error: "Chưa quay thưởng được lúc này, bạn thử lại nhé." },
        { status: 500 }
      );
    }

    let committedSpin = parseAtomicSpinResult(commitResponse.data);
    if (!committedSpin) {
      console.error(
        "[POST /api/rewards/wheel/spin] Invalid atomic spin RPC payload:",
        { data: commitResponse.data, userId: user.id, prizeCode: chosen.code }
      );
      return NextResponse.json(
        { error: "Chưa quay thưởng được lúc này, bạn thử lại nhé." },
        { status: 500 }
      );
    }

    if (
      !committedSpin.ok &&
      isRealPrizeType(chosen.reward_type) &&
      ["budget", "prize_unavailable", "real_prize_not_eligible"].includes(
        committedSpin.reason ?? ""
      )
    ) {
      const fallback = pickVirtualFallback(prizes, activityStats30d.activeDays);
      if (fallback) {
        chosen = fallback;
        commitResponse = await commitChosenPrize(chosen);
        if (commitResponse.error) {
          console.error(
            "[POST /api/rewards/wheel/spin] Atomic fallback spin RPC error:",
            {
              code: commitResponse.error.code,
              message: commitResponse.error.message,
              details: commitResponse.error.details,
              hint: commitResponse.error.hint,
              userId: user.id,
              prizeCode: chosen.code,
            }
          );
          return NextResponse.json(
            { error: "Chưa quay thưởng được lúc này, bạn thử lại nhé." },
            { status: 500 }
          );
        }
        committedSpin = parseAtomicSpinResult(commitResponse.data);
        if (!committedSpin) {
          console.error(
            "[POST /api/rewards/wheel/spin] Invalid fallback spin RPC payload:",
            { data: commitResponse.data, userId: user.id, prizeCode: chosen.code }
          );
          return NextResponse.json(
            { error: "Chưa quay thưởng được lúc này, bạn thử lại nhé." },
            { status: 500 }
          );
        }
      }
    }

    if (!committedSpin.ok) {
      const isDailyLimit = committedSpin.reason === "daily_limit";
      const isInsufficientPoints =
        committedSpin.reason === "insufficient_points";
      if (!isDailyLimit && !isInsufficientPoints) {
        console.error("[POST /api/rewards/wheel/spin] Atomic spin rejected:", {
          reason: committedSpin.reason,
          userId: user.id,
          prizeCode: chosen.code,
        });
      }
      return NextResponse.json(
        {
          error: isDailyLimit
            ? `Hôm nay bạn đã quay hết ${maxDailySpins} lượt rồi. Hẹn ngày mai quay tiếp nhé.`
            : isInsufficientPoints
              ? `Cần ${spinCost} Điểm Ting mỗi lượt quay (bạn còn thiếu ${Math.max(0, spinCost - currentCoins)} điểm).`
              : "Chưa quay thưởng được lúc này, bạn thử lại nhé.",
        },
        { status: isDailyLimit || isInsufficientPoints ? 400 : 409 }
      );
    }

    const isMiss = isMissPrizeType(chosen.reward_type);
    const requiresPayout = isRealPrizeType(chosen.reward_type);
    const updatedRemainingStock = committedSpin.remaining_stock ?? null;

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

    const finalCoins = committedSpin.ting_coins ?? currentCoins;
    const finalFreezes =
      committedSpin.streak_freezes ??
      Math.max(0, Number(profileRes.data?.streak_freezes ?? 1));
    const finalProExpiresAt =
      committedSpin.pro_expires_at ?? profileRes.data?.pro_expires_at ?? null;
    let rewardMessage = `Chúc mừng bạn quay trúng ${chosen.name}!`;

    if (isMiss) {
      // Ô trượt: KHÔNG cộng điểm hay quà, chỉ trừ lượt quay & điểm quay
      rewardMessage = getMissWheelMessage(chosen.code);
    } else if (chosen.reward_type === "points" && chosen.reward_value > 0) {
      rewardMessage = `Hoàn ngay +${chosen.reward_value} Điểm Ting vào ví điểm!`;
    } else if (chosen.reward_type === "pro_days" && chosen.reward_value > 0) {
      rewardMessage = `Đã cộng ngay +${chosen.reward_value} ngày TingVí Pro vào tài khoản!`;
    } else if (chosen.reward_type === "shield" && chosen.reward_value > 0) {
      rewardMessage = `Đã tặng ngay +${chosen.reward_value} Khiên giữ chuỗi!`;
    } else if (requiresPayout) {
      rewardMessage = `Tuyệt đỉnh! Bạn trúng ${chosen.name} — điền thông tin nhận quà ngay nhé!`;
    }

    // 6. Cộng +15 mascot_xp (không được làm lỗi lượt quay đã commit thành công)
    const xpResult = await grantMascotXp(
      admin,
      user.id,
      isMiss ? 0 : WHEEL_SPIN_XP
    ).catch((xpErr) => {
      console.error("[POST /api/rewards/wheel/spin] grantMascotXp warning:", xpErr);
      return {
        mascot_xp: Math.max(0, Number(profileRes.data?.mascot_xp ?? 0)),
        mascot_stage: Math.max(1, Number(profileRes.data?.mascot_stage ?? 1)),
        leveled_up: false,
      };
    });
    const prizeIndex = Math.max(
      0,
      prizes.findIndex((p) => p.code === chosen!.code)
    );

    return NextResponse.json({
      ok: true,
      spinId: committedSpin.spin_id,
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
      spins_today: committedSpin.spins_today,
      remaining_spins_today: Math.max(
        0,
        maxDailySpins - committedSpin.spins_today
      ),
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
