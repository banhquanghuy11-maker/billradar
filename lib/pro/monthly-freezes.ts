import { createAdminClient } from "@/lib/supabase/admin";
import {
  evaluateMonthlyProFreezeGrant,
  getCurrentVnYearMonth,
} from "@/src/lib/pro-entitlements";
import { isUserPro } from "@/src/lib/subscription";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface MonthlyFreezeGrantResult {
  justGrantedProFreezes: boolean;
  grantedAmount: number;
  streakFreezes: number;
  grantMonth: string;
}

/**
 * Tự động tặng +2 Khiên giữ chuỗi đầu mỗi tháng (theo giờ Việt Nam `YYYY-MM`)
 * cho thành viên TingVí Pro đang còn hạn (tối đa giữ 6 khiên).
 * Chạy siêu nhẹ & an toàn tuyệt đối (không làm chậm trang nếu DB chưa có cột).
 */
export async function grantMonthlyProFreezesIfEligible(
  admin: AdminSupabaseClient,
  userId: string,
  email?: string | null
): Promise<MonthlyFreezeGrantResult> {
  const currentMonth = getCurrentVnYearMonth();

  try {
    const { data: profile, error } = await admin
      .from("profiles")
      .select("plan, pro_expires_at, streak_freezes, last_pro_freeze_grant_month")
      .eq("id", userId)
      .maybeSingle();

    if (error || !profile) {
      return {
        justGrantedProFreezes: false,
        grantedAmount: 0,
        streakFreezes: 1,
        grantMonth: currentMonth,
      };
    }

    const isPro = isUserPro(
      { plan: profile.plan, pro_expires_at: profile.pro_expires_at },
      email
    );
    const currentFreezes = Math.max(0, Number(profile.streak_freezes ?? 1));

    const evaluation = evaluateMonthlyProFreezeGrant({
      isPro,
      lastGrantMonth: profile.last_pro_freeze_grant_month ?? null,
      currentFreezes,
      currentMonth,
    });

    if (!evaluation.eligible) {
      return {
        justGrantedProFreezes: false,
        grantedAmount: 0,
        streakFreezes: currentFreezes,
        grantMonth: currentMonth,
      };
    }

    const { error: updateErr } = await admin
      .from("profiles")
      .update({
        streak_freezes: evaluation.nextFreezes,
        last_pro_freeze_grant_month: evaluation.grantMonth,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (updateErr) {
      console.warn(
        "[monthly-freezes] Không thể lưu quà khiên tháng mới:",
        updateErr.message
      );
      return {
        justGrantedProFreezes: false,
        grantedAmount: 0,
        streakFreezes: currentFreezes,
        grantMonth: currentMonth,
      };
    }

    return {
      justGrantedProFreezes: evaluation.grantedAmount > 0,
      grantedAmount: evaluation.grantedAmount,
      streakFreezes: evaluation.nextFreezes,
      grantMonth: evaluation.grantMonth,
    };
  } catch (err) {
    console.warn("[monthly-freezes] Unexpected error:", err);
    return {
      justGrantedProFreezes: false,
      grantedAmount: 0,
      streakFreezes: 1,
      grantMonth: currentMonth,
    };
  }
}
