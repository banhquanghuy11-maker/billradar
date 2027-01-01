import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getRewardEconomySettings } from "@/lib/rewards/economy-server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { checkWeeklyShareRewardEligibility } from "@/src/lib/referral";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Thưởng +10 Điểm Ting cho lần chia sẻ app đầu tiên mỗi tuần
 * (kiểm tra `last_share_reward_date` cách ít nhất 7 ngày).
 */
export async function POST() {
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

    const [profileRes, economySettings] = await Promise.all([
      admin
        .from("profiles")
        .select("ting_coins, last_share_reward_date")
        .eq("id", user.id)
        .maybeSingle(),
      getRewardEconomySettings(admin),
    ]);
    const profile = profileRes.data;
    const sharePoints = economySettings.weekly_share_points;

    const check = checkWeeklyShareRewardEligibility(
      profile?.last_share_reward_date,
      todayISO
    );

    if (!check.eligible) {
      return NextResponse.json({
        awarded: false,
        granted: 0,
        ting_coins: Math.max(0, Number(profile?.ting_coins ?? 50)),
        days_remaining: check.daysRemaining,
        message: `Bạn đã nhận quà chia sẻ tuần này rồi · nhận lại sau ${check.daysRemaining} ngày nhé!`,
      });
    }

    const nextCoins =
      Math.max(0, Number(profile?.ting_coins ?? 50)) + sharePoints;

    await admin.from("profiles").upsert(
      {
        id: user.id,
        ting_coins: nextCoins,
        last_share_reward_date: todayISO,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    return NextResponse.json({
      awarded: true,
      granted: sharePoints,
      ting_coins: nextCoins,
      days_remaining: 7,
      message: `Cảm ơn bạn đã chia sẻ TingVí · +${sharePoints} Điểm Ting!`,
    });
  } catch (err) {
    console.error("[POST /api/rewards/share] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa ghi nhận được quà chia sẻ lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
