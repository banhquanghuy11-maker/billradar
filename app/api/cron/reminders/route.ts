import crypto from "crypto";
import { NextResponse } from "next/server";
import { runRemindersJob } from "@/lib/notifications/run-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(request: Request): {
  ok: boolean;
  reason?: string;
} {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return { ok: false, reason: "CRON_SECRET_MISSING" };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, reason: "UNAUTHORIZED" };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const expectedBuf = Buffer.from(secret, "utf8");
  const actualBuf = Buffer.from(token, "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return { ok: false, reason: "UNAUTHORIZED" };
  }

  const valid = crypto.timingSafeEqual(expectedBuf, actualBuf);
  return valid ? { ok: true } : { ok: false, reason: "UNAUTHORIZED" };
}

export async function POST(request: Request) {
  const authCheck = isAuthorizedCronRequest(request);
  if (!authCheck.ok) {
    if (authCheck.reason === "CRON_SECRET_MISSING") {
      return NextResponse.json(
        { error: "Máy chủ chưa cấu hình biến môi trường CRON_SECRET." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Không có quyền truy cập Cron endpoint." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const force = searchParams.get("force") === "true";
    const result = await runRemindersJob({ force });
    console.info(
      `[POST /api/cron/reminders] Done (emailBaseUrl=${result.emailBaseUrl}, email_sent=${result.email_sent}, push_sent=${result.push_sent})`
    );
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/cron/reminders] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi chạy cron nhắc hạn.",
      },
      { status: 500 }
    );
  }
}
