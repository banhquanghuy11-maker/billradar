import * as React from "react";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { computeGamification } from "@/src/lib/gamification";
import {
  normalizeBudgetMode,
  normalizeCycleStartDay,
  normalizeCycleType,
  normalizeFinancialGoal,
  normalizeUserPersona,
} from "@/src/lib/persona-config";
import { isUserPro } from "@/src/lib/subscription";
import { AppShell } from "@/components/layout/app-shell";
import type {
  BudgetMode,
  CycleType,
  FinancialGoal,
  UserPersona,
} from "@/types/database";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let fullName: string | null =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name
        : null;

  const googleAvatarUrl: string | null =
    typeof user.user_metadata?.avatar_url === "string" &&
    user.user_metadata.avatar_url.trim().length > 0
      ? user.user_metadata.avatar_url.trim()
      : typeof user.user_metadata?.picture === "string" &&
          user.user_metadata.picture.trim().length > 0
        ? user.user_metadata.picture.trim()
        : null;

  let avatarUrl: string | null = googleAvatarUrl;
  let streakCount = 0;
  let plan: "free" | "pro" = "free";
  let proExpiresAt: string | null = null;
  let tingCoins = 50;
  let streakFreezes = 1;
  let excelExportCredits = 0;
  let mascotAffection = 10;
  let mascotXp = 0;
  let mascotStage = 1;
  let equippedHat: string | null = null;
  let equippedEyewear: string | null = null;
  let equippedAccessory: string | null = null;
  let soundEnabled = true;
  let onboardingCompleted = true;
  let hasTransactions = false;
  let mascotInventory: string[] = [];
  let userPersona: UserPersona = "student";
  let financialGoal: FinancialGoal = "control_spending";
  let budgetMode: BudgetMode = "wallet_dynamic";
  let cycleType: CycleType = "monthly";
  let cycleStartDay = 1;
  let monthlyBudgetLimit = 5_000_000;
  const isAdmin = isAdminEmail(user.email);

  try {
    let reader: ReturnType<typeof createAdminClient> | typeof supabase = supabase;
    try {
      reader = createAdminClient();
    } catch {
      reader = supabase;
    }

    const [profileRes, paymentsRes, itemsRes, invRes, txCheckRes] =
      await Promise.all([
        reader
          .from("profiles")
          .select(
            "display_name, full_name, avatar_url, plan, pro_expires_at, ting_coins, streak_freezes, excel_export_credits, mascot_affection, mascot_xp, mascot_stage, equipped_hat, equipped_eyewear, equipped_accessory, sound_enabled, onboarding_completed, user_persona, financial_goal, budget_mode, cycle_type, cycle_start_day, monthly_budget_limit"
          )
          .eq("id", user.id)
          .maybeSingle(),
        reader
          .from("payment_logs")
          .select("paid_at, due_date_snapshot")
          .eq("user_id", user.id),
        reader
          .from("recurring_items")
          .select("item_type, status, next_due_date")
          .eq("user_id", user.id),
        reader
          .from("mascot_inventory")
          .select("item_key")
          .eq("user_id", user.id),
        reader
          .from("transactions")
          .select("id")
          .eq("user_id", user.id)
          .limit(1),
      ]);

    hasTransactions = (txCheckRes.data?.length ?? 0) > 0;

    const profile = profileRes.data;
    if (profile?.display_name?.trim()) {
      fullName = profile.display_name.trim();
    } else if (profile?.full_name?.trim()) {
      fullName = profile.full_name.trim();
    }

    if (profile?.avatar_url?.trim()) {
      avatarUrl = profile.avatar_url.trim();
    }

    if (profile?.plan === "pro") {
      plan = "pro";
    }
    proExpiresAt = profile?.pro_expires_at ?? null;
    if (typeof profile?.ting_coins === "number") {
      tingCoins = profile.ting_coins;
    }
    if (typeof profile?.streak_freezes === "number") {
      streakFreezes = Math.max(0, profile.streak_freezes);
    }
    if (typeof profile?.excel_export_credits === "number") {
      excelExportCredits = Math.max(0, profile.excel_export_credits);
    }
    if (typeof profile?.mascot_affection === "number") {
      mascotAffection = Math.max(0, profile.mascot_affection);
    }
    if (typeof profile?.mascot_xp === "number") {
      mascotXp = Math.max(0, profile.mascot_xp);
    }
    if (typeof profile?.mascot_stage === "number") {
      mascotStage = Math.max(1, Math.min(5, profile.mascot_stage));
    }
    equippedHat = profile?.equipped_hat ?? null;
    equippedEyewear = profile?.equipped_eyewear ?? null;
    equippedAccessory = profile?.equipped_accessory ?? null;
    if (typeof profile?.sound_enabled === "boolean") {
      soundEnabled = profile.sound_enabled;
    }
    if (profile) {
      onboardingCompleted = Boolean(profile.onboarding_completed);
      userPersona = normalizeUserPersona(profile.user_persona);
      financialGoal = normalizeFinancialGoal(profile.financial_goal);
      budgetMode = normalizeBudgetMode(profile.budget_mode);
      cycleType = normalizeCycleType(profile.cycle_type);
      cycleStartDay = normalizeCycleStartDay(profile.cycle_start_day);
      monthlyBudgetLimit = Math.max(
        0,
        Math.round(Number(profile.monthly_budget_limit ?? 5_000_000))
      );
    } else {
      onboardingCompleted = false;
    }
    mascotInventory = (invRes.data ?? []).map((r) => r.item_key);

    streakCount = computeGamification({
      payments: paymentsRes.data ?? [],
      items: itemsRes.data ?? [],
      groupsCount: 0,
      hasBankConfig: false,
    }).currentStreak;
  } catch {
    // Dự phòng nếu chưa có bảng/cột
  }

  const isPro = isUserPro({ plan, pro_expires_at: proExpiresAt }, user.email);

  return (
    <AppShell
      user={{
        id: user.id,
        email: user.email ?? "",
        fullName,
        avatarUrl,
        googleAvatarUrl,
        streakCount,
        isAdmin,
        isPro,
        plan: isPro ? "pro" : "free",
        proExpiresAt,
        tingCoins,
        streakFreezes,
        excelExportCredits,
        mascotAffection,
        mascotXp,
        mascotStage,
        equipped: {
          hat: equippedHat,
          eyewear: equippedEyewear,
          accessory: equippedAccessory,
        },
        mascotInventory,
        soundEnabled,
        onboardingCompleted,
        hasTransactions,
        prefs: {
          userPersona,
          financialGoal,
          budgetMode,
          cycleType,
          cycleStartDay,
          monthlyBudgetLimit,
        },
      }}
    >
      {children}
    </AppShell>
  );
}
