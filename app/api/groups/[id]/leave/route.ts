import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dissolveGroupSafely, formatGroupDbError } from "@/lib/groups/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: groupId } = await context.params;
    if (!uuidSchema.safeParse(groupId).success) {
      return NextResponse.json(
        { error: "ID nhóm không hợp lệ." },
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

    const admin = createAdminClient();
    const { data: members, error: membersError } = await admin
      .from("group_members")
      .select("id, user_id, role, joined_at")
      .eq("group_id", groupId)
      .order("joined_at", { ascending: true });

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

    const list = members ?? [];
    const currentMember = list.find((m) => m.user_id === user.id);

    if (!currentMember) {
      return NextResponse.json(
        { error: "Bạn không còn là thành viên của nhóm này." },
        { status: 404 }
      );
    }

    const remainingMembers = list.filter((m) => m.user_id !== user.id);

    // Nếu là trưởng nhóm rời đi:
    // - Nếu không còn thành viên nào -> giải tán luôn nhóm
    // - Nếu còn thành viên -> chuyển quyền trưởng nhóm cho người gia nhập sớm nhất
    if (currentMember.role === "owner") {
      if (remainingMembers.length === 0) {
        await dissolveGroupSafely(admin, groupId);
        return NextResponse.json({
          ok: true,
          groupDeleted: true,
          message:
            "Bạn đã rời và giải tán nhóm vì không còn thành viên nào khác.",
        });
      }

      const nextOwner = remainingMembers[0];

      const { error: promoteError } = await admin
        .from("group_members")
        .update({ role: "owner" })
        .eq("id", nextOwner.id);

      if (promoteError) {
        console.error("[POST /api/groups/[id]/leave] promote error:", promoteError);
        return NextResponse.json(
          {
            error: toFriendlyErrorMessage(
              promoteError,
              "Chưa chuyển được quyền trưởng nhóm, bạn thử lại nhé."
            ),
          },
          { status: 500 }
        );
      }

      await admin
        .from("groups")
        .update({
          created_by: nextOwner.user_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", groupId);

      const { error: removeSelfError } = await admin
        .from("group_members")
        .delete()
        .eq("id", currentMember.id);

      if (removeSelfError) {
        console.error("[POST /api/groups/[id]/leave] remove self error:", removeSelfError);
        return NextResponse.json(
          {
            error: toFriendlyErrorMessage(
              removeSelfError,
              "Chưa rời được nhóm lúc này, bạn thử lại nhé."
            ),
          },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        groupDeleted: false,
        newOwnerId: nextOwner.user_id,
        message:
          "Bạn đã rời nhóm và quyền trưởng nhóm đã được chuyển cho thành viên tham gia sớm nhất.",
      });
    }

    // Thành viên thường rời nhóm
    const { error: deleteError } = await admin
      .from("group_members")
      .delete()
      .eq("id", currentMember.id);

    if (deleteError) {
      console.error("[POST /api/groups/[id]/leave] delete error:", deleteError);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            deleteError,
            "Chưa rời được nhóm lúc này, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      groupDeleted: false,
      message: "Bạn đã rời khỏi nhóm thành công.",
    });
  } catch (err) {
    console.error("[POST /api/groups/[id]/leave] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa rời được nhóm lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
