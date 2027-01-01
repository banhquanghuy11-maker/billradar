import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { grantCoinsToUser } from "@/lib/coins/server";
import {
  adjustWalletBalance,
  ensureDefaultWallets,
  txBalanceDelta,
} from "@/lib/wallets/server";
import {
  getTxCategoryMeta,
  getVnMonthKey,
  type TransactionDTO,
} from "@/src/lib/wallets";
import type { TransactionType } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createTxSchema = z.object({
  type: z.enum(["expense", "income"]).default("expense"),
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền phải lớn hơn 0.")
    .max(1_000_000_000_000, "Số tiền quá lớn."),
  category: z.string().trim().min(1).max(40).default("other"),
  note: z.string().trim().max(200).optional().default(""),
  wallet_id: z.string().uuid().nullable().optional(),
  occurred_at: z.string().datetime({ offset: true }).optional(),
});

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const monthParam = searchParams.get("month")?.trim() ?? "";
    const hasMonthFilter = /^\d{4}-\d{2}$/.test(monthParam);
    const includeTrend = searchParams.get("trend") === "1";
    const limitParam = Math.min(
      500,
      Math.max(1, Number(searchParams.get("limit") || 200))
    );

    const admin = createAdminClient();

    // Tải song song ví, giao dịch tháng và (tùy chọn) dữ liệu 6 tháng gần nhất
    let txQuery = admin
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("occurred_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limitParam);

    if (hasMonthFilter) {
      const [yStr, mStr] = monthParam.split("-");
      const y = Number(yStr);
      const m = Number(mStr);
      // Mở rộng 1 ngày mỗi đầu để khớp chính xác múi giờ Asia/Ho_Chi_Minh (+07:00)
      const startUtc = new Date(Date.UTC(y, m - 1, 1, -7, 0, 0)).toISOString();
      const endUtc = new Date(Date.UTC(y, m, 1, -7, 0, 0)).toISOString();
      txQuery = txQuery.gte("occurred_at", startUtc).lt("occurred_at", endUtc);
    }

    const baseMonthKey = hasMonthFilter ? monthParam : getVnMonthKey();
    const [baseY, baseM] = baseMonthKey.split("-").map(Number);
    const sixMonthKeys: string[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(baseY, baseM - 1 - i, 1));
      sixMonthKeys.push(
        `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
      );
    }
    const [firstY, firstM] = sixMonthKeys[0].split("-").map(Number);
    const trendStartUtc = new Date(Date.UTC(firstY, firstM - 1, 1, -7, 0, 0)).toISOString();
    const trendEndUtc = new Date(Date.UTC(baseY, baseM, 1, -7, 0, 0)).toISOString();

    const [wallets, txRes, trendRes] = await Promise.all([
      ensureDefaultWallets(admin, user.id),
      txQuery,
      includeTrend
        ? admin
            .from("transactions")
            .select("type, amount, occurred_at")
            .eq("user_id", user.id)
            .gte("occurred_at", trendStartUtc)
            .lt("occurred_at", trendEndUtc)
            .limit(3000)
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (txRes.error) {
      return NextResponse.json(
        { error: `Không thể tải sổ giao dịch: ${txRes.error.message}` },
        { status: 500 }
      );
    }

    const walletMap = new Map(wallets.map((w) => [w.id, w]));
    const rawRows = txRes.data ?? [];

    const filteredRows = hasMonthFilter
      ? rawRows.filter((row) => getVnMonthKey(row.occurred_at) === monthParam)
      : rawRows;

    const transactions: TransactionDTO[] = filteredRows.map((row) => {
      const w = row.wallet_id ? walletMap.get(row.wallet_id) : null;
      const txType: TransactionType =
        row.type === "income" ? "income" : "expense";
      return {
        id: row.id,
        user_id: row.user_id,
        wallet_id: row.wallet_id,
        wallet_name: w?.name ?? null,
        wallet_color: w?.color ?? null,
        type: txType,
        amount: Number(row.amount ?? 0),
        category: row.category || (txType === "income" ? "other_income" : "other"),
        note: row.note ?? "",
        occurred_at: row.occurred_at,
        created_at: row.created_at,
      };
    });

    let totalExpense = 0;
    let totalIncome = 0;
    const categoryTotals = new Map<string, { amount: number; count: number }>();

    for (const tx of transactions) {
      if (tx.type === "income") {
        totalIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
        const curr = categoryTotals.get(tx.category) ?? { amount: 0, count: 0 };
        curr.amount += tx.amount;
        curr.count += 1;
        categoryTotals.set(tx.category, curr);
      }
    }

    const categoryBreakdown = Array.from(categoryTotals.entries())
      .map(([categoryId, stats]) => {
        const meta = getTxCategoryMeta(categoryId, "expense");
        return {
          category: categoryId,
          label: meta.label,
          emoji: meta.emoji,
          colorHex: meta.colorHex,
          amount: stats.amount,
          count: stats.count,
          percentage:
            totalExpense > 0
              ? Math.round((stats.amount / totalExpense) * 1000) / 10
              : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    const sixMonthTrend = includeTrend
      ? sixMonthKeys.map((mk) => {
          let income = 0;
          let expense = 0;
          let count = 0;
          for (const row of trendRes.data ?? []) {
            if (getVnMonthKey(row.occurred_at) !== mk) continue;
            const amt = Number(row.amount ?? 0);
            if (row.type === "income") {
              income += amt;
            } else {
              expense += amt;
            }
            count += 1;
          }
          const monthNum = Number(mk.split("-")[1]);
          return {
            month: mk,
            label: `T${monthNum}`,
            income,
            expense,
            count,
          };
        })
      : undefined;

    return NextResponse.json({
      transactions,
      wallets,
      total_balance: wallets.reduce((s, w) => s + w.balance, 0),
      six_month_trend: sixMonthTrend,
      summary: {
        month: hasMonthFilter ? monthParam : getVnMonthKey(),
        total_expense: totalExpense,
        total_income: totalIncome,
        net: totalIncome - totalExpense,
        count: transactions.length,
        category_breakdown: categoryBreakdown,
      },
    });
  } catch (err) {
    console.error("[GET /api/transactions] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Không thể tải danh sách chi tiêu.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Thông tin giao dịch chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const wallets = await ensureDefaultWallets(admin, user.id);
    const input = parsed.data;
    const amount = Math.round(input.amount);

    const targetWallet = input.wallet_id
      ? wallets.find((w) => w.id === input.wallet_id) ?? null
      : wallets.find((w) => w.is_default) ?? wallets[0] ?? null;

    if (input.wallet_id && !targetWallet) {
      return NextResponse.json(
        { error: "Không tìm thấy ví bạn đã chọn." },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();
    const occurredAt = input.occurred_at || nowIso;

    const { data: inserted, error: insertError } = await admin
      .from("transactions")
      .insert({
        user_id: user.id,
        wallet_id: targetWallet?.id ?? null,
        type: input.type,
        amount,
        category: input.category,
        note: input.note ?? "",
        occurred_at: occurredAt,
        created_at: nowIso,
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: insertError?.message || "Không thể lưu giao dịch." },
        { status: 500 }
      );
    }

    // Kiểm tra giới hạn chi tiêu của danh mục trong tháng nếu đây là khoản Chi
    const monthKey = getVnMonthKey(occurredAt);
    const [yStr, mStr] = monthKey.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    const monthStartUtc = new Date(Date.UTC(y, m - 1, 1, -7, 0, 0)).toISOString();
    const monthEndUtc = new Date(Date.UTC(y, m, 1, -7, 0, 0)).toISOString();

    const [updatedWallet, coinReward, budgetAlert] = await Promise.all([
      targetWallet
        ? adjustWalletBalance(
            admin,
            user.id,
            targetWallet.id,
            txBalanceDelta(input.type, amount)
          )
        : Promise.resolve(null),
      grantCoinsToUser(admin, user.id, "tx", user.email).catch(() => null),
      input.type === "expense"
        ? (async () => {
            try {
              const { data: budgetRow } = await admin
                .from("category_budgets")
                .select("monthly_limit")
                .eq("user_id", user.id)
                .eq("category", input.category)
                .maybeSingle();
              if (!budgetRow || Number(budgetRow.monthly_limit) <= 0) {
                return null;
              }
              const limit = Number(budgetRow.monthly_limit);
              const { data: catTxs } = await admin
                .from("transactions")
                .select("amount, occurred_at")
                .eq("user_id", user.id)
                .eq("type", "expense")
                .eq("category", input.category)
                .gte("occurred_at", monthStartUtc)
                .lt("occurred_at", monthEndUtc);

              const spent = (catTxs ?? [])
                .filter((r) => getVnMonthKey(r.occurred_at) === monthKey)
                .reduce((s, r) => s + Number(r.amount ?? 0), 0);
              const percent = Math.round((spent / limit) * 100);
              if (percent < 80) return null;

              const meta = getTxCategoryMeta(input.category, "expense");
              return {
                category: input.category,
                label: meta.label,
                emoji: meta.emoji,
                spent,
                limit,
                percent,
                over: spent >= limit,
                over_amount: Math.max(0, spent - limit),
              };
            } catch {
              return null;
            }
          })()
        : Promise.resolve(null),
    ]);

    const dto: TransactionDTO = {
      id: inserted.id,
      user_id: inserted.user_id,
      wallet_id: inserted.wallet_id,
      wallet_name: updatedWallet?.name ?? targetWallet?.name ?? null,
      wallet_color: updatedWallet?.color ?? targetWallet?.color ?? null,
      type: input.type,
      amount,
      category: inserted.category,
      note: inserted.note ?? "",
      occurred_at: inserted.occurred_at,
      created_at: inserted.created_at,
    };

    return NextResponse.json(
      {
        transaction: dto,
        wallet: updatedWallet,
        coin_reward: coinReward,
        budget_alert: budgetAlert,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/transactions] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi lưu giao dịch." },
      { status: 500 }
    );
  }
}
