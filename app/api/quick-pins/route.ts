import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_QUICK_PINS } from "@/src/lib/debts";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createPinSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Nhập tên món ghim nhé.")
    .max(40, "Tên ghim tối đa 40 ký tự."),
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền phải lớn hơn 0.")
    .max(100_000_000, "Số tiền quá lớn."),
  category: z.string().trim().min(1).max(40).default("food"),
  type: z.enum(["expense", "income"]).default("expense"),
  wallet_id: z.string().uuid().nullable().optional(),
  emoji: z.string().trim().min(1).max(8).default("☕"),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("quick_pins")
      .select("*")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(20);

    if (error) {
      console.error("[GET /api/quick-pins] query error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa tải được phím ghi nhanh, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const pins = (data ?? []).map((p) => ({
      ...p,
      amount: Number(p.amount ?? 0),
      type: p.type === "income" ? "income" : "expense",
    }));

    return NextResponse.json({
      pins,
      defaults: DEFAULT_QUICK_PINS,
    });
  } catch (err) {
    console.error("[GET /api/quick-pins] Error:", err);
    return NextResponse.json(
      { error: "Lỗi khi tải phím ghi nhanh." },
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
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = createPinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Dữ liệu ghim chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { count } = await admin
      .from("quick_pins")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if ((count ?? 0) >= 12) {
      return NextResponse.json(
        { error: "Bạn có thể ghim tối đa 12 nút để thanh luôn gọn đẹp nhé!" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const { data: created, error } = await admin
      .from("quick_pins")
      .insert({
        user_id: user.id,
        title: input.title,
        amount: Math.round(input.amount),
        category: input.category,
        type: input.type,
        wallet_id: input.wallet_id ?? null,
        emoji: input.emoji,
        sort_order: (count ?? 0) + 1,
      })
      .select("*")
      .single();

    if (error || !created) {
      console.error("[POST /api/quick-pins] insert error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa tạo được nút ghim, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        pin: {
          ...created,
          amount: Number(created.amount ?? 0),
          type: created.type === "income" ? "income" : "expense",
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/quick-pins] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tạo nút ghim." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id") || "";
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Mã ghim không hợp lệ." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("quick_pins")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("[DELETE /api/quick-pins] delete error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa xóa được nút ghim, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/quick-pins] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi xóa nút ghim." },
      { status: 500 }
    );
  }
}
