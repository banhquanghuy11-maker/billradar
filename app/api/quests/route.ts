import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerUserProStatus } from "@/lib/pro/server";
import { getTodayInHoChiMinh, parseISODate } from "@/src/lib/billing-date";
import { calculateWalletDynamicAllowance } from "@/src/lib/finance-forecast";
import { computeGamification } from "@/src/lib/gamification";
import {
  normalizeCycleStartDay,
  normalizeCycleType,
} from "@/src/lib/persona-config";
import { FREE_LIMITS, PRO_LIMITS } from "@/src/lib/pro-entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type DailyQuestKey =
  | "log_tx"
  | "feed_piggy"
  | "under_budget"
  | "complete_all";

export interface DailyQuestItemDTO {
  key: DailyQuestKey;
  title: string;
  emoji: string;
  reward_coins: number;
  completed: boolean;
  claimed: boolean;
}

const QUEST_DEFS: Array<{
  key: DailyQuestKey;
  title: string;
  emoji: string;
  reward_coins: number;
}> = [
  {
    key: "log_tx",
    title: "Ghi chi tiêu / thu nhập hôm nay",
    emoji: "✍️",
    reward_coins: 10,
  },
  {
    key: "feed_piggy",
    title: "Thanh toán hóa đơn hoặc trả góp hôm nay",
    emoji: "✅",
    reward_coins: 15,
  },
  {
    key: "under_budget",
    title: "Giữ chi hôm nay dưới hạn mức ngày",
    emoji: "🎯",
    reward_coins: 15,
  },
  {
    key: "complete_all",
    title: "Duy trì chuỗi 3+ ngày hoặc xong 2 mục trên",
    emoji: "🔥",
    reward_coins: 20,
  },
];

function getTodayUtcRange(todayISO: string): {
  startUtc: string;
  endUtc: string;
} {
  const { year, month, day } = parseISODate(todayISO);
  const startUtc = new Date(
    Date.UTC(year, month - 1, day, -7, 0, 0)
  ).toISOString();
  const endUtc = new Date(
    Date.UTC(year, month - 1, day + 1, -7, 0, 0)
  ).toISOString();
  return { startUtc, endUtc };
}

async function computeTodayQuests(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  email?: string | null
) {
  const todayISO = getTodayInHoChiMinh();
  const { startUtc, endUtc } = getTodayUtcRange(todayISO);

  const [
    txTodayRes,
    paidTodayRes,
    installmentPaymentsTodayRes,
    claimsTodayRes,
    walletsRes,
    profileRes,
    paymentsRes,
    proStatus,
  ] = await Promise.all([
    admin
      .from("transactions")
      .select("type, amount")
      .eq("user_id", userId)
      .gte("occurred_at", startUtc)
      .lt("occurred_at", endUtc)
      .limit(50),
    admin
      .from("payment_logs")
      .select("id")
      .eq("user_id", userId)
      .gte("paid_at", startUtc)
      .lt("paid_at", endUtc)
      .limit(1),
    admin
      .from("installment_payments")
      .select("id")
      .eq("user_id", userId)
      .eq("paid_at", todayISO)
      .limit(1),
    admin
      .from("quest_claims")
      .select("quest_key")
      .eq("user_id", userId)
      .eq("claim_date", todayISO),
    admin.from("wallets").select("balance").eq("user_id", userId),
    admin
      .from("profiles")
      .select("cycle_type, cycle_start_day")
      .eq("id", userId)
      .maybeSingle(),
    admin
      .from("payment_logs")
      .select("paid_at, due_date_snapshot")
      .eq("user_id", userId)
      .limit(60),
    getServerUserProStatus(admin, userId, email),
  ]);
  if (installmentPaymentsTodayRes.error) {
    throw new Error(
      `Không thể kiểm tra kỳ trả góp hôm nay: ${installmentPaymentsTodayRes.error.message}`
    );
  }

  const multiplier = proStatus.isPro
    ? PRO_LIMITS.coinMultiplier
    : FREE_LIMITS.coinMultiplier;

  const todayRows = txTodayRes.data ?? [];
  const hasTxToday = todayRows.length > 0;
  const todayExpense = todayRows
    .filter((r) => r.type === "expense")
    .reduce((s, r) => s + Number(r.amount ?? 0), 0);

  const hasBillOrInstallmentToday =
    (paidTodayRes.data?.length ?? 0) > 0 ||
    (installmentPaymentsTodayRes.data?.length ?? 0) > 0;

  const totalWalletBalance = (walletsRes.data ?? []).reduce(
    (s, w) => s + Number(w.balance ?? 0),
    0
  );
  const dailyAllowance = calculateWalletDynamicAllowance({
    totalWalletBalance: totalWalletBalance + todayExpense,
    upcomingCycleBills: 0,
    cycleType: normalizeCycleType(profileRes.data?.cycle_type),
    cycleStartDay: normalizeCycleStartDay(profileRes.data?.cycle_start_day),
    todayISO,
  }).dailyAmount;

  const withinDailyBudget =
    hasTxToday && (dailyAllowance <= 0 || todayExpense <= dailyAllowance);

  const currentStreak = computeGamification({
    payments: paymentsRes.data ?? [],
    items: [],
    groupsCount: 0,
    hasBankConfig: false,
  }).currentStreak;

  const completedCoreCount =
    (hasTxToday ? 1 : 0) +
    (hasBillOrInstallmentToday ? 1 : 0) +
    (withinDailyBudget ? 1 : 0);

  const claimedSet = new Set(
    (claimsTodayRes.data ?? []).map((r) => r.quest_key)
  );

  const quests: DailyQuestItemDTO[] = QUEST_DEFS.map((def) => {
    const completed =
      def.key === "log_tx"
        ? hasTxToday
        : def.key === "feed_piggy"
          ? hasBillOrInstallmentToday
          : def.key === "under_budget"
            ? withinDailyBudget
            : currentStreak >= 3 || completedCoreCount >= 2;

    return {
      ...def,
      reward_coins: def.reward_coins * multiplier,
      completed,
      claimed: claimedSet.has(def.key),
    };
  });

  const claimableCount = quests.filter((q) => q.completed && !q.claimed).length;
  const allClaimed = quests.every((q) => q.claimed);

  return {
    date: todayISO,
    is_pro: proStatus.isPro,
    quests,
    claimable_count: claimableCount,
    all_claimed: allClaimed,
  };
}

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
    const summary = await computeTodayQuests(admin, user.id, user.email);
    return NextResponse.json(summary);
  } catch (err) {
    console.error("[GET /api/quests] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể tải nhiệm vụ hôm nay.",
      },
      { status: 500 }
    );
  }
}

const claimQuestSchema = z.object({
  quest_key: z.enum(["log_tx", "feed_piggy", "under_budget", "complete_all"]),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = claimQuestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Nhiệm vụ không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const summary = await computeTodayQuests(admin, user.id, user.email);
    const target = summary.quests.find((q) => q.key === parsed.data.quest_key);

    if (!target) {
      return NextResponse.json(
        { error: "Không tìm thấy nhiệm vụ." },
        { status: 404 }
      );
    }
    if (!target.completed) {
      return NextResponse.json(
        { error: "Bạn chưa hoàn thành mục này hôm nay!" },
        { status: 400 }
      );
    }
    if (target.claimed) {
      return NextResponse.json(
        { error: "Bạn đã nhận điểm cho mục này hôm nay rồi!" },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const { error: claimErr } = await admin.from("quest_claims").insert({
      user_id: user.id,
      claim_date: summary.date,
      quest_key: target.key,
      reward_coins: target.reward_coins,
      claimed_at: nowIso,
    });

    if (claimErr) {
      const isDup = claimErr.code === "23505";
      return NextResponse.json(
        {
          error: isDup
            ? "Bạn đã nhận điểm cho mục này hôm nay rồi!"
            : `Không thể nhận điểm: ${claimErr.message}`,
        },
        { status: isDup ? 409 : 500 }
      );
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("ting_coins")
      .eq("id", user.id)
      .maybeSingle();

    const nextCoins = Number(profile?.ting_coins ?? 50) + target.reward_coins;
    await admin.from("profiles").upsert(
      {
        id: user.id,
        ting_coins: nextCoins,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    );

    const updatedSummary = await computeTodayQuests(admin, user.id, user.email);

    return NextResponse.json({
      ok: true,
      quest_key: target.key,
      reward_coins: target.reward_coins,
      ting_coins: nextCoins,
      label: summary.is_pro
        ? `👑 +${target.reward_coins} Điểm Ting (x2 Pro!)`
        : `+${target.reward_coins} Điểm Ting!`,
      ...updatedSummary,
    });
  } catch (err) {
    console.error("[POST /api/quests] Error:", err);
    return NextResponse.json(
      { error: "Lỗi khi nhận Điểm Ting nhiệm vụ." },
      { status: 500 }
    );
  }
}
