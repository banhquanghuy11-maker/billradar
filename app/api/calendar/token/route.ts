import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEmailAppUrl } from "@/lib/app-url";
import {
  buildProRequiredResponse,
  getServerUserProStatus,
} from "@/lib/pro/server";
import { signCalendarFeedToken } from "@/src/lib/calendar-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để lấy link đồng bộ lịch." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const proStatus = await getServerUserProStatus(admin, user.id, user.email);
    if (!proStatus.isPro) {
      return buildProRequiredResponse(
        "Đồng bộ Lịch 1 chạm là đặc quyền của TingVí Pro.",
        "calendar_sync"
      );
    }

    const baseUrl = getEmailAppUrl();
    const token = signCalendarFeedToken(user.id);
    const httpsUrl = `${baseUrl}/api/calendar/feed?token=${encodeURIComponent(token)}`;
    const webcalUrl = httpsUrl.replace(/^https?:\/\//i, "webcal://");
    const googleSubscribeUrl = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`;

    return NextResponse.json({
      httpsUrl,
      webcalUrl,
      googleSubscribeUrl,
    });
  } catch (err) {
    console.error("[GET /api/calendar/token] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể tạo liên kết đồng bộ lịch.",
      },
      { status: 500 }
    );
  }
}
