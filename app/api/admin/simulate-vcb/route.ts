import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { processMacrodroidBankNotification } from "@/lib/webhooks/macrodroid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.status === 401
            ? "Vui lòng đăng nhập."
            : "Bạn không có quyền chạy giả lập ngân hàng.",
      },
      { status: auth.status }
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      text?: unknown;
    } | null;
    const rawText = typeof body?.text === "string" ? body.text.trim() : "";

    if (!rawText || rawText.length > 1000) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung thông báo VCB hợp lệ (tối đa 1000 ký tự)." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const result = await processMacrodroidBankNotification(
      admin,
      rawText,
      "simulate"
    );

    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error("[POST /api/admin/simulate-vcb] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Lỗi giả lập biến động VCB.",
      },
      { status: 500 }
    );
  }
}
