import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { processMacrodroidBankNotification } from "@/lib/webhooks/macrodroid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeSecretEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

function extractProvidedSecret(request: Request): string {
  const headerSecret = request.headers.get("x-webhook-secret")?.trim();
  if (headerSecret) return headerSecret;

  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  if (/^bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^bearer\s+/i, "").trim();
  }

  const { searchParams } = new URL(request.url);
  return searchParams.get("secret")?.trim() ?? "";
}

async function extractNotificationText(request: Request): Promise<string> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (body) {
      const candidate =
        body.text ?? body.message ?? body.body ?? body.content ?? body.notification;
      if (typeof candidate === "string") {
        return candidate.trim();
      }
    }
    return "";
  }

  if (contentType.includes("application/x-www-form-urlencoded")) {
    const raw = await request.text();
    const params = new URLSearchParams(raw);
    return (
      params.get("text") ||
      params.get("message") ||
      params.get("body") ||
      params.get("content") ||
      raw
    ).trim();
  }

  return (await request.text()).trim();
}

export async function POST(request: Request) {
  try {
    const expectedSecret = process.env.MACRODROID_WEBHOOK_SECRET?.trim() ?? "";
    if (!expectedSecret) {
      return NextResponse.json(
        { error: "Chưa cấu hình MACRODROID_WEBHOOK_SECRET trên máy chủ." },
        { status: 503 }
      );
    }

    const providedSecret = extractProvidedSecret(request);
    if (!providedSecret || !safeSecretEqual(providedSecret, expectedSecret)) {
      return NextResponse.json(
        { error: "Webhook secret không hợp lệ." },
        { status: 401 }
      );
    }

    const rawText = await extractNotificationText(request);
    if (!rawText) {
      return NextResponse.json(
        { error: "Thiếu nội dung thông báo chuyển khoản." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const result = await processMacrodroidBankNotification(
      admin,
      rawText,
      "macrodroid"
    );

    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error("[POST /api/webhooks/macrodroid] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Lỗi xử lý webhook MacroDroid.",
      },
      { status: 500 }
    );
  }
}
