import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { applyDebtPayment } from "@/src/lib/debts";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const paymentSchema = z.object({
  amount: z.coerce.number().int().positive().max(1_000_000_000_000),
  walletId: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(240).optional().default(""),
});

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Mã khoản nợ không hợp lệ." }, { status: 400 });
    }
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const parsed = paymentSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Thông tin thanh toán chưa hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: currentDebt, error: debtReadError } = await admin
      .from("personal_debts")
      .select("amount, paid_amount, is_settled")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (debtReadError) {
      return NextResponse.json({ error: debtReadError.message }, { status: 500 });
    }
    if (!currentDebt) {
      return NextResponse.json({ error: "Không tìm thấy khoản nợ." }, { status: 404 });
    }
    if (currentDebt.is_settled) {
      return NextResponse.json({ error: "Khoản nợ đã được tất toán." }, { status: 400 });
    }
    try {
      applyDebtPayment(
        Number(currentDebt.amount),
        Number(currentDebt.paid_amount ?? 0),
        parsed.data.amount
      );
    } catch (validationError) {
      return NextResponse.json(
        {
          error:
            validationError instanceof Error
              ? validationError.message
              : "Số tiền thanh toán chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    const { data: paymentId, error } = await admin.rpc("record_debt_payment", {
      p_user_id: user.id,
      p_debt_id: id,
      p_amount: Math.round(parsed.data.amount),
      p_wallet_id: parsed.data.walletId ?? null,
      p_note: parsed.data.note,
    });
    if (error || !paymentId) {
      return NextResponse.json(
        { error: error?.message ?? "Không thể ghi nhận thanh toán khoản nợ." },
        { status: 400 }
      );
    }

    const [{ data: debt }, { data: payment }] = await Promise.all([
      admin
        .from("personal_debts")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single(),
      admin
        .from("debt_payments")
        .select("*")
        .eq("id", paymentId)
        .eq("user_id", user.id)
        .single(),
    ]);
    const walletResult = parsed.data.walletId
      ? await admin
          .from("wallets")
          .select("*")
          .eq("id", parsed.data.walletId)
          .eq("user_id", user.id)
          .maybeSingle()
      : null;
    if (!debt || !payment || (walletResult && walletResult.error)) {
      return NextResponse.json(
        { error: "Đã ghi nhận thanh toán nhưng không thể tải lại dữ liệu." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      debt: {
        ...debt,
        direction: debt.direction === "borrowed" ? "borrowed" : "lent",
        amount: Number(debt.amount),
        paid_amount: Number(debt.paid_amount),
        remaining_amount: Math.max(
          0,
          Number(debt.amount) - Number(debt.paid_amount)
        ),
        payments: [],
      },
      payment: { ...payment, amount: Number(payment.amount) },
      wallet: walletResult?.data ?? null,
    });
  } catch (error) {
    console.error("[POST /api/debts/[id]/payments]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Lỗi máy chủ khi ghi nhận thanh toán." },
      { status: 500 }
    );
  }
}
