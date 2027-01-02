import { NextResponse } from "next/server";
import {
  detectBudgetThresholdCrossing,
  scheduleAdminEssential,
} from "@/lib/notifications/admin-alerts";
import {
  computeServerCashAllowance,
  readSingaporeEconomySettings,
  readWheelSlicesFromDb,
} from "@/lib/rewards/store-server";
import { checkUserAndIpRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { formatVND } from "@/src/lib/billing-date";
import {
  buildSpinResultMessage,
  CASH_PRIZE_MIN_ACTIVE_DAYS,
  mapRewardApiErrorMessage,
  normalizePrizeType,
  type SpinApiSuccessDTO,
} from "@/src/lib/reward-store";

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
      return NextResponse.json(
        {
          ok: false,
          code: "UNAUTHORIZED",
          error: mapRewardApiErrorMessage("UNAUTHORIZED"),
        },
        { status: 401 }
      );
    }

    const rl = checkUserAndIpRateLimit({
      namespace: "reward-store-spin",
      userId: user.id,
      request,
      limit: 8,
      windowMs: 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: "RATE_LIMITED",
          error: mapRewardApiErrorMessage("RATE_LIMITED"),
        },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const [settings, slices] = await Promise.all([
      readSingaporeEconomySettings(admin),
      readWheelSlicesFromDb(admin),
    ]);

    const cashSlice = slices.find((s) => s.code === "cash_20k");
    const cashAllowance = await computeServerCashAllowance(admin, user.id, {
      settings,
      minActiveDays: cashSlice?.min_active_days ?? CASH_PRIZE_MIN_ACTIVE_DAYS,
    });

    const { data: rpcRaw, error: rpcError } = await admin.rpc("spin_ting_wheel", {
      p_user_id: user.id,
      p_allow_cash: cashAllowance.allowCash,
    });

    if (rpcError) {
      console.error("[rewards/spin] RPC spin_ting_wheel error:", {
        code: rpcError.code,
        message: rpcError.message,
        details: rpcError.details,
        hint: rpcError.hint,
        userId: user.id,
        allowCash: cashAllowance.allowCash,
      });
      const errCode = rpcError.code === "PGRST202" || rpcError.code === "42883"
        ? "RPC_NOT_READY"
        : "RPC_ERROR";
      return NextResponse.json(
        {
          ok: false,
          code: errCode,
          error: mapRewardApiErrorMessage(errCode),
        },
        { status: 500 }
      );
    }

    const rpc =
      rpcRaw && typeof rpcRaw === "object" && !Array.isArray(rpcRaw)
        ? (rpcRaw as Record<string, unknown>)
        : null;

    if (!rpc || typeof rpc.ok !== "boolean") {
      console.error("[rewards/spin] Invalid RPC payload:", {
        rpcRaw,
        userId: user.id,
      });
      return NextResponse.json(
        {
          ok: false,
          code: "RPC_INVALID_PAYLOAD",
          error: mapRewardApiErrorMessage("RPC_INVALID_PAYLOAD"),
        },
        { status: 500 }
      );
    }

    if (!rpc.ok) {
      const reasonCode = String(rpc.code ?? "SPIN_REJECTED");
      const spinCost = Number(rpc.spin_cost ?? settings.spin_cost_points);
      if (
        reasonCode !== "INSUFFICIENT_POINTS" &&
        reasonCode !== "DAILY_LIMIT_REACHED"
      ) {
        console.error("[rewards/spin] RPC rejected spin:", {
          reasonCode,
          rpc,
          userId: user.id,
        });
      }

      const status =
        reasonCode === "INSUFFICIENT_POINTS" || reasonCode === "DAILY_LIMIT_REACHED"
          ? 400
          : 409;

      return NextResponse.json(
        {
          ok: false,
          code: reasonCode,
          error: mapRewardApiErrorMessage(reasonCode, { spinCost }),
          ting_coins:
            typeof rpc.ting_coins === "number" ? rpc.ting_coins : undefined,
          spins_today:
            typeof rpc.spins_today === "number" ? rpc.spins_today : undefined,
          daily_spin_limit:
            typeof rpc.daily_spin_limit === "number"
              ? rpc.daily_spin_limit
              : settings.daily_spin_limit,
        },
        { status }
      );
    }

    const prizeCode = String(rpc.prize_code ?? "miss_1");
    const prizeLabel = String(rpc.prize_label ?? prizeCode);
    const shortLabel = String(rpc.short_label ?? prizeLabel);
    const prizeType = normalizePrizeType(rpc.prize_type);
    const valueAmount = Math.max(0, Number(rpc.value_amount ?? 0) || 0);
    const requiresPayout = Boolean(rpc.requires_payout);
    const isMiss = prizeType === "miss";

    if (requiresPayout && valueAmount > 0) {
      const beforeCommitted =
        cashAllowance.effectiveMonthlyBudgetVnd -
        cashAllowance.remainingMonthlyVnd;
      const afterCommitted = beforeCommitted + valueAmount;
      const crossing = detectBudgetThresholdCrossing(
        beforeCommitted,
        afterCommitted,
        cashAllowance.effectiveMonthlyBudgetVnd
      );
      if (crossing) {
        scheduleAdminEssential({
          event: "budget_threshold",
          title:
            crossing === "limit"
              ? "🚨 Quỹ thưởng vừa chạm trần tháng"
              : "⚠️ Quỹ thưởng vừa chạm ngưỡng 80%",
          body: `Một lượt quay vừa trúng ${prizeLabel} (${formatVND(valueAmount)}). Tổng cam kết tháng: ${formatVND(afterCommitted)} / ${formatVND(cashAllowance.effectiveMonthlyBudgetVnd)}.`,
          adminPath: "/admin",
        });
      }
    }

    const payload: SpinApiSuccessDTO = {
      ok: true,
      spin_id: String(rpc.spin_id ?? ""),
      prize_code: prizeCode,
      prize_label: prizeLabel,
      short_label: shortLabel,
      prize_type: prizeType,
      value_amount: valueAmount,
      requires_payout: requiresPayout,
      is_miss: isMiss,
      points_spent: Math.max(0, Number(rpc.points_spent ?? settings.spin_cost_points)),
      ting_coins: Math.max(0, Number(rpc.ting_coins ?? 0)),
      streak_freezes: Math.max(0, Number(rpc.streak_freezes ?? 0)),
      plan: rpc.plan === "pro" ? "pro" : "free",
      pro_expires_at:
        typeof rpc.pro_expires_at === "string" ? rpc.pro_expires_at : null,
      spins_today: Math.max(0, Number(rpc.spins_today ?? 1)),
      daily_spin_limit: Math.max(
        1,
        Number(rpc.daily_spin_limit ?? settings.daily_spin_limit)
      ),
      remaining_spins_today: Math.max(
        0,
        Number(rpc.remaining_spins_today ?? 0)
      ),
      message: buildSpinResultMessage({
        prizeCode,
        prizeLabel,
        prizeType,
        valueAmount,
      }),
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[rewards/spin] Unexpected error:", err);
    return NextResponse.json(
      {
        ok: false,
        code: "SERVER_ERROR",
        error: mapRewardApiErrorMessage("SERVER_ERROR"),
      },
      { status: 500 }
    );
  }
}
