import { after, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendGroupPushTargets } from "@/lib/groups/notify";
import { createInAppNotification } from "@/lib/notifications/in-app";
import {
  loadGroupDetailPayload,
  resolvePublicMemberProfiles,
} from "@/lib/groups/server";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resolveSettlementSchema = z.object({
  status: z.enum(["confirmed", "rejected"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; settlementId: string }> }
) {
  try {
    const { id: groupId, settlementId } = await context.params;
    if (
      !uuidSchema.safeParse(groupId).success ||
      !uuidSchema.safeParse(settlementId).success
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

    const body = await request.json().catch(() => null);
    const parsed = resolveSettlementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Trạng thái xác nhận không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const [groupRes, existingRes] = await Promise.all([
      admin.from("groups").select("name").eq("id", groupId).maybeSingle(),
      admin
        .from("group_settlements")
        .select("*")
        .eq("id", settlementId)
        .eq("group_id", groupId)
        .maybeSingle(),
    ]);

    const existing = existingRes.data;
    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy yêu cầu tất toán." },
        { status: 404 }
      );
    }

    if (existing.to_user_id !== user.id) {
      return NextResponse.json(
        { error: "Chỉ người nhận tiền mới có quyền xác nhận khoản này." },
        { status: 403 }
      );
    }

    if (existing.status !== "pending") {
      return NextResponse.json(
        { error: "Khoản này đã được xử lý trước đó." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateErr } = await admin
      .from("group_settlements")
      .update({
        status: parsed.data.status,
        confirmed_at: parsed.data.status === "confirmed" ? nowIso : null,
      })
      .eq("id", settlementId)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (updateErr || !updated) {
      console.error("[PATCH /api/groups/[id]/settlements/[settlementId]] update error:", updateErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            updateErr,
            "Chưa cập nhật được xác nhận, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    if (existing.from_user_id) {
      const fromUserId = existing.from_user_id;
      const amount = Math.round(Number(existing.amount ?? 0));
      const groupName = groupRes.data?.name ?? "Nhóm chung";
      after(async () => {
        const bgAdmin = createAdminClient();
        const profiles = await resolvePublicMemberProfiles(bgAdmin, [user.id]);
        const receiverName = profiles.get(user.id)?.full_name ?? "Thành viên";
        const title =
          parsed.data.status === "confirmed"
            ? `[${groupName}] Đã chốt xong khoản tiền`
            : `[${groupName}] Chưa nhận được tiền`;
        const bodyText =
          parsed.data.status === "confirmed"
            ? `${receiverName} đã xác nhận nhận ${formatShortCompactVnd(amount)} · Đã chốt xong!`
            : `${receiverName} báo chưa nhận được khoản ${formatShortCompactVnd(amount)}`;
        await Promise.allSettled([
          createInAppNotification(bgAdmin, {
            userId: fromUserId,
            type: "group_settlement",
            title,
            body: bodyText,
            actionUrl: `/groups?open=${groupId}`,
            sendPush: false,
          }),
          sendGroupPushTargets([
            {
              userId: fromUserId,
              title,
              body: bodyText,
              url: `/groups?open=${groupId}`,
              tag: `group-settle-res-${settlementId}`,
            },
          ]),
        ]);
      });
    }

    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    return NextResponse.json({ ok: true, detail });
  } catch (err) {
    console.error("[PATCH /api/groups/[id]/settlements/[settlementId]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xác nhận được khoản tất toán, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
