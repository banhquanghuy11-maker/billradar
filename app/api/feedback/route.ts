import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendFeedbackEmail } from "@/lib/notifications/email";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FEEDBACK_LIMIT = 3;
const FEEDBACK_WINDOW_MS = 15 * 60 * 1000; // 15 phút

const feedbackSchema = z.object({
  category: z.enum(["bug", "feature", "other"], {
    message: "Loại góp ý không hợp lệ.",
  }),
  message: z
    .string()
    .trim()
    .min(10, "Vui lòng nhập nội dung ít nhất 10 ký tự để TingVí hiểu rõ hơn nhé.")
    .max(1000, "Nội dung góp ý tối đa 1.000 ký tự."),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để gửi góp ý hoặc báo lỗi." },
        { status: 401 }
      );
    }

    // Kiểm tra hợp lệ dữ liệu trước khi tính lượt gửi (tránh tốn lượt nếu gõ thiếu ký tự)
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = feedbackSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Nội dung góp ý không hợp lệ.",
        },
        { status: 400 }
      );
    }

    // Giới hạn tần suất: tối đa 3 lần / 15 phút mỗi người dùng
    const rate = checkUserAndIpRateLimit({
      namespace: "feedback",
      userId: user.id,
      request,
      limit: FEEDBACK_LIMIT,
      windowMs: FEEDBACK_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: RATE_LIMIT_MESSAGE_VI,
          retry_after_seconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    // Lấy tên hiển thị ưu tiên từ profiles, fallback sang Google/Auth metadata
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    const metaName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : null;

    const senderName = profile?.full_name?.trim() || metaName?.trim() || null;
    const senderEmail = user.email ?? "unknown@tingvi.app";
    const userAgent = request.headers.get("user-agent");

    const emailResult = await sendFeedbackEmail({
      category: parsed.data.category,
      message: parsed.data.message,
      senderName,
      senderEmail,
      userAgent,
    });

    if (!emailResult.ok) {
      return NextResponse.json(
        {
          error: emailResult.message,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Cảm ơn bạn đã góp ý! TingVí đã nhận được phản hồi của bạn.",
    });
  } catch (err) {
    console.error("[POST /api/feedback] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi gửi góp ý. Vui lòng thử lại sau.",
      },
      { status: 500 }
    );
  }
}
