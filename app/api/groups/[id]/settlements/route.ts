import { after, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendGroupPushTargets } from "@/lib/groups/notify";
import {
  loadGroupDetailPayload,
  resolvePublicMemberProfiles,
} from "@/lib/groups/server";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSettlementSchema = z.object({
  to_user_id: uuidSchema,
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền phải lớn hơn 0.")
    .max(1_000_000_000_000),
  note: z.string().trim().max(160).nullable().optional(),
});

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
          error:
            parsed.error.issues[0]?.message ||
            "Thông tin tất toán chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    if (parsed.data.to_user_id === user.id) {
      return NextResponse.json(
        { error: "Không thể tự tất toán cho chính mình." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const [groupRes, membersRes] = await Promise.all([
      admin.from("groups").select("id, name").eq("id", groupId).maybeSingle(),
      admin
        .from("group_members")
        .select("user_id")
        .eq("group_id", groupId)
        .in("user_id", [user.id, parsed.data.to_user_id]),
    ]);

    const memberSet = new Set((membersRes.data ?? []).map((m) => m.user_id));
    if (
      !groupRes.data ||
      !memberSet.has(user.id) ||
      !memberSet.has(parsed.data.to_user_id)
    ) {
      return NextResponse.json(
        { error: "Thành viên không hợp lệ trong nhóm này." },
        { status: 403 }
      );
    }

    const amount = Math.round(parsed.data.amount);
    const { data: settlement, error: insertErr } = await admin
      .from("group_settlements")
      .insert({
        group_id: groupId,
        from_user_id: user.id,
        to_user_id: parsed.data.to_user_id,
        amount,
        status: "pending",
        note: parsed.data.note?.trim() || null,
      })
      .select("*")
      .single();

    if (insertErr || !settlement) {
      return NextResponse.json(
        { error: insertErr?.message || "Không thể gửi xác nhận đã chuyển." },
        { status: 500 }
      );
    }

    const groupName = groupRes.data.name;
    after(async () => {
      const bgAdmin = createAdminClient();
      const profiles = await resolvePublicMemberProfiles(bgAdmin, [user.id]);
      const senderName = profiles.get(user.id)?.full_name ?? "Thành viên";
      await sendGroupPushTargets([
        {
          userId: parsed.data.to_user_id,
          title: `[${groupName}] Xác nhận đã nhận tiền`,
          body: `${senderName} đã chuyển ${formatShortCompactVnd(amount)} cho bạn · Chạm để xác nhận`,
          url: `/groups?open=${groupId}`,
          tag: `group-settle-${settlement.id}`,
        },
      ]);
    });

    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    return NextResponse.json(
      { ok: true, settlement_id: settlement.id, detail },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/groups/[id]/settlements] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi gửi yêu cầu tất toán." },
      { status: 500 }
    );
  }
}
