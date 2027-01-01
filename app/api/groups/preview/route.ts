import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatGroupDbError } from "@/lib/groups/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import {
  isValidInviteCodeFormat,
  MAX_GROUP_MEMBERS,
  normalizeInviteCode,
} from "@/src/lib/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREVIEW_LIMIT = 15;
const PREVIEW_WINDOW_MS = 10 * 60 * 1000; // 10 phút chống dò mã mời

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xem lời mời nhóm." },
        { status: 401 }
      );
    }

    // Rate limit chống dò mã mời
    const rate = checkUserAndIpRateLimit({
      namespace: "group_preview",
      userId: user.id,
      request,
      limit: PREVIEW_LIMIT,
      windowMs: PREVIEW_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: RATE_LIMIT_MESSAGE_VI,
          retry_after_seconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    let rawBody: { code?: unknown };
    try {
      rawBody = (await request.json()) as { code?: unknown };
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 }
      );
    }

    const code =
      typeof rawBody.code === "string" ? normalizeInviteCode(rawBody.code) : "";

    if (!isValidInviteCodeFormat(code)) {
      return NextResponse.json(
        { error: "Mã mời cần gồm đúng 6 ký tự chữ và số." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: group, error: groupError } = await admin
      .from("groups")
      .select("id, name, description, icon")
      .eq("invite_code", code)
      .maybeSingle();

    if (groupError) {
      return NextResponse.json(
        { error: formatGroupDbError("Không thể tra cứu mã mời", groupError) },
        { status: 500 }
      );
    }

    if (!group) {
      return NextResponse.json(
        {
          error:
            "Mã mời không tồn tại hoặc trưởng nhóm đã đổi sang mã mới rồi.",
        },
        { status: 404 }
      );
    }

    const { data: members, error: membersError } = await admin
      .from("group_members")
      .select("user_id")
      .eq("group_id", group.id);

    if (membersError) {
      return NextResponse.json(
        {
          error: formatGroupDbError(
            "Không thể kiểm tra thành viên nhóm",
            membersError
          ),
        },
        { status: 500 }
      );
    }

    const memberList = members ?? [];
    const alreadyJoined = memberList.some((m) => m.user_id === user.id);

    return NextResponse.json({
      id: group.id,
      name: group.name,
      description: group.description,
      icon: group.icon,
      memberCount: memberList.length,
      maxMembers: MAX_GROUP_MEMBERS,
      alreadyJoined,
    });
  } catch (err) {
    console.error("[POST /api/groups/preview] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa kiểm tra được mã mời, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
