import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ensureUserReferralCode } from "@/lib/referral/server";
import { getEmailAppUrl } from "@/lib/app-url";
import {
  getReferralProgress,
  REFERRAL_PRO_BONUS_DAYS,
  REFERRAL_PRO_MILESTONE,
  REFERRAL_REWARD_COINS,
} from "@/src/lib/referral";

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

    const [referralCode, countRes, profileRes] = await Promise.all([
      ensureUserReferralCode(admin, user.id),
      admin
        .from("referrals")
        .select("id", { count: "exact", head: true })
        .eq("referrer_id", user.id),
      admin
        .from("profiles")
        .select("referred_by")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    const totalReferred = Number(countRes.count ?? 0);
    const progress = getReferralProgress(totalReferred);
    const baseUrl = getEmailAppUrl();
    const shareUrl = `${baseUrl}/?ref=${encodeURIComponent(referralCode)}`;

    return NextResponse.json({
      referral_code: referralCode,
      share_url: shareUrl,
      referred_by: profileRes.data?.referred_by ?? null,
      reward_coins: REFERRAL_REWARD_COINS,
      milestone_target: REFERRAL_PRO_MILESTONE,
      milestone_pro_days: REFERRAL_PRO_BONUS_DAYS,
      ...progress,
    });
  } catch (err) {
    console.error("[GET /api/referral] unexpected error:", err);
    return NextResponse.json(
      { error: "Không thể tải thông tin mời bạn bè." },
      { status: 500 }
    );
  }
}
