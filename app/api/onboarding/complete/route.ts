import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  claimReferralForUser,
  ensureUserReferralCode,
} from "@/lib/referral/server";
import { ensureDefaultWallets } from "@/lib/wallets/server";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OnboardingPayload {
  display_name?: unknown;
  monthly_budget_limit?: unknown;
  referral_code?: unknown;
  skipped?: unknown;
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
    const rawName =
      typeof body.display_name === "string"
        ? body.display_name.trim().slice(0, 60)
        : "";
    const rawBudget =
      typeof body.monthly_budget_limit === "number" &&
      Number.isFinite(body.monthly_budget_limit) &&
      body.monthly_budget_limit >= 0
        ? Math.round(body.monthly_budget_limit)
        : null;
    const rawReferralCode =
      typeof body.referral_code === "string" ? body.referral_code : null;

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    // 1. Đảm bảo dòng profiles tồn tại & cập nhật tên + ngân sách + onboarding_completed = true
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id, display_name, full_name, monthly_budget_limit, ting_coins, streak_freezes")
      .eq("id", user.id)
      .maybeSingle();

    const updatePayload: Database["public"]["Tables"]["profiles"]["Update"] = {
      onboarding_completed: true,
      updated_at: nowIso,
    };

    if (!skipped && rawName.length > 0) {
      updatePayload.display_name = rawName;
      updatePayload.full_name = rawName;
    }
    if (!skipped && rawBudget !== null) {
      updatePayload.monthly_budget_limit = rawBudget;
    }

    if (!existingProfile) {
      const insertPayload: Database["public"]["Tables"]["profiles"]["Insert"] = {
        id: user.id,
        onboarding_completed: true,
        display_name: rawName || null,
        full_name: rawName || null,
        monthly_budget_limit: rawBudget ?? 5_000_000,
        created_at: nowIso,
        updated_at: nowIso,
      };
      await admin
        .from("profiles")
        .upsert(insertPayload, { onConflict: "id" });
    } else {
      await admin
        .from("profiles")
        .update(updatePayload)
        .eq("id", user.id);
    }

    // 2. Song song: sinh mã giới thiệu duy nhất + khởi tạo sẵn 3 ví mặc định nếu chưa có
    const [referralCode, wallets] = await Promise.all([
      ensureUserReferralCode(admin, user.id),
      ensureDefaultWallets(admin, user.id).catch((err) => {
        console.warn("[POST /api/onboarding/complete] ensureDefaultWallets:", err);
        return [];
      }),
    ]);

    // 3. Nếu có mã giới thiệu kèm theo -> cộng thưởng +50 Xu cho cả hai
    let referralClaim: Awaited<ReturnType<typeof claimReferralForUser>> | null =
      null;
    if (rawReferralCode && rawReferralCode.trim().length > 0) {
      try {
        referralClaim = await claimReferralForUser(
          admin,
          user.id,
          rawReferralCode
        );
      } catch (refErr) {
        console.warn(
          "[POST /api/onboarding/complete] referral claim skipped:",
          refErr
        );
      }
    }

    const { data: latestProfile } = await admin
      .from("profiles")
      .select("display_name, full_name, monthly_budget_limit, ting_coins, streak_freezes, referral_code, onboarding_completed")
      .eq("id", user.id)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      onboarding_completed: true,
      referral_code: latestProfile?.referral_code || referralCode,
      display_name:
        latestProfile?.display_name || latestProfile?.full_name || rawName || null,
      monthly_budget_limit:
        latestProfile?.monthly_budget_limit ?? rawBudget ?? 5_000_000,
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
