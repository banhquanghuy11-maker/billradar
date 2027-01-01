import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildGroupDTO,
  dissolveGroupSafely,
  formatGroupDbError,
  generateUniqueInviteCode,
  loadGroupDetailPayload,
} from "@/lib/groups/server";
import { GROUP_ICON_KEYS } from "@/src/lib/groups";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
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
    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    if (!detail) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm hoặc bạn không thuộc nhóm này." },
        { status: 404 }
      );
    }

    return NextResponse.json(detail);
  } catch (err) {
    console.error("[GET /api/groups/[id]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được chi tiết nhóm, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}

const updateGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên nhóm cần có ít nhất 2 ký tự.")
    .max(60, "Tên nhóm tối đa 60 ký tự.")
    .optional(),
  description: z
    .preprocess(
      (val) => {
        if (val === undefined) return undefined;
        if (val === null || typeof val !== "string") return null;
        const trimmed = val.trim();
        return trimmed.length > 0 ? trimmed : null;
      },
      z.string().max(160, "Mô tả ngắn tối đa 160 ký tự.").nullable().optional()
    )
    .optional(),
  icon: z.enum(GROUP_ICON_KEYS).optional(),
  group_mode: z.enum(["split", "fund"]).optional(),
  low_fund_threshold: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v >= 0, "Mức cảnh báo quỹ không hợp lệ.")
    .max(1_000_000_000_000)
    .optional(),
  regenerateCode: z.boolean().optional(),
});

export async function PATCH(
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
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = updateGroupSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin cập nhật chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: membership, error: memError } = await admin
      .from("group_members")
      .select("role")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memError) {
      return NextResponse.json(
        {
          error: formatGroupDbError("Không thể kiểm tra quyền nhóm", memError),
        },
        { status: 500 }
      );
    }

    if (!membership) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm hoặc bạn không thuộc nhóm này." },
        { status: 404 }
      );
    }

    if (membership.role !== "owner") {
      return NextResponse.json(
        { error: "Chỉ trưởng nhóm mới có quyền chỉnh sửa hoặc đổi mã mời." },
        { status: 403 }
      );
    }

    const updatePayload: Database["public"]["Tables"]["groups"]["Update"] = {
      updated_at: new Date().toISOString(),
    };

    if (parsed.data.name !== undefined) {
      updatePayload.name = parsed.data.name;
    }
    if (parsed.data.description !== undefined) {
      updatePayload.description = parsed.data.description;
    }
    if (parsed.data.icon !== undefined) {
      updatePayload.icon = parsed.data.icon;
    }
    if (parsed.data.group_mode !== undefined) {
      updatePayload.group_mode = parsed.data.group_mode;
    }
    if (parsed.data.low_fund_threshold !== undefined) {
      updatePayload.low_fund_threshold = Math.round(
        parsed.data.low_fund_threshold
      );
    }
    if (parsed.data.regenerateCode) {
      updatePayload.invite_code = await generateUniqueInviteCode(admin);
    }

    const { error: updateError } = await admin
      .from("groups")
      .update(updatePayload)
      .eq("id", groupId);

    if (updateError) {
      return NextResponse.json(
        { error: formatGroupDbError("Không thể cập nhật nhóm", updateError) },
        { status: 500 }
      );
    }

    const groupDto = await buildGroupDTO(admin, groupId, user.id);
    return NextResponse.json({ group: groupDto });
  } catch (err) {
    console.error("[PATCH /api/groups/[id]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa cập nhật được nhóm, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const { data: membership, error: memError } = await admin
      .from("group_members")
      .select("role")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memError) {
      return NextResponse.json(
        {
          error: formatGroupDbError("Không thể kiểm tra quyền nhóm", memError),
        },
        { status: 500 }
      );
    }

    if (!membership) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm hoặc bạn không thuộc nhóm này." },
        { status: 404 }
      );
    }

    if (membership.role !== "owner") {
      return NextResponse.json(
        { error: "Chỉ trưởng nhóm mới có quyền giải tán nhóm." },
        { status: 403 }
      );
    }

    await dissolveGroupSafely(admin, groupId);

    return NextResponse.json({
      ok: true,
      message: "Đã giải tán nhóm thành công.",
    });
  } catch (err) {
    console.error("[DELETE /api/groups/[id]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa giải tán được nhóm, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
