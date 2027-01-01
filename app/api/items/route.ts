import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  enrichRecurringItems,
  fetchAccessibleRecurringItems,
  isUserInGroup,
} from "@/lib/groups/server";
import {
  calculateAmountToCollect,
  calculateTotalMonthlyBurn,
  parseISODate,
} from "@/src/lib/billing-date";
import {
  createRecurringItemSchema,
  formatZodError,
  itemStatusSchema,
  itemTypeSchema,
} from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function formatSupabaseErrorMessage(
  fallback: string,
  error: {
    message?: string;
    code?: string;
    details?: string | null;
    hint?: string | null;
  } | null
): string {
  if (!error?.message) return fallback;
  const codePrefix = error.code ? `[${error.code}] ` : "";
  const hintSuffix = error.hint ? ` (${error.hint})` : "";
  return `${fallback}: ${codePrefix}${error.message}${hintSuffix}`;
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tiếp tục." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const typeParam = searchParams.get("item_type");
    const groupIdParam = searchParams.get("group_id")?.trim() ?? "";
    const searchParam = searchParams.get("search")?.trim() ?? "";

    const filters: {
      status?: "active" | "paused" | "cancelled";
      item_type?: "fixed_bill" | "subscription" | "trial";
    } = {};

    if (statusParam && statusParam !== "all") {
      const parsedStatus = itemStatusSchema.safeParse(statusParam);
      if (parsedStatus.success) {
        filters.status = parsedStatus.data;
      }
    }

    if (typeParam && typeParam !== "all") {
      const parsedType = itemTypeSchema.safeParse(typeParam);
      if (parsedType.success) {
        filters.item_type = parsedType.data;
      }
    }

    const admin = createAdminClient();
    const allRows = await fetchAccessibleRecurringItems(admin, user.id, filters);

    let scopedRows = allRows;
    if (groupIdParam === "personal") {
      scopedRows = scopedRows.filter((item) => !item.group_id);
    } else if (groupIdParam && groupIdParam !== "all") {
      scopedRows = scopedRows.filter((item) => item.group_id === groupIdParam);
    }

    const filtered = searchParam
      ? scopedRows.filter((item) => {
          const q = searchParam.toLowerCase();
          return (
            item.name.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            (item.payment_source?.toLowerCase().includes(q) ?? false)
          );
        })
      : scopedRows;

    const enriched = await enrichRecurringItems(admin, filtered, user.id);

    const monthlyBurn = calculateTotalMonthlyBurn(
      scopedRows.map((item) => ({
        amount: Number(item.amount),
        split_count: item.split_count,
        billing_cycle: item.billing_cycle,
        custom_interval_days: item.custom_interval_days,
        item_type: item.item_type,
        status: item.status,
      }))
    );

    const totalToCollect = scopedRows
      .filter((item) => item.status === "active" && item.split_count > 1)
      .reduce(
        (sum, item) =>
          sum + calculateAmountToCollect(Number(item.amount), item.split_count),
        0
      );

    return NextResponse.json({
      items: enriched,
      summary: {
        total_count: scopedRows.length,
        active_count: scopedRows.filter((i) => i.status === "active").length,
        monthly_burn: monthlyBurn,
        total_to_collect: totalToCollect,
      },
    });
  } catch (err) {
    console.error("[GET /api/items] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải khoản chi.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tiếp tục." },
        { status: 401 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch (parseErr) {
      console.error("[POST /api/items] Invalid JSON body:", parseErr);
      return NextResponse.json(
        { error: "Nội dung JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = createRecurringItemSchema.safeParse(body);
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      console.error("[POST /api/items] Validation error:", formatted);
      return NextResponse.json(formatted, { status: 400 });
    }

    const input = parsed.data;
    const dueParts = parseISODate(input.next_due_date);
    const anchorDay = input.anchor_day ?? dueParts.day;
    const admin = createAdminClient();

    // Nếu tạo khoản chi gắn với Nhóm chung -> xác minh user thuộc nhóm đó
    const targetGroupId = input.group_id ?? null;
    if (targetGroupId) {
      const memberOk = await isUserInGroup(admin, targetGroupId, user.id);
      if (!memberOk) {
        return NextResponse.json(
          { error: "Bạn không phải thành viên của nhóm đã chọn." },
          { status: 403 }
        );
      }
    }

    // Đảm bảo user luôn có bản ghi trong profiles
    const fallbackFullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : null;

    await admin.from("profiles").upsert(
      {
        id: user.id,
        full_name: fallbackFullName,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    const insertPayload = {
      user_id: user.id,
      group_id: targetGroupId,
      name: input.name,
      category: input.category,
      item_type: input.item_type,
      amount: input.amount,
      currency: input.currency,
      is_variable_amount: input.is_variable_amount,
      split_count: input.split_count,
      billing_cycle: input.billing_cycle,
      custom_interval_days:
        input.billing_cycle === "custom_days"
          ? (input.custom_interval_days ?? null)
          : null,
      anchor_day: anchorDay,
      next_due_date: input.next_due_date,
      remind_before_days: input.remind_before_days,
      payment_source: input.payment_source ?? null,
      auto_renew: input.auto_renew,
      cancel_url: input.cancel_url ?? null,
      status: input.status,
      notes: input.notes ?? null,
      default_wallet_id: input.default_wallet_id ?? null,
    };

    const { data, error } = await admin
      .from("recurring_items")
      .insert(insertPayload)
      .select("*")
      .single();

    if (error || !data) {
      console.error("[POST /api/items] Supabase insert error:", {
        userId: user.id,
        code: error?.code,
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
        payload: insertPayload,
      });

      return NextResponse.json(
        {
          error: formatSupabaseErrorMessage(
            "Không thể tạo khoản chi mới",
            error
          ),
          code: error?.code ?? null,
          details: error?.details ?? error?.message ?? null,
          hint: error?.hint ?? null,
        },
        { status: 500 }
      );
    }

    const [enriched] = await enrichRecurringItems(admin, [data], user.id);

    return NextResponse.json({ item: enriched }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/items] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Lỗi tạo khoản chi: ${err.message}`
            : "Đã xảy ra lỗi không xác định khi tạo khoản chi.",
      },
      { status: 500 }
    );
  }
}
