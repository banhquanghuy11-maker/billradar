import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ensureUserReferralCode } from "@/lib/referral/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { computeGamification } from "@/src/lib/gamification";
import { buildWeeklyWrapped } from "@/src/lib/weekly-wrapped";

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
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const sinceIso = new Date(Date.now() - 16 * 24 * 60 * 60 * 1000).toISOString();

    const [txRes, profileRes, paymentsRes, referralCode] = await Promise.all([
      admin
        .from("transactions")
        .select("type, amount, category, note, occurred_at")
        .eq("user_id", user.id)
        .gte("occurred_at", sinceIso)
        .order("occurred_at", { ascending: false }),
      admin
        .from("profiles")
        .select(
          "display_name, full_name, monthly_budget_limit, mascot_xp, referral_code"
        )
        .eq("id", user.id)
        .maybeSingle(),
      admin
        .from("payment_logs")
        .select("paid_at, due_date_snapshot")
        .eq("user_id", user.id),
      ensureUserReferralCode(admin, user.id).catch(() => null),
    ]);

    const profile = profileRes.data;
    const monthlyBudget = Math.max(
      1_000_000,
      Number(profile?.monthly_budget_limit ?? 5_000_000)
    );
    const dailyLimit = Math.round(monthlyBudget / 30);

    const streakCount = computeGamification({
      payments: paymentsRes.data ?? [],
      items: [],
      groupsCount: 0,
      hasBankConfig: false,
    }).currentStreak;

    const displayName =
      profile?.display_name?.trim() ||
      profile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : "") ||
      user.email?.split("@")[0] ||
      "Bạn";

    const wrapped = buildWeeklyWrapped({
      transactions: (txRes.data ?? []).map((t) => ({
        type: t.type,
        amount: Number(t.amount ?? 0),
        category: t.category,
        note: t.note ?? null,
        occurred_at: t.occurred_at,
      })),
      todayISO: getTodayInHoChiMinh(),
      dailyBudgetLimit: dailyLimit,
      streakCount,
      mascotXp: Number(profile?.mascot_xp ?? 0),
      referralCode: profile?.referral_code || referralCode,
      displayName,
    });

    return NextResponse.json(wrapped);
  } catch (err) {
    console.error("[GET /api/insights/weekly] Error:", err);
    return NextResponse.json(
      { error: "Chưa tổng hợp được Bản tin tuần lúc này." },
      { status: 500 }
    );
  }
}
