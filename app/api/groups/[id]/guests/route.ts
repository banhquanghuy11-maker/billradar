import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  formatGroupDbError,
  loadGroupDetailPayload,
} from "@/lib/groups/server";
import { MAX_GROUP_MEMBERS } from "@/src/lib/groups";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createGuestSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên bạn bè.")
    .max(40, "Tên tối đa 40 ký tự."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: groupId } = await context.params;
    if (!uuidSchema.safeParse(groupId).success) {
      return NextResponse.json(
        { error: "Mã nhóm không hợp lệ." },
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
    const parsed = createGuestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Tên bạn chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const [membersRes, guestsRes] = await Promise.all([
      admin
        .from("group_members")
        .select("user_id")
        .eq("group_id", groupId),
      admin
        .from("group_guests")
        .select("id, display_name")
        .eq("group_id", groupId),
    ]);

    const realMembers = membersRes.data ?? [];
    if (!realMembers.some((m) => m.user_id === user.id)) {
      return NextResponse.json(
        { error: "Bạn không thuộc nhóm này." },
        { status: 403 }
      );
    }

    if (guestsRes.error) {
      return NextResponse.json(
        {
          error: formatGroupDbError(
            "Chưa thể thêm tên bạn lúc này. Vui lòng thử lại sau.",
            guestsRes.error
          ),
        },
        { status: 500 }
      );
    }

    const existingGuests = guestsRes.data ?? [];
    if (realMembers.length + existingGuests.length >= MAX_GROUP_MEMBERS) {
      return NextResponse.json(
        {
          error: `Mỗi nhóm hỗ trợ tối đa ${MAX_GROUP_MEMBERS} người (gồm cả khách).`,
        },
        { status: 400 }
      );
    }

    const { data: created, error: insertErr } = await admin
      .from("group_guests")
      .insert({
        group_id: groupId,
        display_name: parsed.data.display_name,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (insertErr || !created) {
      return NextResponse.json(
        {
          error: formatGroupDbError("Không thể thêm tên bạn", insertErr),
        },
        { status: 500 }
      );
    }

    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    return NextResponse.json({ ok: true, guest: created, detail }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/groups/[id]/guests] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa thêm được tên bạn lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
