import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canUserAccessItem } from "@/lib/groups/server";
import { uuidSchema } from "@/src/lib/validators";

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
    const { data: item } = await admin
      .from("recurring_items")
      .select("id, user_id, group_id")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (!item || !(await canUserAccessItem(admin, item, user.id))) {
      return NextResponse.json({ logs: [] });
    }

    let query = admin
      .from("payment_logs")
      .select("*")
      .eq("item_id", parsedId.data)
      .order("paid_at", { ascending: false })
      .limit(20);

    // Khoản cá nhân chỉ lấy log của user hiện tại; khoản nhóm lấy lịch sử chốt kỳ chung
    if (!item.group_id) {
      query = query.eq("user_id", user.id);
    }

    const { data, error } = await query;

    if (error) {
      console.error("[GET /api/items/[id]/logs] Supabase error:", error);
      return NextResponse.json(
        { error: `Không thể tải lịch sử thanh toán: ${error.message}` },
        { status: 500 }
      );
    }

    const logs = (data ?? []).map((log) => ({
      ...log,
      paid_amount: Number(log.paid_amount),
      my_share_amount: Number(log.my_share_amount),
    }));

    return NextResponse.json({ logs });
  } catch (err) {
    console.error("[GET /api/items/[id]/logs] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải lịch sử thanh toán.",
      },
      { status: 500 }
    );
  }
}
