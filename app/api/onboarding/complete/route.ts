import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  claimReferralForUser,
  ensureUserReferralCode,
} from "@/lib/referral/server";
import { ensureDefaultWallets } from "@/lib/wallets/server";
import {
  getPersonaConfig,
  normalizeCycleType,
  normalizeFinancialGoal,
  normalizeUserPersona,
} from "@/src/lib/persona-config";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OnboardingPayload {
  user_persona?: unknown;
  financial_goal?: unknown;
  initial_balance?: unknown;
  cycle_type?: unknown;
  display_name?: unknown;
  monthly_budget_limit?: unknown;
  referral_code?: unknown;
  skipped?: unknown;
  replace_pins?: unknown;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    let body: OnboardingPayload = {};
    try {
      body = (await request.json()) as OnboardingPayload;
    } catch {
      body = {};
    }

    const skipped = Boolean(body.skipped);
    const persona = normalizeUserPersona(
      typeof body.user_persona === "string" ? body.user_persona : undefined
    );
    const personaCfg = getPersonaConfig(persona);
    const goal = normalizeFinancialGoal(
      typeof body.financial_goal === "string" ? body.financial_goal : undefined
    );
    const cycleType =
      typeof body.cycle_type === "string"
        ? normalizeCycleType(body.cycle_type)
        : personaCfg.defaultCycleType;

    const initialBalanceRaw = Number(body.initial_balance);
    const initialBalance =
      Number.isFinite(initialBalanceRaw) && initialBalanceRaw > 0
        ? Math.min(100_000_000_000, Math.round(initialBalanceRaw))
        : 0;

    const monthlyBudgetRaw = Number(
      body.monthly_budget_limit ?? body.initial_balance
    );
    const monthlyBudgetLimit =
      Number.isFinite(monthlyBudgetRaw) && monthlyBudgetRaw > 0
        ? Math.min(100_000_000_000, Math.round(monthlyBudgetRaw))
        : 0;

    const rawName =
      typeof body.display_name === "string"
        ? body.display_name.trim().slice(0, 60)
        : "";
    const rawReferralCode =
      typeof body.referral_code === "string" ? body.referral_code : null;
    const replacePins = Boolean(body.replace_pins);

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    // 1. Cập nhật profile (onboarding_completed + persona + goal + wallet_dynamic)
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    const updatePayload: Database["public"]["Tables"]["profiles"]["Update"] = {
      onboarding_completed: true,
      budget_mode: "wallet_dynamic",
      updated_at: nowIso,
    };

    if (!skipped) {
      updatePayload.user_persona = persona;
      updatePayload.financial_goal = goal;
      updatePayload.cycle_type = cycleType;
      updatePayload.cycle_start_day = personaCfg.defaultCycleStartDay;
      if (monthlyBudgetLimit > 0) {
        updatePayload.monthly_budget_limit = monthlyBudgetLimit;
      }
      if (rawName.length > 0) {
        updatePayload.display_name = rawName;
        updatePayload.full_name = rawName;
      }
    }

    if (!existingProfile) {
      const insertPayload: Database["public"]["Tables"]["profiles"]["Insert"] = {
        id: user.id,
        onboarding_completed: true,
        user_persona: persona,
        financial_goal: goal,
        budget_mode: "wallet_dynamic",
        cycle_type: cycleType,
        cycle_start_day: personaCfg.defaultCycleStartDay,
        ...(monthlyBudgetLimit > 0
          ? { monthly_budget_limit: monthlyBudgetLimit }
          : {}),
        display_name: rawName || null,
        full_name: rawName || null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      await admin.from("profiles").upsert(insertPayload, { onConflict: "id" });
    } else {
      await admin.from("profiles").update(updatePayload).eq("id", user.id);
    }

    // 2. Song song: sinh mã giới thiệu + khởi tạo ví mặc định + kiểm tra quick_pins hiện có
    const [referralCode, wallets, existingPinsRes] = await Promise.all([
      ensureUserReferralCode(admin, user.id),
      ensureDefaultWallets(admin, user.id).catch((err) => {
        console.warn("[POST /api/onboarding/complete] ensureDefaultWallets:", err);
        return [];
      }),
      admin
        .from("quick_pins")
        .select("id")
        .eq("user_id", user.id)
        .limit(1),
    ]);

    const defaultWallet =
      wallets.find((w) => w.is_default) ?? wallets[0] ?? null;

    // 3. Song song: cập nhật số dư ban đầu vào Ví chính (nếu > 0) + tự sinh 4 nút Ghim nhanh khớp persona
    const postTasks: Array<PromiseLike<unknown>> = [];

    if (!skipped && initialBalance > 0 && defaultWallet) {
      postTasks.push(
        admin
          .from("wallets")
          .update({ balance: initialBalance, updated_at: nowIso })
          .eq("id", defaultWallet.id)
          .eq("user_id", user.id)
      );
    }

    const hasExistingPins = (existingPinsRes.data ?? []).length > 0;
    if (!skipped && (!hasExistingPins || replacePins)) {
      postTasks.push(
        (async () => {
          if (hasExistingPins) {
            await admin.from("quick_pins").delete().eq("user_id", user.id);
          }
          const rows: Database["public"]["Tables"]["quick_pins"]["Insert"][] =
            personaCfg.quickPins.map((pin, index) => ({
              user_id: user.id,
              title: pin.title,
              amount: pin.amount,
              category: pin.category,
              type: "expense",
              wallet_id: defaultWallet?.id ?? null,
              emoji: pin.emoji,
              sort_order: index + 1,
            }));
          await admin.from("quick_pins").insert(rows);
        })()
      );
    }

    let referralClaim: Awaited<ReturnType<typeof claimReferralForUser>> | null =
      null;
    if (rawReferralCode && rawReferralCode.trim().length > 0) {
      postTasks.push(
        claimReferralForUser(admin, user.id, rawReferralCode)
          .then((res) => {
            referralClaim = res;
          })
          .catch((refErr) => {
            console.warn(
              "[POST /api/onboarding/complete] referral claim skipped:",
              refErr
            );
          })
      );
    }

    await Promise.all(postTasks);

    const { data: latestProfile } = await admin
      .from("profiles")
      .select(
        "display_name, full_name, ting_coins, streak_freezes, referral_code, onboarding_completed, user_persona, financial_goal, budget_mode, cycle_type, cycle_start_day, monthly_budget_limit"
      )
      .eq("id", user.id)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      onboarding_completed: true,
      user_persona: normalizeUserPersona(latestProfile?.user_persona ?? persona),
      financial_goal: normalizeFinancialGoal(
        latestProfile?.financial_goal ?? goal
      ),
      budget_mode: "wallet_dynamic",
      cycle_type: normalizeCycleType(latestProfile?.cycle_type ?? cycleType),
      cycle_start_day: Number(
        latestProfile?.cycle_start_day ?? personaCfg.defaultCycleStartDay
      ),
      monthly_budget_limit: Number(
        latestProfile?.monthly_budget_limit ?? monthlyBudgetLimit
      ),
      initial_balance: initialBalance,
      referral_code: latestProfile?.referral_code || referralCode,
      ting_coins: Number(latestProfile?.ting_coins ?? 50),
      streak_freezes: Number(latestProfile?.streak_freezes ?? 1),
      wallets_count: wallets.length,
      referral_claim: referralClaim,
    });
  } catch (err) {
    console.error("[POST /api/onboarding/complete] unexpected error:", err);
    return NextResponse.json(
      { error: "Chưa lưu được thiết lập ban đầu. Bạn thử lại nhé!" },
      { status: 500 }
    );
  }
}
