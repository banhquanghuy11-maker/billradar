import { after, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { grantCoinsToUser } from "@/lib/coins/server";
import { grantMascotXp } from "@/lib/mascot/xp-server";
import { checkAndAwardReferralActiveBonus } from "@/lib/referral/server";
import { MASCOT_XP_REWARDS } from "@/src/lib/mascot-evolution";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  adjustWalletBalance,
  ensureDefaultWallets,
  txBalanceDelta,
} from "@/lib/wallets/server";
import {
  getTxCategoryMeta,
  getVnMonthKey,
  isBalanceAdjustmentCategory,
  normalizeWalletColor,
  normalizeWalletType,
  summarizeTransactionsExcludingAdjustments,
  type TransactionDTO,
  type WalletDTO,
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
            .select("type, amount, category, occurred_at")
            .eq("user_id", user.id)
            .gte("occurred_at", trendStartUtc)
            .lt("occurred_at", trendEndUtc)
            .limit(3000)
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (txRes.error) {
      console.error("[GET /api/transactions] query error:", txRes.error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            txRes.error,
            "Chưa tải được sổ giao dịch, bạn thử lại nhé."
          ),
        },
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

    const { totalExpense, totalIncome, categoryTotals } =
      summarizeTransactionsExcludingAdjustments(transactions);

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
            if (isBalanceAdjustmentCategory(row.category)) continue;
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
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được danh sách chi tiêu, bạn thử lại nhé."
        ),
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
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin giao dịch chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const input = parsed.data;
    const amount = Math.round(input.amount);

    let targetWallet: WalletDTO | null = null;
    if (input.wallet_id) {
      const { data: picked } = await admin
        .from("wallets")
        .select("*")
        .eq("id", input.wallet_id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!picked) {
        return NextResponse.json(
          { error: "Không tìm thấy ví bạn đã chọn." },
          { status: 404 }
        );
      }
      targetWallet = {
        ...picked,
        type: normalizeWalletType(picked.type),
        color: normalizeWalletColor(picked.color),
        balance: Number(picked.balance ?? 0),
      };
    } else {
      const wallets = await ensureDefaultWallets(admin, user.id);
      targetWallet = wallets.find((w) => w.is_default) ?? wallets[0] ?? null;
    }

    const nowIso = new Date().toISOString();
    const occurredAt = input.occurred_at || nowIso;

    // Chạy song song: lưu giao dịch + cộng/trừ số dư ví + kiểm tra trần danh mục (nếu là Chi)
    const monthKey = getVnMonthKey(occurredAt);
    const [yStr, mStr] = monthKey.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    const monthStartUtc = new Date(Date.UTC(y, m - 1, 1, -7, 0, 0)).toISOString();
    const monthEndUtc = new Date(Date.UTC(y, m, 1, -7, 0, 0)).toISOString();

    const [insertRes, updatedWallet, budgetRowRes] = await Promise.all([
      admin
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
        .single(),
      targetWallet
        ? adjustWalletBalance(
            admin,
            user.id,
            targetWallet.id,
            txBalanceDelta(input.type, amount)
          )
        : Promise.resolve(null),
      input.type === "expense"
        ? admin
            .from("category_budgets")
            .select("monthly_limit")
            .eq("user_id", user.id)
            .eq("category", input.category)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (insertRes.error || !insertRes.data) {
      // Hoàn tác số dư ví nếu insert lỗi hiếm gặp
      if (targetWallet && updatedWallet) {
        await adjustWalletBalance(
          admin,
          user.id,
          targetWallet.id,
          -txBalanceDelta(input.type, amount)
        ).catch(() => null);
      }
      console.error("[POST /api/transactions] insert error:", insertRes.error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            insertRes.error,
            "Chưa lưu được giao dịch, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const inserted = insertRes.data;

    let budgetAlert = null;
    if (
      input.type === "expense" &&
      budgetRowRes.data &&
      Number(budgetRowRes.data.monthly_limit) > 0
    ) {
      try {
        const limit = Number(budgetRowRes.data.monthly_limit);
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
        if (percent >= 80) {
          const meta = getTxCategoryMeta(input.category, "expense");
          budgetAlert = {
            category: input.category,
            label: meta.label,
            emoji: meta.emoji,
            spent,
            limit,
            percent,
            over: spent >= limit,
            over_amount: Math.max(0, spent - limit),
          };
        }
      } catch {
        budgetAlert = null;
      }
    }

    // Đẩy tác vụ phụ (cộng điểm Ting, XP Bé Ví & kiểm tra thưởng mời bạn 3 ngày) chạy ngầm
    after(async () => {
      try {
        const bgAdmin = createAdminClient();
        await Promise.allSettled([
          grantCoinsToUser(bgAdmin, user.id, "tx", user.email),
          grantMascotXp(bgAdmin, user.id, MASCOT_XP_REWARDS.tx),
          checkAndAwardReferralActiveBonus(bgAdmin, user.id),
        ]);
      } catch (bgErr) {
        console.warn("[POST /api/transactions] background reward:", bgErr);
      }
    });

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
        budget_alert: budgetAlert,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/transactions] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa lưu được giao dịch, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
