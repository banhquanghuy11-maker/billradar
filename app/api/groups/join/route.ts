import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildGroupDTO, formatGroupDbError } from "@/lib/groups/server";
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

const JOIN_LIMIT = 10;
const JOIN_WINDOW_MS = 10 * 60 * 1000; // 10 phút

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để gia nhập nhóm." },
        { status: 401 }
      );
    }

    // Rate limit chống dò mã & spam gia nhập
    const rate = checkUserAndIpRateLimit({
      namespace: "group_join",
      userId: user.id,
      request,
      limit: JOIN_LIMIT,
      windowMs: JOIN_WINDOW_MS,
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
      .select("id, name")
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

    const { data: existingMembers, error: membersError } = await admin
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

    const memberList = existingMembers ?? [];
    const alreadyMember = memberList.some((m) => m.user_id === user.id);

    if (alreadyMember) {
      const groupDto = await buildGroupDTO(admin, group.id, user.id);
      return NextResponse.json({
        ok: true,
        alreadyJoined: true,
        group: groupDto,
        message: `Bạn đã là thành viên của nhóm "${group.name}".`,
      });
    }

    if (memberList.length >= MAX_GROUP_MEMBERS) {
      return NextResponse.json(
        {
          error: `Nhóm đã đủ tối đa ${MAX_GROUP_MEMBERS} thành viên. Hãy tạo nhóm mới hoặc nhờ trưởng nhóm sắp xếp lại nhé!`,
        },
        { status: 409 }
      );
    }

    const { error: insertError } = await admin.from("group_members").insert({
      group_id: group.id,
      user_id: user.id,
      role: "member",
    });

    if (insertError && insertError.code !== "23505") {
      return NextResponse.json(
        { error: formatGroupDbError("Không thể tham gia nhóm", insertError) },
        { status: 500 }
      );
    }

    const groupDto = await buildGroupDTO(admin, group.id, user.id);
    return NextResponse.json({
      ok: true,
      alreadyJoined: false,
      group: groupDto,
      message: `Chào mừng bạn gia nhập nhóm "${group.name}"!`,
    });
  } catch (err) {
    console.error("[POST /api/groups/join] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa gia nhập được nhóm lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
