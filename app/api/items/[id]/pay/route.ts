import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  calculateAmountToCollect,
  calculateDaysLeft,
  calculateMyShare,
  calculateNextDueDate,
  getRadarStatus,
} from "@/src/lib/billing-date";
import {
  formatZodError,
  payRecurringItemSchema,
  uuidSchema,
} from "@/src/lib/validators";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "ID khoản chi không hợp lệ." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    let rawBody: unknown = {};
    const contentLength = request.headers.get("content-length");
    if (contentLength !== "0") {
      try {
        const text = await request.text();
        if (text.trim().length > 0) {
          rawBody = JSON.parse(text);
        }
      } catch {
        return NextResponse.json(
          { error: "Nội dung JSON không hợp lệ." },
          { status: 400 }
        );
      }
    }

    const parsed = payRecurringItemSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(formatZodError(parsed.error), { status: 400 });
    }

    const { data: item, error: fetchError } = await supabase
      .from("recurring_items")
      .select("*")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể tải khoản chi.", details: fetchError.message },
        { status: 500 }
      );
    }

    if (!item) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi." },
        { status: 404 }
      );
    }

    const paidAmount = parsed.data.paid_amount ?? Number(item.amount);
    const myShareAmount = calculateMyShare(paidAmount, item.split_count);
    const dueDateSnapshot = item.next_due_date;
    const nextDueDate = calculateNextDueDate(
      item.next_due_date,
      item.billing_cycle,
      item.anchor_day,
      item.custom_interval_days
    );

    const { data: paymentLog, error: logError } = await supabase
      .from("payment_logs")
      .insert({
        item_id: item.id,
        user_id: user.id,
        paid_amount: paidAmount,
        my_share_amount: myShareAmount,
        currency: item.currency,
        due_date_snapshot: dueDateSnapshot,
        paid_at: parsed.data.paid_at ?? new Date().toISOString(),
        note: parsed.data.note ?? null,
      })
      .select("*")
      .single();

    if (logError || !paymentLog) {
      return NextResponse.json(
        { error: "Không thể ghi nhận lịch sử thanh toán.", details: logError?.message },
        { status: 500 }
      );
    }

    const { data: updatedItem, error: updateError } = await supabase
      .from("recurring_items")
      .update({
        next_due_date: nextDueDate,
      })
      .eq("id", item.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateError || !updatedItem) {
      // Hoàn tác payment_log vừa chèn nếu không cập nhật được next_due_date
      await supabase
        .from("payment_logs")
        .delete()
        .eq("id", paymentLog.id)
        .eq("user_id", user.id);

      return NextResponse.json(
        {
          error: "Không thể tịnh tiến ngày đến hạn sang kỳ mới.",
          details: updateError?.message,
        },
        { status: 500 }
      );
    }

    const amount = Number(updatedItem.amount);
    const daysLeft = calculateDaysLeft(updatedItem.next_due_date);

    return NextResponse.json({
      item: {
        ...updatedItem,
        amount,
        days_left: daysLeft,
        radar_status: getRadarStatus(daysLeft),
        my_share: calculateMyShare(amount, updatedItem.split_count),
        amount_to_collect: calculateAmountToCollect(
          amount,
          updatedItem.split_count
        ),
      },
      payment_log: {
        ...paymentLog,
        paid_amount: Number(paymentLog.paid_amount),
        my_share_amount: Number(paymentLog.my_share_amount),
      },
      previous_due_date: dueDateSnapshot,
      next_due_date: nextDueDate,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi xác nhận thanh toán.",
      },
      { status: 500 }
    );
  }
}
