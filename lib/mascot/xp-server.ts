import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { createInAppNotification } from "@/lib/notifications/in-app";
import {
  getMascotEvolution,
  getMascotStageForXp,
  type MascotStageLevel,
} from "@/src/lib/mascot-evolution";
import {
  normalizeWheelPrizeRow,
  shouldResetPrizeMonthStock,
  type WheelPrizeDTO,
} from "@/src/lib/lucky-wheel";
import { getVnMonthKey } from "@/src/lib/wallets";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;
type ServerSupabaseClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;
type ReadableSupabaseClient = AdminSupabaseClient | ServerSupabaseClient;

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
  admin: ReadableSupabaseClient,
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
 * Đọc danh sách giải Vòng quay từ `public.wheel_prizes`, tự chịu lỗi sắp xếp/tên cột
 * và tự reset kho tháng mới khi có quyền ghi (`allowWriteSync = true`).
 */
export async function loadAndSyncWheelPrizesWithStatus(
  client: ReadableSupabaseClient,
  options?: { allowWriteSync?: boolean }
): Promise<{ prizes: WheelPrizeDTO[]; error: string | null }> {
  const currentMonth = getVnMonthKey();
  const allowWriteSync = options?.allowWriteSync ?? true;

  let queryResult = await client
    .from("wheel_prizes")
    .select("*")
    .order("sort_order", { ascending: true });

  if (queryResult.error) {
    console.error(
      "[loadAndSyncWheelPrizes] Ordered query failed, retrying plain select:",
      queryResult.error
    );
    queryResult = await client.from("wheel_prizes").select("*");
  }

  if (queryResult.error || !queryResult.data) {
    console.error(
      "[loadAndSyncWheelPrizes] Failed to load wheel_prizes:",
      queryResult.error
    );
    return {
      prizes: [],
      error: queryResult.error?.message ?? "Không đọc được bảng wheel_prizes",
    };
  }

  const rows = queryResult.data;
  const resetJobs: Array<PromiseLike<unknown>> = [];
  const normalized: WheelPrizeDTO[] = rows
    .map((row, index) => {
      const parsed = normalizeWheelPrizeRow(
        row as unknown as Record<string, unknown>,
        index + 1
      );

      let remainingStock = parsed.remaining_stock;
      let stockMonth = parsed.stock_month;

      if (
        shouldResetPrizeMonthStock(
          { monthly_limit: parsed.monthly_limit, stock_month: stockMonth },
          currentMonth
        )
      ) {
        remainingStock = parsed.monthly_limit;
        stockMonth = currentMonth;
        if (allowWriteSync) {
          const isUuid =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
              parsed.id
            );
          resetJobs.push(
            client
              .from("wheel_prizes")
              .update({
                remaining_stock: parsed.monthly_limit,
                stock_month: currentMonth,
              })
              .eq(isUuid ? "id" : "code", isUuid ? parsed.id : parsed.code)
          );
        }
      }

      return {
        ...parsed,
        remaining_stock: remainingStock,
        stock_month: stockMonth,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);

  if (resetJobs.length > 0) {
    await Promise.allSettled(resetJobs);
  }

  return { prizes: normalized, error: null };
}

/**
 * Đọc danh sách giải Vòng quay & tự động reset kho tháng mới nếu `stock_month !== YYYY-MM` hiện tại.
 */
export async function loadAndSyncWheelPrizes(
  admin: ReadableSupabaseClient,
  options?: { allowWriteSync?: boolean }
): Promise<WheelPrizeDTO[]> {
  const { prizes } = await loadAndSyncWheelPrizesWithStatus(admin, options);
  return prizes;
}
