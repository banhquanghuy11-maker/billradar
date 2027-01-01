import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  computePro3dProgress,
  evaluateRewardRedemption,
} from "@/src/lib/reward-shop";
import { isUserPro } from "@/src/lib/subscription";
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

    const evaluation = evaluateRewardRedemption({
      rewardCode: body?.reward_code,
      currentPoints,
      plan: profile.plan,
      proExpiresAt: profile.pro_expires_at,
      currentExcelCredits,
      currentStreakFreezes,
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

    const { data: redemptionRow } = await admin
      .from("reward_redemptions")
      .insert({
        user_id: user.id,
        reward_code: evaluation.item.code,
        points_spent: evaluation.pointsSpent,
        reward_label: evaluation.item.title,
        metadata: evaluation.metadata,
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
      pro3d_progress: computePro3dProgress(finalCoins),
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
