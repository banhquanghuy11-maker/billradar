import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { formatZodError, updateProfileSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const { data: existing, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Không thể tải thông tin hồ sơ.", details: error.message },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json({
        profile: {
          ...existing,
          monthly_budget_limit: Number(existing.monthly_budget_limit),
        },
      });
    }

    // Tự khởi tạo profile nếu tài khoản đã tạo trước khi chạy trigger
    const fallbackFullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : null;

    const { data: created, error: createError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          full_name: fallbackFullName,
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();

    if (createError || !created) {
      return NextResponse.json(
        { error: "Không thể khởi tạo hồ sơ người dùng.", details: createError?.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      profile: {
        ...created,
        monthly_budget_limit: Number(created.monthly_budget_limit),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải thông tin hồ sơ.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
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

    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(formatZodError(parsed.error), { status: 400 });
    }

    const input = parsed.data;
    const upsertPayload: Database["public"]["Tables"]["profiles"]["Insert"] = {
      id: user.id,
    };

    if (input.full_name !== undefined) upsertPayload.full_name = input.full_name;
    if (input.monthly_budget_limit !== undefined) {
      upsertPayload.monthly_budget_limit = input.monthly_budget_limit;
    }
    if (input.default_currency !== undefined) {
      upsertPayload.default_currency = input.default_currency;
    }
    if (input.timezone !== undefined) upsertPayload.timezone = input.timezone;
    if (input.bank_bin !== undefined) upsertPayload.bank_bin = input.bank_bin;
    if (input.bank_account_no !== undefined) {
      upsertPayload.bank_account_no = input.bank_account_no;
    }
    if (input.bank_account_name !== undefined) {
      upsertPayload.bank_account_name = input.bank_account_name
        ? input.bank_account_name.toUpperCase()
        : null;
    }
    if (input.email_notifications !== undefined) {
      upsertPayload.email_notifications = input.email_notifications;
    }
    if (input.push_notifications !== undefined) {
      upsertPayload.push_notifications = input.push_notifications;
    }

    const { data, error } = await supabase
      .from("profiles")
      .upsert(upsertPayload, { onConflict: "id" })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Không thể lưu thông tin hồ sơ.", details: error?.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      profile: {
        ...data,
        monthly_budget_limit: Number(data.monthly_budget_limit),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi lưu thông tin hồ sơ.",
      },
      { status: 500 }
    );
  }
}
