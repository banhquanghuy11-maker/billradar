import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";
import {
  BALANCE_ADJUSTMENT_CATEGORY,
  computeReconcilePlan,
  normalizeWalletColor,
  normalizeWalletType,
  type TransactionDTO,
  type WalletDTO,
} from "@/src/lib/wallets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reconcileSchema = z
  .object({
    actualBalance: z.coerce
      .number()
      .refine((v) => Number.isFinite(v), "Số dư thực tế chưa hợp lệ.")
      .min(-1_000_000_000_000, "Số dư quá nhỏ.")
      .max(1_000_000_000_000, "Số dư quá lớn.")
      .optional(),
    actual_balance: z.coerce
      .number()
      .refine((v) => Number.isFinite(v), "Số dư thực tế chưa hợp lệ.")
      .min(-1_000_000_000_000)
      .max(1_000_000_000_000)
      .optional(),
  })
  .refine(
    (d) => d.actualBalance !== undefined || d.actual_balance !== undefined,
    "Vui lòng nhập số dư thực tế."
  );

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: walletId } = await context.params;
    if (!uuidSchema.safeParse(walletId).success) {
      return NextResponse.json(
        { error: "Mã ví không hợp lệ." },
        { status: 400 }
      );
    }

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
    const parsed = reconcileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Số dư thực tế chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    const actualRaw = parsed.data.actualBalance ?? parsed.data.actual_balance ?? 0;
    const admin = createAdminClient();

    const { data: walletRow, error: fetchErr } = await admin
      .from("wallets")
      .select("*")
      .eq("id", walletId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr || !walletRow) {
      return NextResponse.json(
        { error: "Không tìm thấy ví bạn muốn cập nhật số dư." },
        { status: 404 }
      );
    }

    const plan = computeReconcilePlan(Number(walletRow.balance ?? 0), actualRaw);
    const nowIso = new Date().toISOString();

    const { data: updatedRow, error: updateErr } = await admin
      .from("wallets")
      .update({
        balance: plan.actualBalance,
        updated_at: nowIso,
      })
      .eq("id", walletId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      console.error("[POST /api/wallets/[id]/reconcile] update error:", updateErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            updateErr,
            "Chưa cập nhật được số dư ví, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const updatedWallet: WalletDTO = {
      ...updatedRow,
      type: normalizeWalletType(updatedRow.type),
      color: normalizeWalletColor(updatedRow.color),
      balance: Number(updatedRow.balance ?? 0),
    };

    let adjustmentTx: TransactionDTO | null = null;
    if (plan.needsAdjustment) {
      const { data: insertedTx } = await admin
        .from("transactions")
        .insert({
          user_id: user.id,
          wallet_id: walletId,
          type: plan.type,
          amount: plan.absDelta,
          category: BALANCE_ADJUSTMENT_CATEGORY,
          note: "Điều chỉnh số dư",
          occurred_at: nowIso,
          created_at: nowIso,
        })
        .select("*")
        .single();

      if (insertedTx) {
        adjustmentTx = {
          id: insertedTx.id,
          user_id: insertedTx.user_id,
          wallet_id: insertedTx.wallet_id,
          wallet_name: updatedWallet.name,
          wallet_color: updatedWallet.color,
          type: plan.type,
          amount: plan.absDelta,
          category: BALANCE_ADJUSTMENT_CATEGORY,
          note: insertedTx.note ?? "Điều chỉnh số dư",
          occurred_at: insertedTx.occurred_at,
          created_at: insertedTx.created_at,
        };
      }
    }

    return NextResponse.json({
      ok: true,
      wallet: updatedWallet,
      delta: plan.delta,
      transaction: adjustmentTx,
    });
  } catch (err) {
    console.error("[POST /api/wallets/[id]/reconcile] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa cập nhật được số dư cho ví, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
