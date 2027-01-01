import { createAdminClient } from "@/lib/supabase/admin";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import {
  calculateCoinGrant,
  COIN_REWARD_AMOUNTS,
  type CoinRewardReason,
} from "@/src/lib/coin-rewards";
import { type MascotEquipped } from "@/src/lib/mascot-items";
import { FREE_LIMITS, PRO_LIMITS } from "@/src/lib/pro-entitlements";
import { isUserPro } from "@/src/lib/subscription";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface ServerCoinRewardResult {
  granted: number;
  ting_coins: number;
  daily_coin_earned: number;
  remaining_today: number;
  daily_cap: number;
  is_pro: boolean;
  reason: CoinRewardReason;
  label?: string;
}

/**
 * Thưởng Xu TingVí an toàn trên server:
 * - Miễn phí: 1x Xu, trần 60 Xu/ngày.
 * - TingVí Pro: 2x Xu, trần 120 Xu/ngày (kèm nhãn vui "👑 +XX Xu (x2 TingVí Pro!)").
 */
export async function grantCoinsToUser(
  admin: AdminSupabaseClient,
  userId: string,
  reason: CoinRewardReason,
  email?: string | null,
  overrideRequestedAmount?: number
): Promise<ServerCoinRewardResult> {
  const todayISO = getTodayInHoChiMinh();
  const baseRequested =
    overrideRequestedAmount !== undefined
      ? Math.max(0, Math.floor(overrideRequestedAmount))
      : COIN_REWARD_AMOUNTS[reason];

  const { data: profile } = await admin
    .from("profiles")
    .select("ting_coins, daily_coin_earned, last_coin_reward_date, plan, pro_expires_at")
    .eq("id", userId)
    .maybeSingle();

  const isPro = isUserPro(
    { plan: profile?.plan, pro_expires_at: profile?.pro_expires_at },
    email
  );
  const dailyCap = isPro
    ? PRO_LIMITS.maxDailyCoins
    : FREE_LIMITS.maxDailyCoins;

  const currentCoins = Number(profile?.ting_coins ?? 50);
  const dailyEarned = Number(profile?.daily_coin_earned ?? 0);
  const lastDate = profile?.last_coin_reward_date ?? null;

  // Điểm danh hằng ngày chỉ thưởng khi chưa nhận Xu nào trong ngày hôm nay
  if (reason === "daily_checkin" && lastDate === todayISO) {
    return {
      granted: 0,
      ting_coins: currentCoins,
      daily_coin_earned: dailyEarned,
      remaining_today: Math.max(0, dailyCap - dailyEarned),
      daily_cap: dailyCap,
      is_pro: isPro,
      reason,
    };
  }

  const calc = calculateCoinGrant({
    currentCoins,
    dailyEarned,
    lastRewardDate: lastDate,
    requestedAmount: baseRequested,
    todayISO,
    isPro,
  });

  if (calc.granted <= 0) {
    return {
      granted: 0,
      ting_coins: calc.nextCoins,
      daily_coin_earned: calc.nextDailyEarned,
      remaining_today: calc.remainingToday,
      daily_cap: calc.dailyCap,
      is_pro: isPro,
      reason,
    };
  }

  await admin.from("profiles").upsert(
    {
      id: userId,
      ting_coins: calc.nextCoins,
      daily_coin_earned: calc.nextDailyEarned,
      last_coin_reward_date: calc.nextRewardDate,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );

  const label = isPro
    ? `👑 +${calc.granted} Điểm Ting (x2 Pro!)`
    : undefined;

  return {
    granted: calc.granted,
    ting_coins: calc.nextCoins,
    daily_coin_earned: calc.nextDailyEarned,
    remaining_today: calc.remainingToday,
    daily_cap: calc.dailyCap,
    is_pro: isPro,
    reason,
    label,
  };
}

export interface UserMascotStateDTO {
  ting_coins: number;
  daily_coin_earned: number;
  daily_coin_cap: number;
  streak_freezes: number;
  max_streak_freezes: number;
  mascot_affection: number;
  mascot_xp: number;
  mascot_stage: number;
  equipped: MascotEquipped;
  inventory: string[];
  sound_enabled: boolean;
  is_pro: boolean;
}

export async function getUserMascotState(
  admin: AdminSupabaseClient,
  userId: string,
  email?: string | null
): Promise<UserMascotStateDTO> {
  const [profileRes, invRes] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "ting_coins, daily_coin_earned, last_coin_reward_date, streak_freezes, mascot_affection, mascot_xp, mascot_stage, equipped_hat, equipped_eyewear, equipped_accessory, sound_enabled, plan, pro_expires_at"
      )
      .eq("id", userId)
      .maybeSingle(),
    admin
      .from("mascot_inventory")
      .select("item_key")
      .eq("user_id", userId),
  ]);

  const p = profileRes.data;
  const todayISO = getTodayInHoChiMinh();
  const isSameDay = p?.last_coin_reward_date === todayISO;
  const isPro = isUserPro(
    { plan: p?.plan, pro_expires_at: p?.pro_expires_at },
    email
  );
  const mascotXp = Math.max(0, Number(p?.mascot_xp ?? 0));

  return {
    ting_coins: Number(p?.ting_coins ?? 50),
    daily_coin_earned: isSameDay ? Number(p?.daily_coin_earned ?? 0) : 0,
    daily_coin_cap: isPro
      ? PRO_LIMITS.maxDailyCoins
      : FREE_LIMITS.maxDailyCoins,
    streak_freezes: Math.max(0, Number(p?.streak_freezes ?? 1)),
    max_streak_freezes: isPro
      ? PRO_LIMITS.maxStreakFreezes
      : FREE_LIMITS.maxStreakFreezes,
    mascot_affection: Math.max(0, Number(p?.mascot_affection ?? 10)),
    mascot_xp: mascotXp,
    mascot_stage: Math.max(1, Math.min(5, Number(p?.mascot_stage ?? 1))),
    equipped: {
      hat: p?.equipped_hat ?? null,
      eyewear: p?.equipped_eyewear ?? null,
      accessory: p?.equipped_accessory ?? null,
    },
    inventory: (invRes.data ?? []).map((r) => r.item_key),
    sound_enabled: p?.sound_enabled ?? true,
    is_pro: isPro,
  };
}
