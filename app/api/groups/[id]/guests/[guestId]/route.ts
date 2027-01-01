import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  formatGroupDbError,
  loadGroupDetailPayload,
} from "@/lib/groups/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; guestId: string }> }
) {
  try {
    const { id: groupId, guestId } = await context.params;
    if (
      !uuidSchema.safeParse(groupId).success ||
      !uuidSchema.safeParse(guestId).success
    ) {
      return NextResponse.json({ error: "Mã không hợp lệ." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const forceDelete =
      new URL(request.url).searchParams.get("force") === "1";

    const admin = createAdminClient();
    const [memberRes, guestRes, splitsCountRes, paidCountRes, settleCountRes] =
      await Promise.all([
        admin
          .from("group_members")
          .select("role")
          .eq("group_id", groupId)
          .eq("user_id", user.id)
          .maybeSingle(),
        admin
          .from("group_guests")
          .select("id, display_name, created_by")
          .eq("id", guestId)
          .eq("group_id", groupId)
          .maybeSingle(),
        admin
          .from("group_expense_splits")
          .select("id", { count: "exact", head: true })
          .eq("group_id", groupId)
          .eq("guest_id", guestId),
        admin
          .from("group_expenses")
          .select("id", { count: "exact", head: true })
          .eq("group_id", groupId)
          .eq("paid_by_guest_id", guestId),
        admin
          .from("group_settlements")
          .select("id", { count: "exact", head: true })
          .eq("group_id", groupId)
          .or(`from_guest_id.eq.${guestId},to_guest_id.eq.${guestId}`),
      ]);

    if (!memberRes.data) {
      return NextResponse.json(
        { error: "Bạn không thuộc nhóm này." },
        { status: 403 }
      );
    }

    const guest = guestRes.data;
    if (!guest) {
      return NextResponse.json(
        { error: "Không tìm thấy tên bạn." },
        { status: 404 }
      );
    }

    const isOwner = memberRes.data.role === "owner";
    if (!isOwner && guest.created_by !== user.id) {
      return NextResponse.json(
        { error: "Chỉ trưởng nhóm hoặc người thêm mới được xóa khách này." },
        { status: 403 }
      );
    }

    const relatedCount =
      Number(splitsCountRes.count ?? 0) +
      Number(paidCountRes.count ?? 0) +
      Number(settleCountRes.count ?? 0);

    if (relatedCount > 0 && !forceDelete) {
      return NextResponse.json(
        {
          error: `${guest.display_name} đang có hóa đơn liên quan trong nhóm.`,
          hasRelatedExpenses: true,
          canForceDelete: isOwner,
        },
        { status: 409 }
      );
    }

    if (relatedCount > 0 && forceDelete && !isOwner) {
      return NextResponse.json(
        {
          error:
            "Chỉ trưởng nhóm mới có quyền xóa khách đang có hóa đơn liên quan.",
        },
        { status: 403 }
      );
    }

    if (relatedCount > 0 && forceDelete) {
      await Promise.all([
        admin
          .from("group_expense_splits")
          .delete()
          .eq("group_id", groupId)
          .eq("guest_id", guestId),
        admin
          .from("group_settlements")
          .delete()
          .eq("group_id", groupId)
          .or(`from_guest_id.eq.${guestId},to_guest_id.eq.${guestId}`),
        admin
          .from("group_expenses")
          .delete()
          .eq("group_id", groupId)
          .eq("paid_by_guest_id", guestId),
      ]);
    }

    const { error: delErr } = await admin
      .from("group_guests")
      .delete()
      .eq("id", guestId)
      .eq("group_id", groupId);

    if (delErr) {
      return NextResponse.json(
        { error: formatGroupDbError("Không thể xóa tên bạn", delErr) },
        { status: 500 }
      );
    }

    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    return NextResponse.json({ ok: true, detail });
  } catch (err) {
    console.error("[DELETE /api/groups/[id]/guests/[guestId]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xóa được tên bạn lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
