import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  adjustWalletBalance,
  txBalanceDelta,
} from "@/lib/wallets/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";
import type { TransactionType } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateTxSchema = z.object({
  type: z.enum(["expense", "income"]).optional(),
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền phải lớn hơn 0.")
    .max(1_000_000_000_000)
    .optional(),
  category: z.string().trim().min(1).max(40).optional(),
  note: z.string().trim().max(200).optional(),
  wallet_id: z.string().uuid().nullable().optional(),
  occurred_at: z.string().datetime({ offset: true }).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Mã giao dịch không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Dữ liệu cập nhật chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: existing, error: readErr } = await admin
      .from("transactions")
      .select("*")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (readErr || !existing) {
      return NextResponse.json(
        { error: "Không tìm thấy giao dịch." },
        { status: 404 }
      );
    }

    const input = parsed.data;
    const oldType: TransactionType =
      existing.type === "income" ? "income" : "expense";
    const oldAmount = Number(existing.amount ?? 0);
    const oldWalletId = existing.wallet_id;

    const newType: TransactionType = input.type ?? oldType;
    const newAmount =
      input.amount !== undefined ? Math.round(input.amount) : oldAmount;
    const newWalletId =
      input.wallet_id !== undefined ? input.wallet_id : oldWalletId;

    if (newWalletId) {
      const { data: wCheck } = await admin
        .from("wallets")
        .select("id")
        .eq("id", newWalletId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!wCheck) {
        return NextResponse.json(
          { error: "Ví đã chọn không tồn tại." },
          { status: 404 }
        );
      }
    }

    const { data: updated, error: updateErr } = await admin
      .from("transactions")
      .update({
        type: newType,
        amount: newAmount,
        category: input.category ?? existing.category,
        note: input.note !== undefined ? input.note : existing.note,
        wallet_id: newWalletId,
        occurred_at: input.occurred_at ?? existing.occurred_at,
      })
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateErr || !updated) {
      console.error("[PATCH /api/transactions/[id]] update error:", updateErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            updateErr,
            "Chưa sửa được giao dịch, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    // Đồng bộ lại số dư ví cũ & ví mới chính xác
    const oldDelta = txBalanceDelta(oldType, oldAmount);
    const newDelta = txBalanceDelta(newType, newAmount);

    if (oldWalletId === newWalletId) {
      if (newWalletId && newDelta !== oldDelta) {
        await adjustWalletBalance(admin, user.id, newWalletId, newDelta - oldDelta);
      }
    } else {
      if (oldWalletId) {
        await adjustWalletBalance(admin, user.id, oldWalletId, -oldDelta);
      }
      if (newWalletId) {
        await adjustWalletBalance(admin, user.id, newWalletId, newDelta);
      }
    }

    return NextResponse.json({
      transaction: {
        ...updated,
        type: newType,
        amount: newAmount,
      },
    });
  } catch (err) {
    console.error("[PATCH /api/transactions/[id]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa sửa được giao dịch, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Mã giao dịch không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: existing, error: readErr } = await admin
      .from("transactions")
      .select("*")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (readErr || !existing) {
      return NextResponse.json(
        { error: "Không tìm thấy giao dịch cần xóa." },
        { status: 404 }
      );
    }

    const { error: deleteErr } = await admin
      .from("transactions")
      .delete()
      .eq("id", parsedId.data)
      .eq("user_id", user.id);

    if (deleteErr) {
      console.error("[DELETE /api/transactions/[id]] delete error:", deleteErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            deleteErr,
            "Chưa xóa được giao dịch, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    // Hoàn lại số dư ví khi xóa giao dịch
    if (existing.wallet_id) {
      const oldType: TransactionType =
        existing.type === "income" ? "income" : "expense";
      const reverseDelta = -txBalanceDelta(oldType, Number(existing.amount ?? 0));
      await adjustWalletBalance(admin, user.id, existing.wallet_id, reverseDelta);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/transactions/[id]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xóa được giao dịch, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
