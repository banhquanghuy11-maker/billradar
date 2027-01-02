import { NextResponse } from "next/server";
import {
  computeServerCashAllowance,
  readSingaporeEconomySettings,
} from "@/lib/rewards/store-server";
import { checkUserAndIpRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  CASH_PRIZE_MIN_ACTIVE_DAYS,
  isValidRedeemCode,
  mapRewardApiErrorMessage,
  REDEEM_CATALOG,
  type RedeemApiSuccessDTO,
} from "@/src/lib/reward-store";
import { isUserPro } from "@/src/lib/subscription";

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
      namespace: "reward-store-redeem",
      userId: user.id,
      request,
      limit: 6,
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

    const body = (await request.json().catch(() => null)) as {
      reward_code?: unknown;
    } | null;

    if (!isValidRedeemCode(body?.reward_code)) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_REWARD",
          error: "Phần thưởng không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const rewardCode = body.reward_code;
    const catalogItem = REDEEM_CATALOG.find((item) => item.code === rewardCode)!;
    const admin = createAdminClient();

    let allowCash = false;
    if (rewardCode === "cash_20k") {
      const settings = await readSingaporeEconomySettings(admin);
      const cashAllowance = await computeServerCashAllowance(admin, user.id, {
        settings,
        minActiveDays: CASH_PRIZE_MIN_ACTIVE_DAYS,
      });
      allowCash = cashAllowance.allowCash;
    }

    const { data: rpcRaw, error: rpcError } = await admin.rpc(
      "redeem_ting_reward",
      {
        p_user_id: user.id,
        p_reward_code: rewardCode,
        p_allow_cash: allowCash,
      }
    );

    if (rpcError) {
      console.error("[rewards/redeem] RPC redeem_ting_reward error:", {
        code: rpcError.code,
        message: rpcError.message,
        details: rpcError.details,
        hint: rpcError.hint,
        userId: user.id,
        rewardCode,
        allowCash,
      });
      const errCode =
        rpcError.code === "PGRST202" || rpcError.code === "42883"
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
      console.error("[rewards/redeem] Invalid RPC payload:", {
        rpcRaw,
        userId: user.id,
        rewardCode,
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
      const reasonCode = String(rpc.code ?? "REDEEM_REJECTED");
      const requiredPoints = Number(rpc.required_points ?? catalogItem.points);
      if (
        reasonCode !== "INSUFFICIENT_POINTS" &&
        reasonCode !== "ALREADY_LIFETIME" &&
        reasonCode !== "CASH_BUDGET_LOCKED"
      ) {
        console.error("[rewards/redeem] RPC rejected redeem:", {
          reasonCode,
          rpc,
          userId: user.id,
          rewardCode,
        });
      }
      return NextResponse.json(
        {
          ok: false,
          code: reasonCode,
          error: mapRewardApiErrorMessage(reasonCode, { requiredPoints }),
        },
        { status: 400 }
      );
    }

    const rawPlan: "free" | "pro" = rpc.plan === "pro" ? "pro" : "free";
    const proExpiresAt =
      typeof rpc.pro_expires_at === "string" ? rpc.pro_expires_at : null;
    const isPro = isUserPro({ plan: rawPlan, pro_expires_at: proExpiresAt }, user.email);
    const requiresPayout = Boolean(rpc.requires_payout);
    const redemptionId = String(rpc.redemption_id ?? "");
    const pointsSpent = Math.max(0, Number(rpc.points_spent ?? catalogItem.points));
    const rewardLabel = String(rpc.reward_label ?? catalogItem.title);
    const createdAt =
      typeof rpc.created_at === "string" ? rpc.created_at : new Date().toISOString();

    const message =
      rewardCode === "streak_freeze_1x"
        ? `Đã thêm +1 Khiên giữ chuỗi (hiện có ${Number(rpc.streak_freezes ?? 1)} khiên).`
        : rewardCode === "cash_20k"
          ? "Đã đổi Lì xì 20.000đ. Nhập tài khoản ngân hàng để nhận chuyển khoản VietQR nhé."
          : `Đã kích hoạt ${rewardLabel} thành công!`;

    const payload: RedeemApiSuccessDTO = {
      ok: true,
      redemption_id: redemptionId,
      reward_code: rewardCode,
      reward_label: rewardLabel,
      points_spent: pointsSpent,
      requires_payout: requiresPayout,
      cash_value_vnd: Math.max(0, Number(rpc.cash_value_vnd ?? 0)),
      ting_coins: Math.max(0, Number(rpc.ting_coins ?? 0)),
      streak_freezes: Math.max(0, Number(rpc.streak_freezes ?? 0)),
      plan: isPro ? "pro" : "free",
      is_pro: isPro,
      pro_expires_at: proExpiresAt,
      message,
      redemption: {
        id: redemptionId,
        reward_code: rewardCode,
        points_spent: pointsSpent,
        reward_label: rewardLabel,
        created_at: createdAt,
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[rewards/redeem] Unexpected error:", err);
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
