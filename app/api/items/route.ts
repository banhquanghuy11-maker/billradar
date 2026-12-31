import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  calculateAmountToCollect,
  calculateDaysLeft,
  calculateMyShare,
  calculateTotalMonthlyBurn,
  getRadarStatus,
  parseISODate,
} from "@/src/lib/billing-date";
import {
  createRecurringItemSchema,
  formatZodError,
  itemStatusSchema,
  itemTypeSchema,
} from "@/src/lib/validators";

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
    const searchParam = searchParams.get("search")?.trim() ?? "";

    let query = supabase
      .from("recurring_items")
      .select("*")
      .eq("user_id", user.id)
      .order("next_due_date", { ascending: true })
      .order("created_at", { ascending: false });

    if (statusParam && statusParam !== "all") {
      const parsedStatus = itemStatusSchema.safeParse(statusParam);
      if (parsedStatus.success) {
        query = query.eq("status", parsedStatus.data);
      }
    }

    if (typeParam && typeParam !== "all") {
      const parsedType = itemTypeSchema.safeParse(typeParam);
      if (parsedType.success) {
        query = query.eq("item_type", parsedType.data);
      }
    }

    const { data, error } = await query;

    if (error) {
      console.error("[GET /api/items] Supabase query error:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json(
        {
          error: formatSupabaseErrorMessage(
            "Không thể tải danh sách khoản chi",
            error
          ),
          code: error.code ?? null,
          details: error.details ?? error.message,
          hint: error.hint ?? null,
        },
        { status: 500 }
      );
    }

    const rows = data ?? [];
    const filtered = searchParam
      ? rows.filter((item) => {
          const q = searchParam.toLowerCase();
          return (
            item.name.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            (item.payment_source?.toLowerCase().includes(q) ?? false)
          );
        })
      : rows;

    const enriched = filtered.map((item) => {
      const amount = Number(item.amount);
      const daysLeft = calculateDaysLeft(item.next_due_date);
      const myShare = calculateMyShare(amount, item.split_count);
      const amountToCollect = calculateAmountToCollect(amount, item.split_count);

      return {
        ...item,
        amount,
        days_left: daysLeft,
        radar_status: getRadarStatus(daysLeft),
        my_share: myShare,
        amount_to_collect: amountToCollect,
      };
    });

    const monthlyBurn = calculateTotalMonthlyBurn(
      rows.map((item) => ({
        amount: Number(item.amount),
        split_count: item.split_count,
        billing_cycle: item.billing_cycle,
        custom_interval_days: item.custom_interval_days,
        item_type: item.item_type,
        status: item.status,
      }))
    );

    const totalToCollect = rows
      .filter((item) => item.status === "active" && item.split_count > 1)
      .reduce(
        (sum, item) =>
          sum + calculateAmountToCollect(Number(item.amount), item.split_count),
        0
      );

    return NextResponse.json({
      items: enriched,
      summary: {
        total_count: rows.length,
        active_count: rows.filter((i) => i.status === "active").length,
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

    // Đảm bảo user luôn có bản ghi trong profiles (phòng trường hợp user đăng ký trước khi chạy trigger SQL
    // hoặc FK bảng recurring_items tham chiếu tới profiles)
    const fallbackFullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : null;

    const { error: profileUpsertError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          full_name: fallbackFullName,
        },
        { onConflict: "id", ignoreDuplicates: true }
      );

    if (profileUpsertError) {
      console.error("[POST /api/items] Failed to ensure profile row:", {
        userId: user.id,
        code: profileUpsertError.code,
        message: profileUpsertError.message,
        details: profileUpsertError.details,
        hint: profileUpsertError.hint,
      });
    }

    const insertPayload = {
      user_id: user.id,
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
    };

    const { data, error } = await supabase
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

    const amount = Number(data.amount);
    const daysLeft = calculateDaysLeft(data.next_due_date);

    return NextResponse.json(
      {
        item: {
          ...data,
          amount,
          days_left: daysLeft,
          radar_status: getRadarStatus(daysLeft),
          my_share: calculateMyShare(amount, data.split_count),
          amount_to_collect: calculateAmountToCollect(amount, data.split_count),
        },
      },
      { status: 201 }
    );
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
