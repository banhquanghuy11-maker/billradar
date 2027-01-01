import { createAdminClient } from "@/lib/supabase/admin";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import {
  calculateCoinGrant,
  COIN_REWARD_AMOUNTS,
  type CoinRewardReason,
} from "@/src/lib/coin-rewards";
import { type MascotEquipped } from "@/src/lib/mascot-items";
import { isUserPro } from "@/src/lib/subscription";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface ServerCoinRewardResult {
  granted: number;
  ting_coins: number;
  daily_coin_earned: number;
  remaining_today: number;
  reason: CoinRewardReason;
}

/**
 * Thưởng Xu TingVí an toàn trên server (trần 60 Xu/ngày).
 * Với "daily_checkin": chỉ thưởng 1 lần duy nhất nếu ngày thưởng gần nhất khác hôm nay.
 */
export async function grantCoinsToUser(
  admin: AdminSupabaseClient,
  userId: string,
  reason: CoinRewardReason
): Promise<ServerCoinRewardResult> {
  const todayISO = getTodayInHoChiMinh();
  const requested = COIN_REWARD_AMOUNTS[reason];

  const { data: profile } = await admin
    .from("profiles")
    .select("ting_coins, daily_coin_earned, last_coin_reward_date")
    .eq("id", userId)
    .maybeSingle();

  const currentCoins = Number(profile?.ting_coins ?? 50);
  const dailyEarned = Number(profile?.daily_coin_earned ?? 0);
  const lastDate = profile?.last_coin_reward_date ?? null;

  // Điểm danh hằng ngày chỉ thưởng khi chưa nhận Xu nào trong ngày hôm nay
  if (reason === "daily_checkin" && lastDate === todayISO) {
    return {
      granted: 0,
      ting_coins: currentCoins,
      daily_coin_earned: dailyEarned,
      remaining_today: Math.max(0, 60 - dailyEarned),
      reason,
    };
  }

  const calc = calculateCoinGrant({
    currentCoins,
    dailyEarned,
    lastRewardDate: lastDate,
    requestedAmount: requested,
    todayISO,
  });

  if (calc.granted <= 0) {
    return {
      granted: 0,
      ting_coins: calc.nextCoins,
      daily_coin_earned: calc.nextDailyEarned,
      remaining_today: calc.remainingToday,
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

  return {
    granted: calc.granted,
    ting_coins: calc.nextCoins,
    daily_coin_earned: calc.nextDailyEarned,
    remaining_today: calc.remainingToday,
    reason,
  };
}

export interface UserMascotStateDTO {
  ting_coins: number;
  daily_coin_earned: number;
  streak_freezes: number;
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
        "ting_coins, daily_coin_earned, last_coin_reward_date, streak_freezes, equipped_hat, equipped_eyewear, equipped_accessory, sound_enabled, plan, pro_expires_at"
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

  return {
    ting_coins: Number(p?.ting_coins ?? 50),
    daily_coin_earned: isSameDay ? Number(p?.daily_coin_earned ?? 0) : 0,
    streak_freezes: Math.max(0, Number(p?.streak_freezes ?? 1)),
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
