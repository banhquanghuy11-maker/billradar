import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { computeNextDueDate, getInstallmentOverview } from "@/src/lib/installments";
import { isoDateSchema, uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  category: z.enum(["vehicle", "phone", "electronics", "credit_card", "other"]).optional(),
  creditor_name: z.string().trim().max(120).nullable().optional(),
  amount: z.coerce.number().int().positive().max(1_000_000_000_000).optional(),
  total_periods: z.coerce.number().int().min(1).max(600).optional(),
  paid_periods: z.coerce.number().int().min(0).optional(),
  due_day: z.coerce.number().int().min(1).max(31).optional(),
  next_due_date: isoDateSchema.nullable().optional(),
  include_in_daily_limit: z.boolean().optional(),
});

export async function PATCH(request: Request, context: RouteContext) {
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
    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin cập nhật chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }
    if (Object.keys(parsed.data).length === 0) {
      return NextResponse.json({ error: "Chưa có nội dung cần cập nhật." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: current, error: readError } = await admin
      .from("installments")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (readError) {
      console.error("[PATCH /api/installments/[id]] read error:", readError);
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
    if (!current) {
      return NextResponse.json({ error: "Không tìm thấy khoản góp." }, { status: 404 });
    }

    const totalPeriods = parsed.data.total_periods ?? current.total_periods;
    const paidPeriods = parsed.data.paid_periods ?? current.paid_periods;
    if (paidPeriods > totalPeriods) {
      return NextResponse.json(
        { error: "Tổng số kỳ không thể nhỏ hơn số kỳ đã đóng." },
        { status: 400 }
      );
    }

    const update: {
      name?: string;
      category?: string;
      creditor_name?: string | null;
      amount?: number;
      total_periods?: number;
      paid_periods?: number;
      due_day?: number;
      next_due_date?: string | null;
      include_in_daily_limit?: boolean;
      status?: string;
    } = { ...parsed.data };
    if (parsed.data.amount !== undefined) update.amount = Math.round(parsed.data.amount);
    if (paidPeriods >= totalPeriods) {
      update.status = "completed";
      update.next_due_date = null;
    } else if (current.status === "completed" || parsed.data.due_day !== undefined) {
      const dueDay = parsed.data.due_day ?? current.due_day;
      const today = getTodayInHoChiMinh();
      update.status = "active";
      update.next_due_date =
        parsed.data.next_due_date ??
        computeNextDueDate(
          dueDay,
          today,
          dueDay < Number(today.slice(8, 10)) ? 1 : 0
        );
    }

    const { data, error } = await admin
      .from("installments")
      .update(update)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();
    if (error || !data) {
      console.error("[PATCH /api/installments/[id]] update error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa cập nhật được khoản góp, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }
    return NextResponse.json({
      installment: { ...data, overview: getInstallmentOverview(data) },
    });
  } catch (error) {
    console.error("[PATCH /api/installments/[id]]", error);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          error,
          "Chưa cập nhật được khoản góp, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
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
    const { data, error } = await createAdminClient()
      .from("installments")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) {
      console.error("[DELETE /api/installments/[id]] delete error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa xóa được khoản góp, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }
    if (!data) {
      return NextResponse.json({ error: "Không tìm thấy khoản góp." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/installments/[id]]", error);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          error,
          "Chưa xóa được khoản góp, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
