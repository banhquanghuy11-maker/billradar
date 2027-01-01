import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  computePro3dProgress,
  EARN_POINTS_TIPS,
  isLifetimeProProfile,
  REWARD_SHOP_ITEMS,
} from "@/src/lib/reward-shop";
import { isUserPro } from "@/src/lib/subscription";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";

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
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const [profileRes, historyRes] = await Promise.all([
      admin
        .from("profiles")
        .select(
          "ting_coins, plan, pro_expires_at, excel_export_credits, streak_freezes"
        )
        .eq("id", user.id)
        .maybeSingle(),
      admin
        .from("reward_redemptions")
        .select("id, reward_code, points_spent, reward_label, metadata, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const p = profileRes.data;
    const tingCoins = Math.max(0, Number(p?.ting_coins ?? 50));
    const excelExportCredits = Math.max(
      0,
      Number(p?.excel_export_credits ?? 0)
    );
    const streakFreezes = Math.max(0, Number(p?.streak_freezes ?? 1));
    const plan = p?.plan === "pro" ? "pro" : "free";
    const proExpiresAt = p?.pro_expires_at ?? null;
    const isPro = isUserPro({ plan, pro_expires_at: proExpiresAt }, user.email);
    const isLifetime = isLifetimeProProfile({
      plan,
      proExpiresAt,
    });

    return NextResponse.json({
      ting_coins: tingCoins,
      plan: isPro ? "pro" : "free",
      is_pro: isPro,
      is_lifetime: isLifetime,
      pro_expires_at: proExpiresAt,
      excel_export_credits: excelExportCredits,
      streak_freezes: streakFreezes,
      pro3d_progress: computePro3dProgress(tingCoins),
      items: REWARD_SHOP_ITEMS,
      earn_tips: EARN_POINTS_TIPS,
      history: historyRes.data ?? [],
    });
  } catch (err) {
    console.error("[GET /api/rewards] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được Cửa hàng Điểm Ting lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
