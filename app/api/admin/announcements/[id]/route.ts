import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(100).optional(),
  message: z.string().trim().max(300).optional(),
  cta_label: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      z.string().trim().max(40).nullable().optional()
    ),
  cta_href: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      z.string().trim().max(240).nullable().optional()
    ),
  tone: z.enum(["cream", "mint", "pink"]).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền sửa thông báo." },
      { status: auth.status }
    );
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "ID thông báo không hợp lệ." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = patchAnnouncementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu chưa hợp lệ." },
        { status: 400 }
      );
    }

    const update: Database["public"]["Tables"]["app_announcements"]["Update"] = {
      updated_at: new Date().toISOString(),
    };
    const input = parsed.data;
    if (input.title !== undefined) update.title = input.title;
    if (input.message !== undefined) update.message = input.message;
    if (input.cta_label !== undefined) update.cta_label = input.cta_label;
    if (input.cta_href !== undefined) update.cta_href = input.cta_href;
    if (input.tone !== undefined) update.tone = input.tone;
    if (input.is_active !== undefined) update.is_active = input.is_active;

    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from("app_announcements")
      .update(update)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Không tìm thấy thông báo." },
        { status: error ? 500 : 404 }
      );
    }

    return NextResponse.json({ ok: true, announcement: updated });
  } catch (err) {
    console.error("[PATCH /api/admin/announcements/[id]] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi cập nhật thông báo." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền xóa thông báo." },
      { status: auth.status }
    );
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "ID thông báo không hợp lệ." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("app_announcements")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: `Không thể xóa thông báo: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/announcements/[id]] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi xóa thông báo." },
      { status: 500 }
    );
  }
}
