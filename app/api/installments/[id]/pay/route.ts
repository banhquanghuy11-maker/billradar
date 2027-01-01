import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  computeNextDueDate,
  planInstallmentPayment,
  type InstallmentPaymentMode,
} from "@/src/lib/installments";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const paySchema = z.object({
  mode: z.enum(["single", "multi", "settle_all"]),
  periodsCount: z.coerce.number().int().min(1).optional().default(1),
  actualAmount: z.coerce.number().int().positive().nullable().optional(),
  walletId: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(240).optional().default(""),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Mã khoản góp không hợp lệ." }, { status: 400 });
    }
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const parsed = paySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin thanh toán chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: installment, error: readError } = await admin
      .from("installments")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (readError) {
      console.error("[POST /api/installments/[id]/pay] read error:", readError);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            readError,
            "Chưa tải được thông tin khoản góp, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }
    if (!installment) {
      return NextResponse.json({ error: "Không tìm thấy khoản góp." }, { status: 404 });
    }

    const plan = planInstallmentPayment(
      installment,
      parsed.data.mode as InstallmentPaymentMode,
      parsed.data.periodsCount,
      parsed.data.actualAmount ?? undefined
    );
    const nextDueDate =
      plan.status === "completed" || !installment.next_due_date
        ? null
        : computeNextDueDate(
            installment.due_day,
            installment.next_due_date,
            plan.periodsCount
          );
    const { data: paymentId, error } = await admin.rpc(
      "record_installment_payment",
      {
        p_user_id: user.id,
        p_installment_id: id,
        p_mode: parsed.data.mode,
        p_periods_count: plan.periodsCount,
        p_actual_amount: plan.actualAmount,
        p_wallet_id: parsed.data.walletId ?? null,
        p_note: parsed.data.note,
        p_paid_at: parsed.data.paidAt ?? getTodayInHoChiMinh(),
        p_next_due_date: nextDueDate,
      }
    );
    if (error || !paymentId) {
      console.error("[POST /api/installments/[id]/pay] rpc error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa ghi nhận được kỳ góp, bạn thử lại nhé."
          ),
        },
        { status: 400 }
      );
    }

    const [{ data: updated }, { data: payment }] = await Promise.all([
      admin
        .from("installments")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single(),
      admin
        .from("installment_payments")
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
    if (!updated || !payment || (walletResult && walletResult.error)) {
      return NextResponse.json(
        { error: "Đã thanh toán nhưng không thể tải lại thông tin mới nhất." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      installment: updated,
      payment,
      wallet: walletResult?.data ?? null,
    });
  } catch (error) {
    console.error("[POST /api/installments/[id]/pay]", error);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          error,
          "Chưa thanh toán được kỳ góp, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
