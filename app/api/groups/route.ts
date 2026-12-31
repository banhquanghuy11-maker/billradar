import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildGroupDTO,
  generateUniqueInviteCode,
  normalizeGroupRole,
  resolvePublicMemberProfiles,
} from "@/lib/groups/server";
import {
  GROUP_ICON_KEYS,
  MAX_GROUP_MEMBERS,
  type GroupDTO,
  type GroupMemberDTO,
} from "@/src/lib/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên nhóm cần có ít nhất 2 ký tự.")
    .max(60, "Tên nhóm tối đa 60 ký tự."),
  description: z.preprocess(
    (val) => {
      if (typeof val !== "string") return null;
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : null;
    },
    z.string().max(160, "Mô tả ngắn tối đa 160 ký tự.").nullable()
  ),
  icon: z.enum(GROUP_ICON_KEYS).optional().default("users"),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xem danh sách nhóm." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();

    // 1. Lấy các nhóm mà user hiện tại đang là thành viên
    const { data: myMemberships, error: myMemError } = await admin
      .from("group_members")
      .select("group_id, role, joined_at")
      .eq("user_id", user.id);

    if (myMemError) {
      return NextResponse.json(
        { error: `Không thể tải danh sách nhóm: ${myMemError.message}` },
        { status: 500 }
      );
    }

    if (!myMemberships || myMemberships.length === 0) {
      return NextResponse.json({ groups: [] });
    }

    const groupIds = myMemberships.map((m) => m.group_id);
    const myRoleMap = new Map(
      myMemberships.map((m) => [m.group_id, normalizeGroupRole(m.role)])
    );

    // 2. Lấy chi tiết các nhóm & danh sách thành viên trong các nhóm user thuộc về
    const [groupsRes, allMembersRes] = await Promise.all([
      admin
        .from("groups")
        .select("*")
        .in("id", groupIds)
        .order("created_at", { ascending: false }),
      admin
        .from("group_members")
        .select("*")
        .in("group_id", groupIds)
        .order("joined_at", { ascending: true }),
    ]);

    if (groupsRes.error || allMembersRes.error) {
      return NextResponse.json(
        {
          error:
            groupsRes.error?.message ||
            allMembersRes.error?.message ||
            "Không thể tải chi tiết nhóm.",
        },
        { status: 500 }
      );
    }

    const allMembers = allMembersRes.data ?? [];
    const profileMap = await resolvePublicMemberProfiles(
      admin,
      allMembers.map((m) => m.user_id)
    );

    const membersByGroup = new Map<string, GroupMemberDTO[]>();
    for (const m of allMembers) {
      const info = profileMap.get(m.user_id);
      const list = membersByGroup.get(m.group_id) ?? [];
      list.push({
        user_id: m.user_id,
        full_name: info?.full_name ?? "Thành viên TingVí",
        avatar_url: info?.avatar_url ?? null,
        role: normalizeGroupRole(m.role),
        joined_at: m.joined_at,
        is_me: m.user_id === user.id,
      });
      membersByGroup.set(m.group_id, list);
    }

    const groups: GroupDTO[] = (groupsRes.data ?? []).map((g) => {
      const members = (membersByGroup.get(g.id) ?? []).sort((a, b) => {
        if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
        return Date.parse(a.joined_at) - Date.parse(b.joined_at);
      });

      return {
        id: g.id,
        name: g.name,
        description: g.description,
        icon: g.icon,
        invite_code: g.invite_code,
        created_by: g.created_by,
        my_role: myRoleMap.get(g.id) ?? "member",
        member_count: members.length,
        max_members: MAX_GROUP_MEMBERS,
        members,
        created_at: g.created_at,
        updated_at: g.updated_at,
      };
    });

    return NextResponse.json({ groups });
  } catch (err) {
    console.error("[GET /api/groups] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải danh sách nhóm.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tạo nhóm mới." },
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

    const parsed = createGroupSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Thông tin nhóm không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const inviteCode = await generateUniqueInviteCode(admin);

    const { data: createdGroup, error: createError } = await admin
      .from("groups")
      .insert({
        name: parsed.data.name,
        description: parsed.data.description,
        icon: parsed.data.icon,
        invite_code: inviteCode,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (createError || !createdGroup) {
      console.error("[POST /api/groups] Insert group error:", createError);
      return NextResponse.json(
        {
          error: createError?.message || "Không thể tạo nhóm mới.",
        },
        { status: 500 }
      );
    }

    const { error: memberError } = await admin.from("group_members").insert({
      group_id: createdGroup.id,
      user_id: user.id,
      role: "owner",
    });

    if (memberError) {
      // Dọn rollback nhóm vừa tạo nếu thêm owner thất bại
      await admin.from("groups").delete().eq("id", createdGroup.id);
      console.error("[POST /api/groups] Insert owner error:", memberError);
      return NextResponse.json(
        {
          error: memberError.message || "Không thể gán quyền trưởng nhóm.",
        },
        { status: 500 }
      );
    }

    const groupDto = await buildGroupDTO(admin, createdGroup.id, user.id);
    return NextResponse.json({ group: groupDto }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/groups] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tạo nhóm mới.",
      },
      { status: 500 }
    );
  }
}
