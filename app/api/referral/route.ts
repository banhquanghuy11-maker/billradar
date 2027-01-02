import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ensureUserReferralCode } from "@/lib/referral/server";
import { getRewardEconomySettings } from "@/lib/rewards/economy-server";
import { getEmailAppUrl } from "@/lib/app-url";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import {
  checkWeeklyShareRewardEligibility,
  getReferralProgress,
  REFERRAL_ACTIVE_BONUS_POINTS,
  REFERRAL_ACTIVE_MIN_DAYS,
  REFERRAL_PRO_BONUS_DAYS,
  REFERRAL_PRO_MILESTONE,
  REFERRAL_SIGNUP_REFERRED_POINTS,
  REFERRAL_SIGNUP_REFERRER_POINTS,
  WEEKLY_SHARE_REWARD_POINTS,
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
    const todayISO = getTodayInHoChiMinh();

    const [referralCode, eventsRes, legacyCountRes, profileRes, economySettings] =
      await Promise.all([
        ensureUserReferralCode(admin, user.id),
        admin
          .from("referral_events")
          .select("*")
          .eq("referrer_id", user.id)
          .order("created_at", { ascending: false })
          .limit(30),
        admin
          .from("referrals")
          .select("id", { count: "exact", head: true })
          .eq("referrer_id", user.id),
        admin
          .from("profiles")
          .select("referred_by, last_share_reward_date")
          .eq("id", user.id)
          .maybeSingle(),
        getRewardEconomySettings(admin),
      ]);

    const events = eventsRes.error ? [] : (eventsRes.data ?? []);
    const resolveReferredUserId = (row: unknown): string => {
      const r = row as Record<string, unknown>;
      return String(r.referred_user_id ?? r.referred_id ?? "");
    };
    const totalReferred = Math.max(
      events.length,
      Number(legacyCountRes.count ?? 0)
    );

    const referredIds = events.map(resolveReferredUserId).filter(Boolean);
    const nameMap = new Map<string, string>();
    if (referredIds.length > 0) {
      const { data: friendProfs } = await admin
        .from("profiles")
        .select("id, display_name, full_name")
        .in("id", referredIds);
      for (const p of friendProfs ?? []) {
        nameMap.set(
          p.id,
          p.display_name?.trim() || p.full_name?.trim() || "Bạn TingVí"
        );
      }
    }

    const invitedFriends = events.map((e) => {
      const refUid = resolveReferredUserId(e);
      return {
        id: e.id,
        name: nameMap.get(refUid) ?? "Bạn TingVí",
        signup_points: Number(
          e.referrer_signup_points ?? REFERRAL_SIGNUP_REFERRER_POINTS
        ),
        active_bonus_points: Number(
          e.active_bonus_points ?? REFERRAL_ACTIVE_BONUS_POINTS
        ),
        active_bonus_awarded: Boolean(e.active_bonus_awarded),
        created_at: e.created_at,
      };
    });

    const totalEarnedPoints =
      events.length > 0
        ? events.reduce(
            (sum, e) =>
              sum +
              Number(e.referrer_signup_points ?? REFERRAL_SIGNUP_REFERRER_POINTS) +
              (e.active_bonus_awarded
                ? Number(e.active_bonus_points ?? REFERRAL_ACTIVE_BONUS_POINTS)
                : 0),
            0
          )
        : totalReferred * REFERRAL_SIGNUP_REFERRER_POINTS;

    const progress = getReferralProgress(totalReferred);
    const shareCheck = checkWeeklyShareRewardEligibility(
      profileRes.data?.last_share_reward_date,
      todayISO
    );

    const baseUrl = getEmailAppUrl();
    const shareUrl = `${baseUrl}/?ref=${encodeURIComponent(referralCode)}`;

    return NextResponse.json({
      referral_code: referralCode,
      share_url: shareUrl,
      referred_by: profileRes.data?.referred_by ?? null,
      reward_coins: economySettings.referral_signup_referrer_points ?? REFERRAL_SIGNUP_REFERRER_POINTS,
      referred_welcome_points: economySettings.referral_signup_referred_points ?? REFERRAL_SIGNUP_REFERRED_POINTS,
      active_bonus_points: economySettings.referral_active_bonus_points ?? REFERRAL_ACTIVE_BONUS_POINTS,
      active_min_days: REFERRAL_ACTIVE_MIN_DAYS,
      weekly_share_points: economySettings.weekly_share_points ?? WEEKLY_SHARE_REWARD_POINTS,
      can_claim_share_reward: shareCheck.eligible,
      next_share_reward_in_days: shareCheck.daysRemaining,
      total_referred: totalReferred,
      total_earned_points: totalEarnedPoints,
      invited_friends: invitedFriends,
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
