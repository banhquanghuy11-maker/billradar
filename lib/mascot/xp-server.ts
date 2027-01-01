import { createAdminClient } from "@/lib/supabase/admin";
import { createInAppNotification } from "@/lib/notifications/in-app";
import {
  getMascotEvolution,
  getMascotStageForXp,
  type MascotStageLevel,
} from "@/src/lib/mascot-evolution";
import {
  normalizeWheelRewardType,
  shouldResetPrizeMonthStock,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import { getVnMonthKey } from "@/src/lib/wallets";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface GrantMascotXpResult {
  mascot_xp: number;
  mascot_stage: MascotStageLevel;
  previous_stage: MascotStageLevel;
  leveled_up: boolean;
}

/**
 * Cộng XP tiến hóa cho Bé Ví và tự cập nhật `mascot_stage` (1..5).
 * Khi lên cấp mới, tự tạo thông báo chúc mừng trong app.
 */
export async function grantMascotXp(
  admin: AdminSupabaseClient,
  userId: string,
  deltaXp: number
): Promise<GrantMascotXpResult> {
  const safeDelta = Math.max(0, Math.floor(deltaXp));
  const { data: profile } = await admin
    .from("profiles")
    .select("mascot_xp, mascot_stage")
    .eq("id", userId)
    .maybeSingle();

  const currentXp = Math.max(0, Number(profile?.mascot_xp ?? 0));
  const prevStage = getMascotStageForXp(currentXp);
  const nextXp = currentXp + safeDelta;
  const nextStage = getMascotStageForXp(nextXp);
  const leveledUp = nextStage > prevStage;

  if (safeDelta > 0 || Number(profile?.mascot_stage ?? 1) !== nextStage) {
    await admin.from("profiles").upsert(
      {
        id: userId,
        mascot_xp: nextXp,
        mascot_stage: nextStage,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
  }

  if (leveledUp) {
    const evo = getMascotEvolution(nextXp);
    await createInAppNotification(admin, {
      userId,
      type: "mascot_evolved",
      title: `${evo.badgeEmoji} Bé Ví tiến hóa: ${evo.title}!`,
      body: `Chúc mừng! Bé Ví đã đạt Cấp ${evo.stage} (${nextXp} XP) với diện mạo hoàn toàn mới.`,
      actionUrl: "/profile",
      sendPush: false,
    });
  }

  return {
    mascot_xp: nextXp,
    mascot_stage: nextStage,
    previous_stage: prevStage,
    leveled_up: leveledUp,
  };
}

/**
 * Đếm số ngày riêng biệt (theo giờ Việt Nam) mà user có ít nhất 1 giao dịch THẬT trong `transactions`
 * (loại trừ hoàn toàn các dòng `balance_adjustment` khớp số dư).
 * Hỗ trợ `windowDays` (VD: 30 ngày gần nhất cho luật chống thợ săn quà 7 ngày/30 ngày).
 */
export async function countUserActiveTxDays(
  admin: AdminSupabaseClient,
  userId: string,
  options?: { windowDays?: number }
): Promise<{ activeDays: number; totalTransactions: number }> {
  let query = admin
    .from("transactions")
    .select("occurred_at, category")
    .eq("user_id", userId)
    .neq("category", "balance_adjustment");

  if (options?.windowDays && options.windowDays > 0) {
    const sinceIso = new Date(
      Date.now() - options.windowDays * 24 * 60 * 60 * 1000
    ).toISOString();
    query = query.gte("occurred_at", sinceIso);
  }

  const { data, error } = await query;

  if (error || !data) {
    return { activeDays: 0, totalTransactions: 0 };
  }

  const vnFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const daySet = new Set<string>();
  for (const row of data) {
    if (!row.occurred_at || row.category === "balance_adjustment") continue;
    const d = new Date(row.occurred_at);
    if (!Number.isNaN(d.getTime())) {
      daySet.add(vnFormatter.format(d));
    }
  }

  return {
    activeDays: daySet.size,
    totalTransactions: data.length,
  };
}

/**
 * Đọc danh sách giải Vòng quay & tự động reset kho tháng mới nếu `stock_month !== YYYY-MM` hiện tại.
 */
export async function loadAndSyncWheelPrizes(
  admin: AdminSupabaseClient
): Promise<WheelPrizeDTO[]> {
  const currentMonth = getVnMonthKey();
  const { data: rows, error } = await admin
    .from("wheel_prizes")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error || !rows) {
    return [];
  }

  const resetJobs: Array<PromiseLike<unknown>> = [];
  const normalized: WheelPrizeDTO[] = rows.map((row) => {
    const monthlyLimit =
      row.monthly_limit !== null && row.monthly_limit !== undefined
        ? Number(row.monthly_limit)
        : null;
    let remainingStock =
      row.remaining_stock !== null && row.remaining_stock !== undefined
        ? Number(row.remaining_stock)
        : null;
    let stockMonth = row.stock_month ?? null;

    if (
      shouldResetPrizeMonthStock(
        { monthly_limit: monthlyLimit, stock_month: stockMonth },
        currentMonth
      )
    ) {
      remainingStock = monthlyLimit;
      stockMonth = currentMonth;
      resetJobs.push(
        admin
          .from("wheel_prizes")
          .update({
            remaining_stock: monthlyLimit,
            stock_month: currentMonth,
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id)
      );
    }

    return {
      id: row.id,
      code: row.code,
      name: row.name,
      short_label: row.short_label,
      emoji: row.emoji,
      color: row.color,
      reward_type: normalizeWheelRewardType(row.reward_type),
      reward_value: Number(row.reward_value ?? 0),
      weight: Number(row.weight ?? 0),
      monthly_limit: monthlyLimit,
      remaining_stock: remainingStock,
      stock_month: stockMonth,
      min_active_days: Math.max(0, Number(row.min_active_days ?? 0)),
      sort_order: Number(row.sort_order ?? 1),
      is_active: Boolean(row.is_active),
    };
  });

  if (resetJobs.length > 0) {
    await Promise.allSettled(resetJobs);
  }

  return normalized;
}
