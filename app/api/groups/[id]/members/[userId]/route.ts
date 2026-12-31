import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildGroupDTO } from "@/lib/groups/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const { id: groupId, userId: targetUserId } = await context.params;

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
    const { data: callerMembership } = await admin
      .from("group_members")
      .select("role")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle();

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
      return NextResponse.json(
        {
          error: `Không thể mời thành viên ra khỏi nhóm: ${deleteError.message}`,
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
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi mời thành viên ra khỏi nhóm.",
      },
      { status: 500 }
    );
  }
}
