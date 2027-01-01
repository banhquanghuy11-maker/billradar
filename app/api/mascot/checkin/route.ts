import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserMascotState, grantCoinsToUser } from "@/lib/coins/server";
import { grantMonthlyProFreezesIfEligible } from "@/lib/pro/monthly-freezes";
import { getRewardEconomySettings } from "@/lib/rewards/economy-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Điểm danh lần đầu trong ngày: tặng +5 Xu (hoặc +10 Xu x2 Pro)
 * và kiểm tra tự động tặng +2 Khiên giữ chuỗi đầu mỗi tháng cho thành viên Pro.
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
    const economySettings = await getRewardEconomySettings(admin);
    const [coinReward, monthlyFreezeGrant] = await Promise.all([
      grantCoinsToUser(
        admin,
        user.id,
        "daily_checkin",
        user.email,
        economySettings.daily_checkin_points
      ),
      grantMonthlyProFreezesIfEligible(admin, user.id, user.email),
    ]);
    const state = await getUserMascotState(admin, user.id, user.email);

    return NextResponse.json({
      ...state,
      coin_reward: coinReward,
      just_granted_pro_freezes: monthlyFreezeGrant.justGrantedProFreezes,
      granted_freezes_amount: monthlyFreezeGrant.grantedAmount,
    });
  } catch (err) {
    console.error("[POST /api/mascot/checkin] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi điểm danh hằng ngày." },
      { status: 500 }
    );
  }
}
