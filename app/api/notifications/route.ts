import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
      .from("in_app_notifications")
      .select("id, type, title, body, action_url, metadata, is_read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25);

    if (error) {
      return NextResponse.json({
        notifications: [],
        unread_count: 0,
      });
    }

    const rows = data ?? [];
    const unreadCount = rows.filter((n) => !n.is_read).length;

    return NextResponse.json({
      notifications: rows,
      unread_count: unreadCount,
    });
  } catch (err) {
    console.error("[GET /api/notifications] Error:", err);
    return NextResponse.json(
      { notifications: [], unread_count: 0 },
      { status: 200 }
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
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      id?: unknown;
      mark_all?: unknown;
    };

    const admin = createAdminClient();

    if (body.mark_all === true) {
      await admin
        .from("in_app_notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
      return NextResponse.json({ ok: true });
    }

    if (typeof body.id === "string" && uuidSchema.safeParse(body.id).success) {
      await admin
        .from("in_app_notifications")
        .update({ is_read: true })
        .eq("id", body.id)
        .eq("user_id", user.id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { error: "Thiếu thông tin thông báo cần đánh dấu đã đọc." },
      { status: 400 }
    );
  } catch (err) {
    console.error("[PATCH /api/notifications] Error:", err);
    return NextResponse.json(
      { error: "Không thể cập nhật trạng thái thông báo." },
      { status: 500 }
    );
  }
}
