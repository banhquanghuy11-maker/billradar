import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getServerUserProStatus } from "@/lib/pro/server";
import { resolveOrderPlan } from "@/src/lib/pro-plans";
import { normalizeProOrderStatus } from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: orderId } = await context.params;
    if (!uuidSchema.safeParse(orderId).success) {
      return NextResponse.json(
        { error: "Mã đơn không hợp lệ." },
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
    const [orderRes, proStatus] = await Promise.all([
      admin
        .from("pro_orders")
        .select("*")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .maybeSingle(),
      getServerUserProStatus(admin, user.id, user.email),
    ]);

    if (orderRes.error || !orderRes.data) {
      return NextResponse.json(
        { error: "Không tìm thấy đơn thanh toán." },
        { status: 404 }
      );
    }

    const order = orderRes.data;
    const plan = resolveOrderPlan({
      plan_type: order.plan_type,
      plan_code: order.plan_code,
    });

    return NextResponse.json({
      id: order.id,
      status: normalizeProOrderStatus(order.status),
      plan_type: plan.type,
      plan_name: plan.name,
      amount: Number(order.amount ?? 0),
      transfer_code: order.transfer_code,
      user_marked_paid_at: order.user_marked_paid_at ?? null,
      approved_at: order.approved_at ?? null,
      admin_note: order.admin_note ?? null,
      is_pro: proStatus.isPro,
      pro_expires_at: proStatus.proExpiresAt,
    });
  } catch (err) {
    console.error("[GET /api/pro/order/[id]/status] Error:", err);
    return NextResponse.json(
      { error: "Không thể kiểm tra trạng thái đơn lúc này." },
      { status: 500 }
    );
  }
}
