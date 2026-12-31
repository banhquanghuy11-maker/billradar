import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { approveProOrder } from "@/src/lib/pro-order-service";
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
            : "Bạn không có quyền duyệt đơn TingVí Pro.",
      },
      { status: auth.status }
    );
  }

  try {
    const { id: orderId } = await context.params;
    if (!uuidSchema.safeParse(orderId).success) {
      return NextResponse.json({ error: "Mã đơn không hợp lệ." }, { status: 400 });
    }

    let adminNote: string | null = null;
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        const parsed = JSON.parse(text) as { note?: unknown };
        if (typeof parsed.note === "string" && parsed.note.trim().length > 0) {
          adminNote = parsed.note.trim().slice(0, 240);
        }
      }
    } catch {
      // Cho phép body trống
    }

    const result = await approveProOrder(createAdminClient(), orderId, {
      note: adminNote ?? "Duyệt từ Trang Quản trị",
    });

    if (!result.ok) {
      if (result.code === "already_processed" && result.order?.status === "approved") {
        return NextResponse.json({
          ok: true,
          alreadyApproved: true,
          message: result.message,
        });
      }
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/admin/pro-orders/[id]/approve] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi duyệt đơn TingVí Pro.",
      },
      { status: 500 }
    );
  }
}
