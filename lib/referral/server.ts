import { createAdminClient } from "@/lib/supabase/admin";
import {
  countUserActiveTxDays,
  grantMascotXp,
} from "@/lib/mascot/xp-server";
import { createInAppNotification } from "@/lib/notifications/in-app";
import { getRewardEconomySettings } from "@/lib/rewards/economy-server";
import {
  computeReferralProBonus,
  generateReferralCode,
  normalizeReferralCode,
  REFERRAL_ACTIVE_BONUS_POINTS,
  REFERRAL_ACTIVE_MIN_DAYS,
  REFERRAL_MASCOT_XP,
  REFERRAL_SIGNUP_REFERRED_POINTS,
  REFERRAL_SIGNUP_REFERRER_POINTS,
  validateReferralClaim,
} from "@/src/lib/referral";
import type { Database } from "@/types/database";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

/**
 * Đảm bảo người dùng luôn có `referral_code` duy nhất dạng 6 ký tự (VD: TV8K2P).
 */
export async function ensureUserReferralCode(
  admin: AdminSupabaseClient,
  userId: string
): Promise<string> {
  const { data: profile } = await admin
    .from("profiles")
    .select("id, referral_code")
    .eq("id", userId)
    .maybeSingle();

  const existing = normalizeReferralCode(profile?.referral_code);
  if (existing) {
    return existing;
  }

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = generateReferralCode();
    const { data: collision } = await admin
      .from("profiles")
      .select("id")
      .eq("referral_code", candidate)
      .maybeSingle();

    if (collision) continue;

    if (!profile) {
      const { error: upsertError } = await admin
        .from("profiles")
        .upsert(
          { id: userId, referral_code: candidate },
          { onConflict: "id" }
        );
      if (!upsertError) return candidate;
    } else {
      const { error: updateError } = await admin
        .from("profiles")
        .update({
          referral_code: candidate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId);
      if (!updateError) return candidate;
    }
  }

  const { data: reread } = await admin
    .from("profiles")
    .select("referral_code")
    .eq("id", userId)
    .maybeSingle();

  return normalizeReferralCode(reread?.referral_code) || generateReferralCode();
}

export interface ClaimReferralResult {
  claimed: boolean;
  reason?: "invalid_code" | "already_claimed" | "self_referral" | "error";
  message: string;
  rewardCoins: number;
  referrerRewardCoins?: number;
  newTingCoins?: number;
  referrerEarnedProDays?: number;
}

/**
 * Xử lý nhận thưởng mời bạn đăng ký an toàn trên server:
 * - Chặn tự mời chính mình & nhận trùng (atomic `referred_by IS NULL`)
 * - Cộng +30 Điểm Ting + 20 XP cho người mời, +20 Điểm Ting + 20 XP cho bạn mới
 * - Ghi nhận `referral_events` (để khi bạn mới ghi chi tiêu đủ 3 ngày tự nổ thêm +50 điểm)
 * - Tạo thông báo trong app + bắn Web Push báo tin vui cho người mời
 */
export async function claimReferralForUser(
  admin: AdminSupabaseClient,
  claimerUserId: string,
  rawCode: string | null | undefined
): Promise<ClaimReferralResult> {
  const code = normalizeReferralCode(rawCode);
  if (!code) {
    return {
      claimed: false,
      reason: "invalid_code",
      message: "Mã giới thiệu không hợp lệ.",
      rewardCoins: 0,
    };
  }

  const [claimerRes, referrerRes, claimerAuthRes, economySettings] =
    await Promise.all([
      admin
        .from("profiles")
        .select("id, display_name, full_name, referred_by, ting_coins")
        .eq("id", claimerUserId)
        .maybeSingle(),
      admin
        .from("profiles")
        .select("id, ting_coins, plan, pro_expires_at")
        .eq("referral_code", code)
        .maybeSingle(),
      admin.auth.admin
        .getUserById(claimerUserId)
        .catch(() => ({ data: { user: null } })),
      getRewardEconomySettings(admin),
    ]);

  const referrerSignupPts =
    economySettings.referral_signup_referrer_points ??
    REFERRAL_SIGNUP_REFERRER_POINTS;
  const referredSignupPts =
    economySettings.referral_signup_referred_points ??
    REFERRAL_SIGNUP_REFERRED_POINTS;
  const activeBonusPts =
    economySettings.referral_active_bonus_points ??
    REFERRAL_ACTIVE_BONUS_POINTS;

  const claimer = claimerRes.data;
  const referrer = referrerRes.data;

  const check = validateReferralClaim({
    claimerUserId,
    claimerAlreadyReferredBy: claimer?.referred_by ?? null,
    referrerUserId: referrer?.id ?? null,
  });

  if (!check.ok) {
    if (check.reason === "already_claimed") {
      return {
        claimed: false,
        reason: "already_claimed",
        message: "Tài khoản này đã nhận quà giới thiệu trước đó rồi.",
        rewardCoins: 0,
      };
    }
    if (check.reason === "self_referral") {
      return {
        claimed: false,
        reason: "self_referral",
        message: "Bạn không thể tự nhập mã giới thiệu của chính mình nhé!",
        rewardCoins: 0,
      };
    }
    return {
      claimed: false,
      reason: "invalid_code",
      message: "Không tìm thấy mã giới thiệu này.",
      rewardCoins: 0,
    };
  }

  if (!referrer) {
    return {
      claimed: false,
      reason: "invalid_code",
      message: "Không tìm thấy mã giới thiệu này.",
      rewardCoins: 0,
    };
  }

  const nowIso = new Date().toISOString();
  const currentClaimerCoins = Number(claimer?.ting_coins ?? 50);
  const nextClaimerCoins = currentClaimerCoins + referredSignupPts;

  const claimerUpdate: Database["public"]["Tables"]["profiles"]["Update"] = {
    referred_by: referrer.id,
    ting_coins: nextClaimerCoins,
    updated_at: nowIso,
  };

  const { data: updatedClaimer, error: claimerErr } = await admin
    .from("profiles")
    .update(claimerUpdate)
    .eq("id", claimerUserId)
    .is("referred_by", null)
    .select("id, ting_coins")
    .maybeSingle();

  if (claimerErr || !updatedClaimer) {
    return {
      claimed: false,
      reason: "already_claimed",
      message: "Tài khoản này đã nhận quà giới thiệu trước đó rồi.",
      rewardCoins: 0,
    };
  }

  // Ghi nhận cả bảng mới `referral_events` (`referred_user_id`) lẫn bảng cũ `referrals` (`referred_id`)
  await Promise.allSettled([
    admin.from("referral_events").insert({
      referrer_id: referrer.id,
      referred_user_id: claimerUserId,
      referral_code: code,
      referrer_signup_points: referrerSignupPts,
      referred_signup_points: referredSignupPts,
      active_bonus_points: activeBonusPts,
      active_bonus_awarded: false,
    }),
    admin.from("referrals").insert({
      referrer_id: referrer.id,
      referred_id: claimerUserId,
      reward_coins: referrerSignupPts,
    }),
  ]);

  // Đếm tổng số bạn đã mời để kiểm tra mốc thưởng 7 ngày Pro
  const { count: eventsCount } = await admin
    .from("referral_events")
    .select("id", { count: "exact", head: true })
    .eq("referrer_id", referrer.id);

  const newTotalReferrals = Math.max(1, Number(eventsCount ?? 1));
  const proBonus = computeReferralProBonus({
    newTotalReferrals,
    currentProExpiresAt: referrer.pro_expires_at,
  });

  const referrerUpdate: Database["public"]["Tables"]["profiles"]["Update"] = {
    ting_coins: Number(referrer.ting_coins ?? 50) + referrerSignupPts,
    updated_at: nowIso,
  };

  if (proBonus.milestoneReached && proBonus.nextProExpiresAt) {
    referrerUpdate.plan = "pro";
    referrerUpdate.pro_expires_at = proBonus.nextProExpiresAt;
  }

  const claimerMetaName =
    typeof claimerAuthRes.data.user?.user_metadata?.full_name === "string"
      ? claimerAuthRes.data.user.user_metadata.full_name.trim()
      : null;
  const claimerDisplayName =
    claimer?.display_name?.trim() ||
    claimer?.full_name?.trim() ||
    claimerMetaName ||
    claimerAuthRes.data.user?.email?.split("@")[0] ||
    "Một người bạn";

  await Promise.allSettled([
    admin.from("profiles").update(referrerUpdate).eq("id", referrer.id),
    grantMascotXp(admin, referrer.id, REFERRAL_MASCOT_XP),
    grantMascotXp(admin, claimerUserId, REFERRAL_MASCOT_XP),
    createInAppNotification(admin, {
      userId: referrer.id,
      type: "referral_signup",
      title: `🎁 ${claimerDisplayName} vừa tham gia TingVí!`,
      body: `Bạn nhận ngay +${referrerSignupPts} Điểm Ting! Khi bạn ấy ghi chi tiêu đủ ${REFERRAL_ACTIVE_MIN_DAYS} ngày sẽ thưởng thêm +${activeBonusPts} điểm.`,
      actionUrl: "/profile",
      metadata: {
        referred_id: claimerUserId,
        points: referrerSignupPts,
      },
      sendPush: true,
      pushTag: `tingvi-ref-signup-${claimerUserId}`,
    }),
  ]);

  return {
    claimed: true,
    message: `Tuyệt quá! Bạn nhận ngay +${referredSignupPts} Điểm Ting quà chào mừng!`,
    rewardCoins: referredSignupPts,
    referrerRewardCoins: referrerSignupPts,
    newTingCoins: Number(updatedClaimer.ting_coins ?? nextClaimerCoins),
    referrerEarnedProDays: proBonus.bonusDays,
  };
}

/**
 * Thưởng chống clone đợt 2:
 * Khi bạn mới được mời ghi chi tiêu đạt đủ 3 ngày riêng biệt,
 * tự động cộng thêm +50 Điểm Ting cho người mời (chỉ cộng duy nhất 1 lần).
 */
export async function checkAndAwardReferralActiveBonus(
  admin: AdminSupabaseClient,
  referredUserId: string
): Promise<boolean> {
  try {
    const { data: eventRow } = await admin
      .from("referral_events")
      .select("id, referrer_id, active_bonus_points, active_bonus_awarded")
      .eq("referred_user_id", referredUserId)
      .eq("active_bonus_awarded", false)
      .maybeSingle();

    if (!eventRow) return false;

    const { activeDays } = await countUserActiveTxDays(admin, referredUserId);
    if (activeDays < REFERRAL_ACTIVE_MIN_DAYS) return false;

    const nowIso = new Date().toISOString();
    const { data: claimedRow } = await admin
      .from("referral_events")
      .update({
        active_bonus_awarded: true,
        active_bonus_awarded_at: nowIso,
      })
      .eq("id", eventRow.id)
      .eq("active_bonus_awarded", false)
      .select("id, referrer_id, active_bonus_points")
      .maybeSingle();

    if (!claimedRow) return false;

    const bonusPts = Math.max(
      1,
      Number(claimedRow.active_bonus_points ?? REFERRAL_ACTIVE_BONUS_POINTS)
    );

    const [referrerProf, referredProf] = await Promise.all([
      admin
        .from("profiles")
        .select("ting_coins")
        .eq("id", claimedRow.referrer_id)
        .maybeSingle(),
      admin
        .from("profiles")
        .select("display_name, full_name")
        .eq("id", referredUserId)
        .maybeSingle(),
    ]);

    const nextReferrerCoins =
      Math.max(0, Number(referrerProf.data?.ting_coins ?? 50)) + bonusPts;
    const friendName =
      referredProf.data?.display_name?.trim() ||
      referredProf.data?.full_name?.trim() ||
      "Người bạn bạn mời";

    await Promise.allSettled([
      admin
        .from("profiles")
        .update({ ting_coins: nextReferrerCoins, updated_at: nowIso })
        .eq("id", claimedRow.referrer_id),
      grantMascotXp(admin, claimedRow.referrer_id, REFERRAL_MASCOT_XP),
      createInAppNotification(admin, {
        userId: claimedRow.referrer_id,
        type: "referral_active_bonus",
        title: `🔥 +${bonusPts} Điểm Ting thưởng trung thành!`,
        body: `${friendName} đã ghi chi tiêu đều đặn ${REFERRAL_ACTIVE_MIN_DAYS} ngày trên TingVí.`,
        actionUrl: "/?open=wheel",
        metadata: { referred_id: referredUserId, bonus_points: bonusPts },
        sendPush: true,
        pushTag: `tingvi-ref-bonus-${claimedRow.id}`,
      }),
    ]);

    return true;
  } catch (err) {
    console.warn("[checkAndAwardReferralActiveBonus] warning:", err);
    return false;
  }
}
