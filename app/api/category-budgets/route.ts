import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerUserProStatus } from "@/lib/pro/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  buildProLimitReachedBody,
  canCreateLimitedResource,
} from "@/src/lib/pro-entitlements";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const upsertBudgetSchema = z.object({
  category: z.string().trim().min(1).max(40),
  monthly_limit: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Mức trần phải lớn hơn 0.")
    .max(1_000_000_000_000),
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
      .from("category_budgets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[GET /api/category-budgets] query error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa tải được giới hạn chi tiêu, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      budgets: (data ?? []).map((row) => ({
        ...row,
        monthly_limit: Number(row.monthly_limit ?? 0),
      })),
    });
  } catch (err) {
    console.error("[GET /api/category-budgets] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được giới hạn chi tiêu, bạn thử lại nhé."
        ),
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
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = upsertBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Dữ liệu chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();
    const limit = Math.round(parsed.data.monthly_limit);
    const category = parsed.data.category;

    const [existingRes, countRes, proStatus] = await Promise.all([
      admin
        .from("category_budgets")
        .select("id")
        .eq("user_id", user.id)
        .eq("category", category)
        .maybeSingle(),
      admin
        .from("category_budgets")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
      getServerUserProStatus(admin, user.id, user.email),
    ]);

    const existing = existingRes.data;
    // Chỉ chặn khi TẠO MỚI danh mục vượt quá 3 mục ở bản Miễn phí (sửa mục đã có vẫn cho phép bình thường)
    if (!existing) {
      const check = canCreateLimitedResource(
        "budgets",
        Number(countRes.count ?? 0),
        proStatus.isPro
      );
      if (!check.allowed) {
        return NextResponse.json(buildProLimitReachedBody("budgets"), {
          status: 403,
        });
      }
    }

    const query = existing
      ? admin
          .from("category_budgets")
          .update({ monthly_limit: limit, updated_at: nowIso })
          .eq("id", existing.id)
          .eq("user_id", user.id)
          .select("*")
          .single()
      : admin
          .from("category_budgets")
          .insert({
            user_id: user.id,
            category,
            monthly_limit: limit,
            created_at: nowIso,
            updated_at: nowIso,
          })
          .select("*")
          .single();

    const { data, error } = await query;
    if (error || !data) {
      console.error("[POST /api/category-budgets] upsert error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa lưu được mức trần, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      budget: {
        ...data,
        monthly_limit: Number(data.monthly_limit ?? 0),
      },
    });
  } catch (err) {
    console.error("[POST /api/category-budgets] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa lưu được mức trần, bạn thử lại nhé."
        ),
      },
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
    const idParam = searchParams.get("id");
    const catParam = searchParams.get("category")?.trim();

    const admin = createAdminClient();
    let delQuery = admin
      .from("category_budgets")
      .delete()
      .eq("user_id", user.id);

    if (idParam) {
      const parsedId = uuidSchema.safeParse(idParam);
      if (!parsedId.success) {
        return NextResponse.json({ error: "Mã không hợp lệ." }, { status: 400 });
      }
      delQuery = delQuery.eq("id", parsedId.data);
    } else if (catParam) {
      delQuery = delQuery.eq("category", catParam);
    } else {
      return NextResponse.json(
        { error: "Thiếu danh mục cần xóa." },
        { status: 400 }
      );
    }

    const { error } = await delQuery;
    if (error) {
      console.error("[DELETE /api/category-budgets] delete error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa xóa được mức trần, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/category-budgets] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xóa được mức trần, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
