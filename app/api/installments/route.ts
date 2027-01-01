import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  computeNextDueDate,
  getInstallmentOverview,
  sumInstallmentsDueInMonth,
} from "@/src/lib/installments";
import { isoDateSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const installmentCategorySchema = z.enum([
  "vehicle",
  "phone",
  "electronics",
  "credit_card",
  "other",
]);

const installmentInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: installmentCategorySchema.default("other"),
  creditor_name: z.string().trim().max(120).nullable().optional(),
  amount: z.coerce.number().int().positive().max(1_000_000_000_000),
  total_periods: z.coerce.number().int().min(1).max(600),
  paid_periods: z.coerce.number().int().min(0).optional().default(0),
  due_day: z.coerce.number().int().min(1).max(31),
  next_due_date: isoDateSchema.nullable().optional(),
  include_in_daily_limit: z.boolean().optional().default(true),
});

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  return { user, error };
}

export async function GET() {
  try {
    const { user, error: authError } = await getAuthenticatedUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: rows, error } = await admin
      .from("installments")
      .select("*")
      .eq("user_id", user.id)
      .order("status", { ascending: true })
      .order("next_due_date", { ascending: true });

    if (error) {
      console.error("[GET /api/installments] installments query:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa tải được danh sách trả góp, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const ids = (rows ?? []).map((row) => row.id);
    const paymentsRes = ids.length
      ? await admin
          .from("installment_payments")
          .select("*")
          .eq("user_id", user.id)
          .in("installment_id", ids)
          .order("paid_at", { ascending: false })
      : { data: [], error: null };
    if (paymentsRes.error) {
      console.error("[GET /api/installments] payments query:", paymentsRes.error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            paymentsRes.error,
            "Chưa tải được lịch sử đóng góp, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const paymentsByInstallment = new Map<string, typeof paymentsRes.data>();
    for (const payment of paymentsRes.data ?? []) {
      const current = paymentsByInstallment.get(payment.installment_id) ?? [];
      if (current.length < 10) {
        current.push(payment);
        paymentsByInstallment.set(payment.installment_id, current);
      }
    }

    const installments = (rows ?? []).map((row) => {
      const item = {
        ...row,
        amount: Number(row.amount),
        total_periods: Number(row.total_periods),
        paid_periods: Number(row.paid_periods),
        payments: paymentsByInstallment.get(row.id) ?? [],
      };
      return {
        ...item,
        overview: getInstallmentOverview(item),
      };
    });

    const today = getTodayInHoChiMinh();
    const yearMonth = today.slice(0, 7);
    const active = installments.filter((item) => item.status === "active");
    const dueThisMonthTotal = active.reduce((sum, item) => {
      if (!item.next_due_date?.startsWith(`${yearMonth}-`)) return sum;
      return sum + item.amount;
    }, 0);

    return NextResponse.json({
      installments,
      summary: {
        remainingTotal: active.reduce(
          (sum, item) =>
            sum + Math.max(0, item.total_periods - item.paid_periods) * item.amount,
          0
        ),
        dueThisMonthTotal,
        activeCount: active.length,
        dailyLimitDueThisMonth: sumInstallmentsDueInMonth(
          active,
          yearMonth
        ),
      },
    });
  } catch (error) {
    console.error("[GET /api/installments]", error);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          error,
          "Chưa tải được danh sách trả góp, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { user, error: authError } = await getAuthenticatedUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const parsed = installmentInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin trả góp chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.paid_periods > input.total_periods) {
      return NextResponse.json(
        { error: "Số kỳ đã đóng không thể lớn hơn tổng số kỳ." },
        { status: 400 }
      );
    }

    const today = getTodayInHoChiMinh();
    const todayDay = Number(today.slice(8, 10));
    const nextDueDate =
      input.paid_periods >= input.total_periods
        ? null
        : input.next_due_date ??
          computeNextDueDate(
            input.due_day,
            today,
            input.due_day < todayDay ? 1 : 0
          );
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("installments")
      .insert({
        user_id: user.id,
        name: input.name,
        category: input.category,
        creditor_name: input.creditor_name || null,
        amount: Math.round(input.amount),
        total_periods: input.total_periods,
        paid_periods: input.paid_periods,
        due_day: input.due_day,
        next_due_date: nextDueDate,
        include_in_daily_limit: input.include_in_daily_limit,
        status: input.paid_periods >= input.total_periods ? "completed" : "active",
      })
      .select("*")
      .single();

    if (error || !data) {
      console.error("[POST /api/installments] insert error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa tạo được khoản trả góp, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        installment: {
          ...data,
          payments: [],
          overview: getInstallmentOverview(data),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/installments]", error);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          error,
          "Chưa tạo được khoản trả góp, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}

