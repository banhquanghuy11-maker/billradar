import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserMascotState, grantCoinsToUser } from "@/lib/coins/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Điểm danh lần đầu trong ngày: tặng +5 Xu TingVí (chỉ thưởng 1 lần/ngày).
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
    const coinReward = await grantCoinsToUser(admin, user.id, "daily_checkin");
    const state = await getUserMascotState(admin, user.id, user.email);

    return NextResponse.json({
      ...state,
      coin_reward: coinReward,
    });
  } catch (err) {
    console.error("[POST /api/mascot/checkin] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi điểm danh hằng ngày." },
      { status: 500 }
    );
  }
}
