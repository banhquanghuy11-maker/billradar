import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { grantCoinsToUser } from "@/lib/coins/server";
import { canUserAccessItem, enrichRecurringItems } from "@/lib/groups/server";
import { calculateMyShare, calculateNextDueDate } from "@/src/lib/billing-date";
import {
  formatZodError,
  payRecurringItemSchema,
  uuidSchema,
} from "@/src/lib/validators";

export const runtime = "nodejs";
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

    const admin = createAdminClient();
    const { data: item, error: fetchError } = await admin
      .from("recurring_items")
      .select("*")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể tải khoản chi.", details: fetchError.message },
        { status: 500 }
      );
    }

    if (!item || !(await canUserAccessItem(admin, item, user.id))) {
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

    const { data: paymentLog, error: logError } = await admin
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
        {
          error: "Không thể ghi nhận lịch sử thanh toán.",
          details: logError?.message,
        },
        { status: 500 }
      );
    }

    // Đẩy ngày đến hạn sang chu kỳ mới & tự reset Quỹ gom dài kỳ (sinking_saved_amount) về 0 cho chu kỳ mới
    const { data: updatedItem, error: updateError } = await admin
      .from("recurring_items")
      .update({
        next_due_date: nextDueDate,
        sinking_saved_amount: 0,
      })
      .eq("id", item.id)
      .select("*")
      .single();

    if (updateError || !updatedItem) {
      await admin.from("payment_logs").delete().eq("id", paymentLog.id);

      return NextResponse.json(
        {
          error: "Không thể tịnh tiến ngày đến hạn sang kỳ mới.",
          details: updateError?.message,
        },
        { status: 500 }
      );
    }

    const [[enriched], coinReward] = await Promise.all([
      enrichRecurringItems(admin, [updatedItem], user.id),
      grantCoinsToUser(admin, user.id, "pay_bill").catch(() => null),
    ]);

    return NextResponse.json({
      item: enriched,
      payment_log: {
        ...paymentLog,
        paid_amount: Number(paymentLog.paid_amount),
        my_share_amount: Number(paymentLog.my_share_amount),
      },
      previous_due_date: dueDateSnapshot,
      next_due_date: nextDueDate,
      coin_reward: coinReward,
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
