import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildGroupDTO,
  formatGroupDbError,
  generateUniqueInviteCode,
  normalizeGroupRole,
  resolvePublicMemberProfiles,
} from "@/lib/groups/server";
import {
  buildProRequiredResponse,
  getServerUserProStatus,
} from "@/lib/pro/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  GROUP_ICON_KEYS,
  MAX_GROUP_MEMBERS,
  normalizeGroupMode,
  type GroupDTO,
  type GroupMemberDTO,
} from "@/src/lib/groups";
import {
  simplifyGroupDebts,
  toGuestParticipantId,
  toUserParticipantId,
} from "@/src/lib/group-split-engine";
import { FREE_MAX_OWNED_GROUPS } from "@/src/lib/subscription";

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
  group_mode: z.enum(["split", "fund"]).optional().default("split"),
  low_fund_threshold: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v >= 0, "Mức cảnh báo quỹ không hợp lệ.")
    .max(1_000_000_000_000)
    .optional()
    .default(500_000),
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
    const proStatus = await getServerUserProStatus(admin, user.id, user.email);

    // 1. Lấy các nhóm mà user hiện tại đang là thành viên
    const { data: myMemberships, error: myMemError } = await admin
      .from("group_members")
      .select("group_id, role, joined_at")
      .eq("user_id", user.id);

    if (myMemError) {
      console.error("[GET /api/groups] group_members error:", myMemError);
      return NextResponse.json(
        {
          error: formatGroupDbError("Không thể tải danh sách nhóm", myMemError),
        },
        { status: 500 }
      );
    }

    if (!myMemberships || myMemberships.length === 0) {
      return NextResponse.json({
        groups: [],
        owned_groups_count: 0,
        is_pro: proStatus.isPro,
      });
    }

    const ownedGroupsCount = myMemberships.filter(
      (m) => normalizeGroupRole(m.role) === "owner"
    ).length;

    const groupIds = myMemberships.map((m) => m.group_id);
    const myRoleMap = new Map(
      myMemberships.map((m) => [m.group_id, normalizeGroupRole(m.role)])
    );

    // 2. Song song tải chi tiết nhóm, thành viên thật, thành viên ảo, hóa đơn chia tiền, phân bổ & tất toán (0 N+1)
    const [
      groupsRes,
      allMembersRes,
      allGuestsRes,
      expensesRes,
      splitsRes,
      settlementsRes,
    ] = await Promise.all([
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
      admin
        .from("group_guests")
        .select("*")
        .in("group_id", groupIds)
        .order("created_at", { ascending: true }),
      admin
        .from("group_expenses")
        .select("id, group_id, paid_by, paid_by_guest_id, total_amount, entry_type")
        .in("group_id", groupIds)
        .eq("entry_type", "split_bill"),
      admin
        .from("group_expense_splits")
        .select("group_id, expense_id, user_id, guest_id, share_amount")
        .in("group_id", groupIds),
      admin
        .from("group_settlements")
        .select(
          "group_id, from_user_id, to_user_id, from_guest_id, to_guest_id, amount, status"
        )
        .in("group_id", groupIds),
    ]);

    if (groupsRes.error || allMembersRes.error) {
      const dbErr = groupsRes.error ?? allMembersRes.error;
      console.error("[GET /api/groups] detail error:", dbErr);
      return NextResponse.json(
        {
          error: formatGroupDbError("Không thể tải chi tiết nhóm", dbErr),
        },
        { status: 500 }
      );
    }

    const allMembers = allMembersRes.data ?? [];
    const allGuests = allGuestsRes.error ? [] : (allGuestsRes.data ?? []);
    const profileMap = await resolvePublicMemberProfiles(
      admin,
      allMembers.map((m) => m.user_id)
    );

    const membersByGroup = new Map<string, GroupMemberDTO[]>();
    for (const m of allMembers) {
      const info = profileMap.get(m.user_id);
      const list = membersByGroup.get(m.group_id) ?? [];
      list.push({
        participant_id: toUserParticipantId(m.user_id),
        user_id: m.user_id,
        is_guest: false,
        full_name: info?.full_name ?? "Thành viên TingVí",
        avatar_url: info?.avatar_url ?? null,
        role: normalizeGroupRole(m.role),
        joined_at: m.joined_at,
        is_me: m.user_id === user.id,
        is_pro: Boolean(info?.is_pro),
        bank_bin: info?.bank_bin ?? null,
        bank_account_no: info?.bank_account_no ?? null,
        bank_account_name: info?.bank_account_name ?? null,
      });
      membersByGroup.set(m.group_id, list);
    }

    for (const g of allGuests) {
      const list = membersByGroup.get(g.group_id) ?? [];
      list.push({
        participant_id: toGuestParticipantId(g.id),
        user_id: g.id,
        is_guest: true,
        full_name: g.display_name.trim() || "Khách",
        avatar_url: null,
        role: "member",
        joined_at: g.created_at,
        is_me: false,
        is_pro: false,
        bank_bin: null,
        bank_account_no: null,
        bank_account_name: null,
      });
      membersByGroup.set(g.group_id, list);
    }

    const expensesByGroup = new Map<
      string,
      Array<{
        id: string;
        paid_by: string;
        total_amount: number;
        entry_type: string;
      }>
    >();
    for (const e of expensesRes.data ?? []) {
      const paidByKey = e.paid_by_guest_id
        ? toGuestParticipantId(e.paid_by_guest_id)
        : e.paid_by
          ? toUserParticipantId(e.paid_by)
          : "";
      if (!paidByKey) continue;
      const list = expensesByGroup.get(e.group_id) ?? [];
      list.push({
        id: e.id,
        paid_by: paidByKey,
        total_amount: Math.round(Number(e.total_amount ?? 0)),
        entry_type: e.entry_type,
      });
      expensesByGroup.set(e.group_id, list);
    }

    const splitsByGroup = new Map<
      string,
      Array<{ expense_id: string; user_id: string; share_amount: number }>
    >();
    for (const s of splitsRes.data ?? []) {
      const partKey = s.guest_id
        ? toGuestParticipantId(s.guest_id)
        : s.user_id
          ? toUserParticipantId(s.user_id)
          : "";
      if (!partKey) continue;
      const list = splitsByGroup.get(s.group_id) ?? [];
      list.push({
        expense_id: s.expense_id,
        user_id: partKey,
        share_amount: Math.round(Number(s.share_amount ?? 0)),
      });
      splitsByGroup.set(s.group_id, list);
    }

    const settlementsByGroup = new Map<
      string,
      Array<{
        from_user_id: string;
        to_user_id: string;
        amount: number;
        status: string;
      }>
    >();
    for (const st of settlementsRes.data ?? []) {
      const fromKey = st.from_guest_id
        ? toGuestParticipantId(st.from_guest_id)
        : st.from_user_id
          ? toUserParticipantId(st.from_user_id)
          : "";
      const toKey = st.to_guest_id
        ? toGuestParticipantId(st.to_guest_id)
        : st.to_user_id
          ? toUserParticipantId(st.to_user_id)
          : "";
      if (!fromKey || !toKey) continue;
      const list = settlementsByGroup.get(st.group_id) ?? [];
      list.push({
        from_user_id: fromKey,
        to_user_id: toKey,
        amount: Math.round(Number(st.amount ?? 0)),
        status: st.status,
      });
      settlementsByGroup.set(st.group_id, list);
    }

    const myParticipantKey = toUserParticipantId(user.id);

    const groups: GroupDTO[] = (groupsRes.data ?? []).map((g) => {
      const members = (membersByGroup.get(g.id) ?? []).sort((a, b) => {
        if (a.is_guest !== b.is_guest) return a.is_guest ? 1 : -1;
        if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
        return Date.parse(a.joined_at) - Date.parse(b.joined_at);
      });

      const gSettlements = settlementsByGroup.get(g.id) ?? [];
      const debts = simplifyGroupDebts({
        memberIds: members.map((m) => m.participant_id),
        expenses: expensesByGroup.get(g.id) ?? [],
        splits: splitsByGroup.get(g.id) ?? [],
        settlements: gSettlements,
      });
      const pendingIncoming = gSettlements.filter(
        (st) => st.status === "pending" && st.to_user_id === myParticipantKey
      ).length;

      return {
        id: g.id,
        name: g.name,
        description: g.description,
        icon: g.icon,
        invite_code: g.invite_code,
        created_by: g.created_by,
        group_mode: normalizeGroupMode(g.group_mode),
        fund_balance: Math.round(Number(g.fund_balance ?? 0)),
        low_fund_threshold: Math.round(Number(g.low_fund_threshold ?? 500_000)),
        my_role: myRoleMap.get(g.id) ?? "member",
        member_count: members.length,
        max_members: MAX_GROUP_MEMBERS,
        members,
        my_net_balance: debts.balances[myParticipantKey] ?? 0,
        pending_incoming_settlements_count: pendingIncoming,
        created_at: g.created_at,
        updated_at: g.updated_at,
      };
    });

    return NextResponse.json({
      groups,
      owned_groups_count: ownedGroupsCount,
      is_pro: proStatus.isPro,
    });
  } catch (err) {
    console.error("[GET /api/groups] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được danh sách nhóm, bạn thử lại nhé."
        ),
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
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin nhóm chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Kiểm tra quyền TingVí Pro: Free tạo tối đa 1 Nhóm chung (gia nhập nhóm bạn bè luôn miễn phí)
    const proStatus = await getServerUserProStatus(admin, user.id, user.email);
    if (!proStatus.isPro) {
      const { count: ownedCount, error: countError } = await admin
        .from("group_members")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("role", "owner");

      if (countError) {
        console.error("[POST /api/groups] Count owned groups error:", countError);
        return NextResponse.json(
          {
            error: formatGroupDbError(
              "Không thể kiểm tra giới hạn nhóm hiện tại",
              countError
            ),
          },
          { status: 500 }
        );
      }

      if ((ownedCount ?? 0) >= FREE_MAX_OWNED_GROUPS) {
        return buildProRequiredResponse(
          `Gói Miễn phí tạo tối đa ${FREE_MAX_OWNED_GROUPS} Nhóm chung. Nâng cấp TingVí Pro chỉ từ 5.000đ để tạo không giới hạn nhóm!`,
          "unlimited_groups"
        );
      }
    }

    // Đảm bảo tài khoản có sẵn bản ghi profiles trước khi tạo nhóm
    const fallbackName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : null;
    await admin
      .from("profiles")
      .upsert(
        { id: user.id, full_name: fallbackName },
        { onConflict: "id", ignoreDuplicates: true }
      );

    const inviteCode = await generateUniqueInviteCode(admin);

    const { data: createdGroup, error: createError } = await admin
      .from("groups")
      .insert({
        name: parsed.data.name,
        description: parsed.data.description,
        icon: parsed.data.icon,
        group_mode: parsed.data.group_mode,
        low_fund_threshold: Math.round(parsed.data.low_fund_threshold),
        invite_code: inviteCode,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (createError || !createdGroup) {
      console.error("[POST /api/groups] Insert group error:", createError);
      return NextResponse.json(
        {
          error: formatGroupDbError("Không thể tạo nhóm mới", createError),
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
          error: formatGroupDbError(
            "Không thể gán quyền trưởng nhóm",
            memberError
          ),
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
        error: toFriendlyErrorMessage(
          err,
          "Chưa tạo được nhóm mới, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
