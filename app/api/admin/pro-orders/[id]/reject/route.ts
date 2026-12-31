import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.status === 401
            ? "Vui lòng đăng nhập."
            : "Bạn không có quyền từ chối đơn TingVí Pro.",
      },
      { status: auth.status }
    );
  }

  try {
    const { id: orderId } = await context.params;
    if (!uuidSchema.safeParse(orderId).success) {
      return NextResponse.json(
        { error: "Mã đơn không hợp lệ." },
        { status: 400 }
      );
    }

    let reason = "Chưa ghi nhận giao dịch chuyển khoản.";
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        const parsed = JSON.parse(text) as { reason?: unknown; note?: unknown };
        const raw =
          typeof parsed.reason === "string"
            ? parsed.reason
            : typeof parsed.note === "string"
              ? parsed.note
              : "";
        if (raw.trim().length > 0) {
          reason = raw.trim().slice(0, 240);
        }
      }
    } catch {
      // Dùng lý do mặc định
    }

    const admin = createAdminClient();
    const { data: order, error: fetchError } = await admin
      .from("pro_orders")
      .select("id, status, transfer_code")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: `Không thể tra cứu đơn: ${fetchError.message}` },
        { status: 500 }
      );
    }

    if (!order) {
      return NextResponse.json(
        { error: "Không tìm thấy đơn nâng cấp Pro." },
        { status: 404 }
      );
    }

    if (order.status === "approved") {
      return NextResponse.json(
        { error: "Không thể từ chối đơn đã được duyệt kích hoạt." },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } = await admin
      .from("pro_orders")
      .update({
        status: "rejected",
        admin_note: reason,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .select("*")
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: `Không thể từ chối đơn: ${updateError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      order: updated,
      message: `Đã từ chối đơn ${order.transfer_code}.`,
    });
  } catch (err) {
    console.error("[POST /api/admin/pro-orders/[id]/reject] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi từ chối đơn TingVí Pro.",
      },
      { status: 500 }
    );
  }
}
