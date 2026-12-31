import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import { verifyAdminOrderToken } from "@/src/lib/admin-action-token";
import { approveProOrder, rejectProOrder } from "@/src/lib/pro-order-service";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QUICK_ACTION_LIMIT = 10;
const QUICK_ACTION_WINDOW_MS = 10 * 60 * 1000; // 10 phút

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: `pro_quick_action:ip:${ip}`,
      limit: QUICK_ACTION_LIMIT,
      windowMs: QUICK_ACTION_WINDOW_MS,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: RATE_LIMIT_MESSAGE_VI, retry_after_seconds: rate.retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    let body: { token?: unknown; note?: unknown };
    try {
      body = (await request.json()) as { token?: unknown; note?: unknown };
    } catch {
      return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 });
    }

    const verified = verifyAdminOrderToken(
      typeof body.token === "string" ? body.token : null
    );
    if (!verified.valid) {
      return NextResponse.json(
        {
          error:
            verified.reason === "expired"
              ? "Liên kết duyệt nhanh đã hết hạn. Vui lòng mở Trang Quản trị để xử lý đơn."
              : "Liên kết duyệt nhanh không hợp lệ.",
          reason: verified.reason,
        },
        { status: 401 }
      );
    }

    const { orderId, action } = verified.payload;
    if (!uuidSchema.safeParse(orderId).success) {
      return NextResponse.json({ error: "Mã đơn không hợp lệ." }, { status: 400 });
    }

    const note =
      typeof body.note === "string" && body.note.trim().length > 0
        ? body.note.trim().slice(0, 240)
        : null;

    const admin = createAdminClient();
    const result =
      action === "approve"
        ? await approveProOrder(admin, orderId, {
            note: "Duyệt nhanh từ Gmail Admin",
          })
        : await rejectProOrder(admin, orderId, { note });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.message,
          code: result.code,
          currentStatus: result.order?.status ?? null,
        },
        { status: result.status }
      );
    }

    console.info(
      `[POST /api/pro/quick-action] ${action} order ${orderId} (${result.order.transfer_code}) thành công.`
    );

    return NextResponse.json({
      ok: true,
      action,
      transferCode: result.order.transfer_code,
      proExpiresAt: result.action === "approve" ? result.proExpiresAt : null,
      emailSent: result.action === "approve" ? result.emailSent : false,
      message: result.message,
    });
  } catch (err) {
    console.error("[POST /api/pro/quick-action] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi xử lý duyệt nhanh.",
      },
      { status: 500 }
    );
  }
}
