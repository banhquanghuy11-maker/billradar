import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createAnnouncementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Tiêu đề cần ít nhất 2 ký tự.")
    .max(100, "Tiêu đề tối đa 100 ký tự."),
  message: z.string().trim().max(300, "Nội dung tối đa 300 ký tự.").default(""),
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
  tone: z.enum(["cream", "mint", "pink"]).default("mint"),
  is_active: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền truy cập mục Quản trị." },
      { status: auth.status }
    );
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("app_announcements")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json(
        { error: `Không thể tải thông báo: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ announcements: data ?? [] });
  } catch (err) {
    console.error("[GET /api/admin/announcements] Error:", err);
    return NextResponse.json(
      { error: "Lỗi tải danh sách thông báo." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền tạo thông báo." },
      { status: auth.status }
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = createAnnouncementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Nội dung thông báo chưa hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const input = parsed.data;
    const nowIso = new Date().toISOString();

    const { data: created, error } = await admin
      .from("app_announcements")
      .insert({
        title: input.title,
        message: input.message,
        cta_label: input.cta_label ?? null,
        cta_href: input.cta_href ?? null,
        tone: input.tone,
        is_active: input.is_active,
        updated_at: nowIso,
      })
      .select("*")
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || "Không thể tạo thông báo." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, announcement: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/announcements] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tạo thông báo." },
      { status: 500 }
    );
  }
}
