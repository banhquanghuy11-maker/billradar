import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  canUserAccessItem,
  enrichRecurringItems,
  isUserInGroup,
} from "@/lib/groups/server";
import {
  buildProRequiredResponse,
  getServerUserProStatus,
} from "@/lib/pro/server";
import { parseISODate } from "@/src/lib/billing-date";
import {
  formatZodError,
  updateRecurringItemSchema,
  uuidSchema,
} from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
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

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("recurring_items")
      .select("*")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Không thể tải khoản chi.", details: error.message },
        { status: 500 }
      );
    }

    if (!data || !(await canUserAccessItem(admin, data, user.id))) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi." },
        { status: 404 }
      );
    }

    const [enriched] = await enrichRecurringItems(admin, [data], user.id);
    return NextResponse.json({ item: enriched });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải khoản chi.",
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

    const admin = createAdminClient();
    const { data: existing, error: fetchError } = await admin
      .from("recurring_items")
      .select("*")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể kiểm tra khoản chi.", details: fetchError.message },
        { status: 500 }
      );
    }

    if (!existing || !(await canUserAccessItem(admin, existing, user.id))) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi cần cập nhật." },
        { status: 404 }
      );
    }

    const input = parsed.data;

    if (input.group_id !== undefined && input.group_id !== null) {
      const memberOk = await isUserInGroup(admin, input.group_id, user.id);
      if (!memberOk) {
        return NextResponse.json(
          { error: "Bạn không phải thành viên của nhóm đã chọn." },
          { status: 403 }
        );
      }
    }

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
    if (input.group_id !== undefined) {
      updatePayload.group_id = input.group_id;
    }
    if (input.default_wallet_id !== undefined) {
      updatePayload.default_wallet_id = input.default_wallet_id;
    }
    if (input.sinking_saved_amount !== undefined) {
      if (input.sinking_saved_amount > 0) {
        const proStatus = await getServerUserProStatus(
          admin,
          user.id,
          user.email
        );
        if (!proStatus.isPro) {
          return buildProRequiredResponse(
            "Mục Tiết kiệm dài kỳ là đặc quyền của TingVí Pro (chỉ từ 5.000đ).",
            "sinking_quick_add"
          );
        }
      }
      updatePayload.sinking_saved_amount = Math.max(
        0,
        Math.round(input.sinking_saved_amount)
      );
    }

    const { data, error } = await admin
      .from("recurring_items")
      .update(updatePayload)
      .eq("id", parsedId.data)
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

    const [enriched] = await enrichRecurringItems(admin, [data], user.id);
    return NextResponse.json({ item: enriched });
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

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("recurring_items")
      .select("id, user_id, group_id")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (!existing || !(await canUserAccessItem(admin, existing, user.id))) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi để xóa." },
        { status: 404 }
      );
    }

    const { error } = await admin
      .from("recurring_items")
      .delete()
      .eq("id", parsedId.data);

    if (error) {
      return NextResponse.json(
        { error: "Không thể xóa khoản chi.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ deleted: true, id: parsedId.data });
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
