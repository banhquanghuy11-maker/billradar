import { after, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { grantCoinsToUser } from "@/lib/coins/server";
import { grantMascotXp } from "@/lib/mascot/xp-server";
import { checkAndAwardReferralActiveBonus } from "@/lib/referral/server";
import { adjustWalletBalance, ensureDefaultWallets } from "@/lib/wallets/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { MASCOT_XP_REWARDS } from "@/src/lib/mascot-evolution";
import type { TransactionDTO } from "@/src/lib/wallets";
import { uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const batchItemSchema = z.object({
  title: z.string().trim().min(1).max(120),
  amount: z.coerce.number().int().min(1).max(100_000_000_000),
  type: z.enum(["expense", "income"]),
  category: z.string().trim().min(1).max(40),
});

const batchSchema = z.object({
  wallet_id: uuidSchema.optional().nullable(),
  occurred_at: z.string().datetime().optional(),
  items: z.array(batchItemSchema).min(1).max(20),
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
    const parsed = batchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Danh sách giao dịch không hợp lệ (tối đa 20 khoản/lần)." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const wallets = await ensureDefaultWallets(admin, user.id);
    const requestedWallet = parsed.data.wallet_id
      ? wallets.find((w) => w.id === parsed.data.wallet_id)
      : null;
    const targetWallet =
      requestedWallet ?? wallets.find((w) => w.is_default) ?? wallets[0] ?? null;

    const occurredAt = parsed.data.occurred_at ?? new Date().toISOString();

    const rows: Database["public"]["Tables"]["transactions"]["Insert"][] =
      parsed.data.items.map((it) => ({
        user_id: user.id,
        wallet_id: targetWallet?.id ?? null,
        type: it.type,
        amount: Math.round(it.amount),
        category: it.category,
        note: it.title.slice(0, 120),
        occurred_at: occurredAt,
      }));

    const { data: inserted, error: insertErr } = await admin
      .from("transactions")
      .insert(rows)
      .select("*");

    if (insertErr || !inserted) {
      console.error("[POST /api/transactions/batch] insert error:", insertErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            insertErr,
            "Chưa lưu được các khoản vừa nhập, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    // Cộng/trừ ròng đúng 1 lần vào số dư ví
    const netDelta = parsed.data.items.reduce(
      (sum, it) => sum + (it.type === "income" ? it.amount : -it.amount),
      0
    );

    const updatedWallet =
      targetWallet && netDelta !== 0
        ? await adjustWalletBalance(admin, user.id, targetWallet.id, netDelta)
        : targetWallet;

    // Chỉ cộng Điểm Ting & XP đúng 1 lần duy nhất cho cả batch để chống spam điểm
    after(async () => {
      try {
        const bgAdmin = createAdminClient();
        await Promise.allSettled([
          grantCoinsToUser(bgAdmin, user.id, "tx", user.email),
          grantMascotXp(bgAdmin, user.id, MASCOT_XP_REWARDS.tx),
          checkAndAwardReferralActiveBonus(bgAdmin, user.id),
        ]);
      } catch (bgErr) {
        console.warn("[POST /api/transactions/batch] background reward:", bgErr);
      }
    });

    const dtos: TransactionDTO[] = inserted.map((row) => ({
      id: row.id,
      user_id: row.user_id,
      wallet_id: row.wallet_id,
      wallet_name: updatedWallet?.name ?? targetWallet?.name ?? null,
      wallet_color: updatedWallet?.color ?? targetWallet?.color ?? null,
      type: row.type === "income" ? "income" : "expense",
      amount: Number(row.amount),
      category: row.category,
      note: row.note ?? "",
      occurred_at: row.occurred_at,
      created_at: row.created_at,
    }));

    return NextResponse.json(
      {
        ok: true,
        transactions: dtos,
        wallet: updatedWallet,
        count: dtos.length,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/transactions/batch] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa lưu được danh sách giao dịch, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
