import { createAdminClient } from "@/lib/supabase/admin";
import {
  computeReferralProBonus,
  generateReferralCode,
  normalizeReferralCode,
  REFERRAL_REWARD_COINS,
  validateReferralClaim,
} from "@/src/lib/referral";
import type { Database } from "@/types/database";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

/**
 * Đảm bảo người dùng luôn có `referral_code` duy nhất dạng 6 ký tự (VD: TV8K2M).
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

  // Fallback đọc lại nếu request song song đã ghi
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
  newTingCoins?: number;
  referrerEarnedProDays?: number;
}

/**
 * Xử lý nhận thưởng mã giới thiệu an toàn trên server (Service Role):
 * - Chống tự mời chính mình
 * - Đảm bảo mỗi user chỉ nhận đúng 1 lần (atomic `referred_by IS NULL`)
 * - Cộng +50 Xu cho cả hai
 * - Mỗi đủ 3, 6, 9... bạn, tự động cộng +7 ngày TingVí Pro cho người mời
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

  const [claimerRes, referrerRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, referred_by, ting_coins")
      .eq("id", claimerUserId)
      .maybeSingle(),
    admin
      .from("profiles")
      .select("id, ting_coins, plan, pro_expires_at")
      .eq("referral_code", code)
      .maybeSingle(),
  ]);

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
  const nextClaimerCoins = currentClaimerCoins + REFERRAL_REWARD_COINS;

  // Cập nhật nguyên tử chỉ khi referred_by IS NULL để chống nhận trùng khi gọi song song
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

  // Ghi nhận vào bảng public.referrals
  const { error: refInsertErr } = await admin.from("referrals").insert({
    referrer_id: referrer.id,
    referred_id: claimerUserId,
    reward_coins: REFERRAL_REWARD_COINS,
  });

  if (refInsertErr) {
    console.error("[claimReferralForUser] insert referrals error:", refInsertErr);
  }

  // Đếm tổng số bạn đã mời của người mời để tính mốc thưởng 3, 6, 9...
  const { count: totalCount } = await admin
    .from("referrals")
    .select("id", { count: "exact", head: true })
    .eq("referrer_id", referrer.id);

  const newTotalReferrals = Number(totalCount ?? 1);
  const proBonus = computeReferralProBonus({
    newTotalReferrals,
    currentProExpiresAt: referrer.pro_expires_at,
  });

  const referrerUpdate: Database["public"]["Tables"]["profiles"]["Update"] = {
    ting_coins: Number(referrer.ting_coins ?? 50) + REFERRAL_REWARD_COINS,
    updated_at: nowIso,
  };

  if (proBonus.milestoneReached && proBonus.nextProExpiresAt) {
    referrerUpdate.plan = "pro";
    referrerUpdate.pro_expires_at = proBonus.nextProExpiresAt;
  }

  const { error: refUpdateErr } = await admin
    .from("profiles")
    .update(referrerUpdate)
    .eq("id", referrer.id);

  if (refUpdateErr) {
    console.error("[claimReferralForUser] update referrer error:", refUpdateErr);
  }

  return {
    claimed: true,
    message: `Tuyệt quá! Cả bạn và người mời đều vừa nhận +${REFERRAL_REWARD_COINS} Xu cho Bé Ví!`,
    rewardCoins: REFERRAL_REWARD_COINS,
    newTingCoins: Number(updatedClaimer.ting_coins ?? nextClaimerCoins),
    referrerEarnedProDays: proBonus.bonusDays,
  };
}
