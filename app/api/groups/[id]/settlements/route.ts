import { after, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendGroupPushTargets } from "@/lib/groups/notify";
import {
  loadGroupDetailPayload,
  resolvePublicMemberProfiles,
} from "@/lib/groups/server";
import {
  normalizeParticipantId,
  parseParticipantId,
  toGuestParticipantId,
  toUserParticipantId,
} from "@/src/lib/group-split-engine";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const participantIdSchema = z
  .string()
  .trim()
  .refine((val) => {
    const parsed = parseParticipantId(val);
    return Boolean(parsed && uuidSchema.safeParse(parsed.rawId).success);
  }, "Mã thành viên không hợp lệ.");

const createSettlementSchema = z
  .object({
    from_participant_id: participantIdSchema.optional(),
    to_participant_id: participantIdSchema.optional(),
    to_user_id: participantIdSchema.optional(),
    amount: z.coerce
      .number()
      .refine((v) => Number.isFinite(v) && v > 0, "Số tiền phải lớn hơn 0.")
      .max(1_000_000_000_000),
    note: z.string().trim().max(160).nullable().optional(),
  })
  .refine(
    (d) => Boolean(d.to_participant_id || d.to_user_id),
    "Thiếu người nhận tiền."
  );

export async function POST(
  request: Request,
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
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = createSettlementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin tất toán chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const myParticipantId = toUserParticipantId(user.id);
    const fromKey = parsed.data.from_participant_id
      ? normalizeParticipantId(parsed.data.from_participant_id)
      : myParticipantId;
    const toKey = normalizeParticipantId(
      parsed.data.to_participant_id ?? parsed.data.to_user_id!
    );

    if (fromKey === toKey) {
      return NextResponse.json(
        { error: "Không thể tự tất toán cho chính mình." },
        { status: 400 }
      );
    }

    const fromParsed = parseParticipantId(fromKey)!;
    const toParsed = parseParticipantId(toKey)!;
    const involvesGuest =
      fromParsed.kind === "guest" || toParsed.kind === "guest";

    // Nếu cả 2 là thành viên thật, chỉ cho phép chính người trả gửi yêu cầu chờ xác nhận 2 chiều
    if (!involvesGuest && fromKey !== myParticipantId) {
      return NextResponse.json(
        { error: "Chỉ người chuyển tiền mới có thể gửi báo đã chuyển." },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const [groupRes, membersRes, guestsRes] = await Promise.all([
      admin.from("groups").select("id, name").eq("id", groupId).maybeSingle(),
      admin.from("group_members").select("user_id").eq("group_id", groupId),
      admin.from("group_guests").select("id").eq("group_id", groupId),
    ]);

    const realUserSet = new Set((membersRes.data ?? []).map((m) => m.user_id));
    if (!groupRes.data || !realUserSet.has(user.id)) {
      return NextResponse.json(
        { error: "Bạn không thuộc nhóm này." },
        { status: 403 }
      );
    }

    const validSet = new Set<string>([
      ...Array.from(realUserSet).map(toUserParticipantId),
      ...(guestsRes.error ? [] : (guestsRes.data ?? [])).map((g) =>
        toGuestParticipantId(g.id)
      ),
    ]);

    if (!validSet.has(fromKey) || !validSet.has(toKey)) {
      return NextResponse.json(
        { error: "Thành viên không hợp lệ trong nhóm này." },
        { status: 403 }
      );
    }

    const amount = Math.round(parsed.data.amount);
    const nowIso = new Date().toISOString();

    // Khoản liên quan thành viên ảo -> chốt ngay 1 chạm `status = 'confirmed'`
    const initialStatus = involvesGuest ? "confirmed" : "pending";

    const { data: settlement, error: insertErr } = await admin
      .from("group_settlements")
      .insert({
        group_id: groupId,
        from_user_id: fromParsed.kind === "user" ? fromParsed.rawId : null,
        from_guest_id: fromParsed.kind === "guest" ? fromParsed.rawId : null,
        to_user_id: toParsed.kind === "user" ? toParsed.rawId : null,
        to_guest_id: toParsed.kind === "guest" ? toParsed.rawId : null,
        amount,
        status: initialStatus,
        confirmed_at: involvesGuest ? nowIso : null,
        note: parsed.data.note?.trim() || null,
      })
      .select("*")
      .single();

    if (insertErr || !settlement) {
      console.error("[POST /api/groups/[id]/settlements] insert error:", insertErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            insertErr,
            "Chưa ghi nhận được tất toán, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    // Chỉ gửi Web Push xác nhận 2 chiều khi cả 2 là thành viên thật
    if (!involvesGuest && toParsed.kind === "user") {
      const groupName = groupRes.data.name;
      after(async () => {
        const bgAdmin = createAdminClient();
        const profiles = await resolvePublicMemberProfiles(bgAdmin, [user.id]);
        const senderName = profiles.get(user.id)?.full_name ?? "Thành viên";
        await sendGroupPushTargets([
          {
            userId: toParsed.rawId,
            title: `[${groupName}] Xác nhận đã nhận tiền`,
            body: `${senderName} đã chuyển ${formatShortCompactVnd(amount)} cho bạn · Chạm để xác nhận`,
            url: `/groups?open=${groupId}`,
            tag: `group-settle-${settlement.id}`,
          },
        ]);
      });
    }

    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    return NextResponse.json(
      {
        ok: true,
        settlement_id: settlement.id,
        autoConfirmed: involvesGuest,
        detail,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/groups/[id]/settlements] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa gửi được yêu cầu tất toán, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
