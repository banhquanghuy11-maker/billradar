import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildGroupDTO, formatGroupDbError } from "@/lib/groups/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const { id: groupId, userId: targetUserId } = await context.params;
    if (
      !uuidSchema.safeParse(groupId).success ||
      !uuidSchema.safeParse(targetUserId).success
    ) {
      return NextResponse.json(
        { error: "ID nhóm hoặc thành viên không hợp lệ." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    if (targetUserId === user.id) {
      return NextResponse.json(
        {
          error:
            "Không thể tự mời mình ra khỏi nhóm. Hãy dùng nút Rời nhóm hoặc Giải tán nhóm.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: callerMembership, error: callerErr } = await admin
      .from("group_members")
      .select("role")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (callerErr) {
      return NextResponse.json(
        { error: formatGroupDbError("Không thể kiểm tra quyền nhóm", callerErr) },
        { status: 500 }
      );
    }

    if (!callerMembership) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm hoặc bạn không thuộc nhóm này." },
        { status: 404 }
      );
    }

    if (callerMembership.role !== "owner") {
      return NextResponse.json(
        { error: "Chỉ trưởng nhóm mới có quyền mời thành viên ra khỏi nhóm." },
        { status: 403 }
      );
    }

    const { data: targetMembership } = await admin
      .from("group_members")
      .select("id")
      .eq("group_id", groupId)
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (!targetMembership) {
      return NextResponse.json(
        { error: "Thành viên này không có trong nhóm." },
        { status: 404 }
      );
    }

    const { error: deleteError } = await admin
      .from("group_members")
      .delete()
      .eq("id", targetMembership.id);

    if (deleteError) {
      console.error("[DELETE /api/groups/[id]/members/[userId]] delete error:", deleteError);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            deleteError,
            "Chưa mời được thành viên ra khỏi nhóm, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const updatedGroup = await buildGroupDTO(admin, groupId, user.id);

    return NextResponse.json({
      ok: true,
      removedUserId: targetUserId,
      group: updatedGroup,
      message: "Đã mời thành viên ra khỏi nhóm.",
    });
  } catch (err) {
    console.error("[DELETE /api/groups/[id]/members/[userId]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa mời được thành viên ra khỏi nhóm, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
