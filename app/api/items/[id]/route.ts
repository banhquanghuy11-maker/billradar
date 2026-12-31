import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  calculateAmountToCollect,
  calculateDaysLeft,
  calculateMyShare,
  getRadarStatus,
  parseISODate,
} from "@/src/lib/billing-date";
import {
  formatZodError,
  updateRecurringItemSchema,
  uuidSchema,
} from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "ID khoản chi không hợp lệ." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("recurring_items")
      .select("*")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Không thể tải khoản chi.", details: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi." },
        { status: 404 }
      );
    }

    const amount = Number(data.amount);
    const daysLeft = calculateDaysLeft(data.next_due_date);

    return NextResponse.json({
      item: {
        ...data,
        amount,
        days_left: daysLeft,
        radar_status: getRadarStatus(daysLeft),
        my_share: calculateMyShare(amount, data.split_count),
        amount_to_collect: calculateAmountToCollect(amount, data.split_count),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải khoản chi.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "ID khoản chi không hợp lệ." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Nội dung JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = updateRecurringItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(formatZodError(parsed.error), { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("recurring_items")
      .select("*")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể kiểm tra khoản chi.", details: fetchError.message },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi cần cập nhật." },
        { status: 404 }
      );
    }

    const input = parsed.data;
    const nextBillingCycle = input.billing_cycle ?? existing.billing_cycle;
    const nextCustomInterval =
      input.custom_interval_days !== undefined
        ? input.custom_interval_days
        : existing.custom_interval_days;

    if (
      nextBillingCycle === "custom_days" &&
      (nextCustomInterval === null ||
        nextCustomInterval === undefined ||
        nextCustomInterval < 1)
    ) {
      return NextResponse.json(
        {
          error: "Vui lòng nhập số ngày cho chu kỳ tùy chỉnh (>= 1).",
          fieldErrors: {
            custom_interval_days: [
              "Vui lòng nhập số ngày cho chu kỳ tùy chỉnh (>= 1)",
            ],
          },
        },
        { status: 400 }
      );
    }

    const updatePayload: Database["public"]["Tables"]["recurring_items"]["Update"] =
      {};

    if (input.name !== undefined) updatePayload.name = input.name;
    if (input.category !== undefined) updatePayload.category = input.category;
    if (input.item_type !== undefined) updatePayload.item_type = input.item_type;
    if (input.amount !== undefined) updatePayload.amount = input.amount;
    if (input.currency !== undefined) updatePayload.currency = input.currency;
    if (input.is_variable_amount !== undefined) {
      updatePayload.is_variable_amount = input.is_variable_amount;
    }
    if (input.split_count !== undefined) {
      updatePayload.split_count = input.split_count;
    }
    if (input.billing_cycle !== undefined) {
      updatePayload.billing_cycle = input.billing_cycle;
    }
    if (nextBillingCycle !== "custom_days") {
      updatePayload.custom_interval_days = null;
    } else if (input.custom_interval_days !== undefined) {
      updatePayload.custom_interval_days = input.custom_interval_days;
    }
    if (input.next_due_date !== undefined) {
      updatePayload.next_due_date = input.next_due_date;
      if (input.anchor_day === undefined) {
        updatePayload.anchor_day = parseISODate(input.next_due_date).day;
      }
    }
    if (input.anchor_day !== undefined) {
      updatePayload.anchor_day = input.anchor_day;
    }
    if (input.remind_before_days !== undefined) {
      updatePayload.remind_before_days = input.remind_before_days;
    }
    if (input.payment_source !== undefined) {
      updatePayload.payment_source = input.payment_source;
    }
    if (input.auto_renew !== undefined) {
      updatePayload.auto_renew = input.auto_renew;
    }
    if (input.cancel_url !== undefined) {
      updatePayload.cancel_url = input.cancel_url;
    }
    if (input.status !== undefined) {
      updatePayload.status = input.status;
    }
    if (input.notes !== undefined) {
      updatePayload.notes = input.notes;
    }

    const { data, error } = await supabase
      .from("recurring_items")
      .update(updatePayload)
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      console.error("[PATCH /api/items/[id]] Supabase update error:", {
        id: parsedId.data,
        userId: user.id,
        code: error?.code,
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
      });
      return NextResponse.json(
        {
          error: error?.message
            ? `Không thể cập nhật khoản chi: ${error.code ? `[${error.code}] ` : ""}${error.message}`
            : "Không thể cập nhật khoản chi.",
          code: error?.code ?? null,
          details: error?.details ?? error?.message ?? null,
          hint: error?.hint ?? null,
        },
        { status: 500 }
      );
    }

    const amount = Number(data.amount);
    const daysLeft = calculateDaysLeft(data.next_due_date);

    return NextResponse.json({
      item: {
        ...data,
        amount,
        days_left: daysLeft,
        radar_status: getRadarStatus(daysLeft),
        my_share: calculateMyShare(amount, data.split_count),
        amount_to_collect: calculateAmountToCollect(amount, data.split_count),
      },
    });
  } catch (err) {
    console.error("[PATCH /api/items/[id]] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi cập nhật khoản chi.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "ID khoản chi không hợp lệ." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("recurring_items")
      .delete()
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Không thể xóa khoản chi.", details: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi để xóa." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id: data.id });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi xóa khoản chi.",
      },
      { status: 500 }
    );
  }
}
