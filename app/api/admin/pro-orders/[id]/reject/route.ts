import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { rejectProOrder } from "@/src/lib/pro-order-service";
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
      return NextResponse.json({ error: "Mã đơn không hợp lệ." }, { status: 400 });
    }

    let reason: string | null = null;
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
        if (raw.trim().length > 0) reason = raw.trim();
      }
    } catch {
      // Dùng lý do mặc định
    }

    const result = await rejectProOrder(createAdminClient(), orderId, {
      note: reason,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/admin/pro-orders/[id]/reject] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi từ chối đơn TingVí Pro.",
      },
      { status: 500 }
    );
  }
}
