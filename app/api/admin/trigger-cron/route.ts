import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { runRemindersJob } from "@/lib/notifications/run-reminders";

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
            : "Bạn không có quyền chạy Cron quản trị.",
      },
      { status: auth.status }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const forceParam = searchParams.get("force");
    // Nút test thủ công của Admin mặc định force=true để bỏ qua kiểm tra khung giờ (trừ khi truyền force=false)
    const force = forceParam === "false" ? false : true;

    const result = await runRemindersJob({ force });
    console.info(
      `[POST /api/admin/trigger-cron] Done (emailBaseUrl=${result.emailBaseUrl}, email_sent=${result.email_sent}, push_sent=${result.push_sent})`
    );
    return NextResponse.json({
      ok: true,
      triggered_at: new Date().toISOString(),
      emailBaseUrl: result.emailBaseUrl,
      result,
    });
  } catch (err) {
    console.error("[POST /api/admin/trigger-cron] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Lỗi khi chạy kiểm tra Cron: ${err.message}`
            : "Đã xảy ra lỗi khi chạy kiểm tra Cron.",
      },
      { status: 500 }
    );
  }
}
