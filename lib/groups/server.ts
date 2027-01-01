import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, GroupRole } from "@/types/database";
import {
  calculateAmountToCollect,
  calculateDaysLeft,
  calculateMyShare,
  getRadarStatus,
} from "@/src/lib/billing-date";
import {
  generateInviteCode,
  MAX_GROUP_MEMBERS,
  normalizeGroupMode,
  type GroupContributionDTO,
  type GroupDetailPayload,
  type GroupDTO,
  type GroupExpenseDTO,
  type GroupExpenseSplitDTO,
  type GroupMemberDTO,
  type GroupSettlementDTO,
} from "@/src/lib/groups";
import {
  simplifyGroupDebts,
  toGuestParticipantId,
  toUserParticipantId,
} from "@/src/lib/group-split-engine";
import { isUserPro } from "@/src/lib/subscription";
import type { RecurringItemDTO } from "@/components/items/types";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface PublicMemberProfile {
  full_name: string;
  avatar_url: string | null;
  is_pro: boolean;
  bank_bin: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;
}

/**
 * Chuẩn hóa thông báo lỗi DB cho API Nhóm chung — tránh rò lỗi kỹ thuật thô
 * và chỉ rõ nguyên nhân nếu gặp permission denied (42501).
 */
export function formatGroupDbError(
  fallback: string,
  error: { code?: string; message?: string } | null | undefined
): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (
    error.code === "42501" ||
    msg.includes("permission denied") ||
    msg.includes("row-level security")
  ) {
    return `${fallback}: Hệ thống cơ sở dữ liệu chưa cấp đủ quyền truy cập bảng Nhóm chung. Vui lòng kiểm tra SUPABASE_SERVICE_ROLE_KEY và quyền GRANT trên Supabase.`;
  }
  return `${fallback}: ${error.message}`;
}

/**
 * Sinh mã mời 6 ký tự duy nhất chưa tồn tại trong bảng groups.
 */
export async function generateUniqueInviteCode(
  admin: AdminSupabaseClient
): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = generateInviteCode();
    const { data, error } = await admin
      .from("groups")
      .select("id")
      .eq("invite_code", candidate)
      .maybeSingle();

    if (error) {
      throw new Error(formatGroupDbError("Không thể kiểm tra mã mời", error));
    }
    if (!data) {
      return candidate;
    }
  }
  throw new Error("Không thể tạo mã mời mới lúc này. Vui lòng thử lại.");
}

/**
 * Lấy thông tin hiển thị công khai trong nhóm (chỉ tên hiển thị & avatar) bằng Service Role Client.
 * Tuyệt đối KHÔNG trả về email, số điện thoại hay thông tin nhạy cảm khác.
 */
export async function resolvePublicMemberProfiles(
  admin: AdminSupabaseClient,
  userIds: string[]
): Promise<Map<string, PublicMemberProfile>> {
  const uniqueIds = Array.from(new Set(userIds));
  const map = new Map<string, PublicMemberProfile>();
  if (uniqueIds.length === 0) return map;

  const { data: profileRows } = await admin
    .from("profiles")
    .select(
      "id, display_name, full_name, avatar_url, plan, pro_expires_at, bank_bin, bank_account_no, bank_account_name"
    )
    .in("id", uniqueIds);

  const profileMap = new Map(
    (profileRows ?? []).map((p) => [
      p.id,
      {
        name: p.display_name?.trim() || p.full_name?.trim() || null,
        avatar_url: p.avatar_url?.trim() || null,
        plan: p.plan,
        pro_expires_at: p.pro_expires_at,
        bank_bin: p.bank_bin?.trim() || null,
        bank_account_no: p.bank_account_no?.trim() || null,
        bank_account_name: p.bank_account_name?.trim() || null,
      },
    ])
  );

  // Tải tên/avatar dự phòng từ Supabase Auth cho danh sách nhỏ thành viên trong nhóm
  const authResults = await Promise.all(
    uniqueIds.map(async (uid) => {
      const dbProfile = profileMap.get(uid);
      try {
        const { data } = await admin.auth.admin.getUserById(uid);
        const u = data.user;
        const metaName =
          typeof u?.user_metadata?.full_name === "string"
            ? u.user_metadata.full_name.trim()
            : typeof u?.user_metadata?.name === "string"
              ? u.user_metadata.name.trim()
              : null;

        const googleAvatarUrl =
          typeof u?.user_metadata?.avatar_url === "string" &&
          u.user_metadata.avatar_url.trim().length > 0
            ? u.user_metadata.avatar_url.trim()
            : typeof u?.user_metadata?.picture === "string" &&
                u.user_metadata.picture.trim().length > 0
              ? u.user_metadata.picture.trim()
              : null;

        const emailHandle =
          typeof u?.email === "string" && u.email.includes("@")
            ? u.email.split("@")[0]
            : null;

        const fullName =
          dbProfile?.name ||
          metaName ||
          emailHandle ||
          "Thành viên TingVí";

        const isPro = isUserPro(
          {
            plan: dbProfile?.plan,
            pro_expires_at: dbProfile?.pro_expires_at,
          },
          u?.email
        );

        return {
          uid,
          full_name: fullName,
          avatar_url: dbProfile?.avatar_url || googleAvatarUrl,
          is_pro: isPro,
          bank_bin: dbProfile?.bank_bin ?? null,
          bank_account_no: dbProfile?.bank_account_no ?? null,
          bank_account_name: dbProfile?.bank_account_name ?? null,
        };
      } catch {
        return {
          uid,
          full_name: dbProfile?.name || "Thành viên TingVí",
          avatar_url: dbProfile?.avatar_url || null,
          is_pro: isUserPro({
            plan: dbProfile?.plan,
            pro_expires_at: dbProfile?.pro_expires_at,
          }),
          bank_bin: dbProfile?.bank_bin ?? null,
          bank_account_no: dbProfile?.bank_account_no ?? null,
          bank_account_name: dbProfile?.bank_account_name ?? null,
        };
      }
    })
  );

  for (const row of authResults) {
    map.set(row.uid, {
      full_name: row.full_name,
      avatar_url: row.avatar_url,
      is_pro: row.is_pro,
      bank_bin: row.bank_bin,
      bank_account_no: row.bank_account_no,
      bank_account_name: row.bank_account_name,
    });
  }

  return map;
}

export function normalizeGroupRole(role: string | null | undefined): GroupRole {
  return role === "owner" ? "owner" : "member";
}

/**
 * Xây dựng DTO chi tiết đầy đủ cho 1 nhóm sau khi đã xác minh user hiện tại là thành viên.
 */
export async function buildGroupDTO(
  admin: AdminSupabaseClient,
  groupId: string,
  currentUserId: string
): Promise<GroupDTO | null> {
  const [groupRes, membersRes, guestsRes] = await Promise.all([
    admin.from("groups").select("*").eq("id", groupId).maybeSingle(),
    admin
      .from("group_members")
      .select("*")
      .eq("group_id", groupId)
      .order("joined_at", { ascending: true }),
    admin
      .from("group_guests")
      .select("*")
      .eq("group_id", groupId)
      .order("created_at", { ascending: true }),
  ]);

  if (groupRes.error || !groupRes.data) return null;
  if (membersRes.error) {
    throw new Error(
      `Không thể tải thành viên nhóm: ${membersRes.error.message}`
    );
  }

  const group = groupRes.data;
  const rawMembers = membersRes.data ?? [];
  const rawGuests = guestsRes.error ? [] : (guestsRes.data ?? []);
  const myMembership = rawMembers.find((m) => m.user_id === currentUserId);
  if (!myMembership) return null;

  const profileMap = await resolvePublicMemberProfiles(
    admin,
    rawMembers.map((m) => m.user_id)
  );

  const realMembers: GroupMemberDTO[] = rawMembers
    .map((m) => {
      const info = profileMap.get(m.user_id);
      return {
        participant_id: toUserParticipantId(m.user_id),
        user_id: m.user_id,
        is_guest: false,
        full_name: info?.full_name ?? "Thành viên TingVí",
        avatar_url: info?.avatar_url ?? null,
        role: normalizeGroupRole(m.role),
        joined_at: m.joined_at,
        is_me: m.user_id === currentUserId,
        is_pro: Boolean(info?.is_pro),
        bank_bin: info?.bank_bin ?? null,
        bank_account_no: info?.bank_account_no ?? null,
        bank_account_name: info?.bank_account_name ?? null,
      };
    })
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
      return Date.parse(a.joined_at) - Date.parse(b.joined_at);
    });

  const guestMembers: GroupMemberDTO[] = rawGuests.map((g) => ({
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
  }));

  const members = [...realMembers, ...guestMembers];

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    icon: group.icon,
    invite_code: group.invite_code,
    created_by: group.created_by,
    group_mode: normalizeGroupMode(group.group_mode),
    fund_balance: Math.round(Number(group.fund_balance ?? 0)),
    low_fund_threshold: Math.round(Number(group.low_fund_threshold ?? 500_000)),
    my_role: normalizeGroupRole(myMembership.role),
    member_count: members.length,
    max_members: MAX_GROUP_MEMBERS,
    members,
    created_at: group.created_at,
    updated_at: group.updated_at,
  };
}

/**
 * Tải trọn bộ chi tiết nhóm gồm thông tin nhóm, danh sách hoạt động,
 * bảng cấn trừ nợ tối giản và các khoản tất toán đang chờ / đã chốt.
 */
export async function loadGroupDetailPayload(
  admin: AdminSupabaseClient,
  groupId: string,
  currentUserId: string
): Promise<GroupDetailPayload | null> {
  const [groupDto, expensesRes, splitsRes, settlementsRes] = await Promise.all([
    buildGroupDTO(admin, groupId, currentUserId),
    admin
      .from("group_expenses")
      .select("*")
      .eq("group_id", groupId)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("group_expense_splits")
      .select("*")
      .eq("group_id", groupId)
      .limit(1000),
    admin
      .from("group_settlements")
      .select("*")
      .eq("group_id", groupId)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (!groupDto) return null;

  const splitsByExpense = new Map<string, GroupExpenseSplitDTO[]>();
  const rawSplits = splitsRes.data ?? [];
  const normalizedSplitsForEngine: Array<{
    expense_id: string;
    user_id: string;
    share_amount: number;
  }> = [];

  for (const s of rawSplits) {
    const participantKey = s.guest_id
      ? toGuestParticipantId(s.guest_id)
      : s.user_id
        ? toUserParticipantId(s.user_id)
        : "";
    if (!participantKey) continue;
    const shareAmt = Math.round(Number(s.share_amount ?? 0));
    const list = splitsByExpense.get(s.expense_id) ?? [];
    list.push({
      id: s.id,
      expense_id: s.expense_id,
      user_id: participantKey,
      share_amount: shareAmt,
      is_settled: Boolean(s.is_settled),
    });
    splitsByExpense.set(s.expense_id, list);
    normalizedSplitsForEngine.push({
      expense_id: s.expense_id,
      user_id: participantKey,
      share_amount: shareAmt,
    });
  }

  const expenses: GroupExpenseDTO[] = (expensesRes.data ?? [])
    .map((e) => {
      const paidByKey = e.paid_by_guest_id
        ? toGuestParticipantId(e.paid_by_guest_id)
        : e.paid_by
          ? toUserParticipantId(e.paid_by)
          : "";
      return {
        id: e.id,
        group_id: e.group_id,
        paid_by: paidByKey,
        entry_type: (
          e.entry_type === "fund_deposit" || e.entry_type === "fund_spend"
            ? e.entry_type
            : "split_bill"
        ) as GroupExpenseDTO["entry_type"],
        title: e.title,
        category: e.category || "food",
        total_amount: Math.round(Number(e.total_amount ?? 0)),
        split_method: (e.split_method === "custom" ? "custom" : "equal") as
          | "equal"
          | "custom",
        note: e.note ?? null,
        expense_date: e.expense_date,
        created_at: e.created_at,
        splits: splitsByExpense.get(e.id) ?? [],
      };
    })
    .filter((e) => Boolean(e.paid_by));

  const settlements: GroupSettlementDTO[] = (settlementsRes.data ?? [])
    .map((st) => {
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
      return {
        id: st.id,
        group_id: st.group_id,
        from_user_id: fromKey,
        to_user_id: toKey,
        amount: Math.round(Number(st.amount ?? 0)),
        status: (
          st.status === "confirmed" || st.status === "rejected"
            ? st.status
            : "pending"
        ) as GroupSettlementDTO["status"],
        note: st.note ?? null,
        confirmed_at: st.confirmed_at ?? null,
        created_at: st.created_at,
      };
    })
    .filter((st) => Boolean(st.from_user_id && st.to_user_id));

  const myParticipantKey = toUserParticipantId(currentUserId);

  const simplifiedDebts = simplifyGroupDebts({
    memberIds: groupDto.members.map((m) => m.participant_id),
    expenses,
    splits: normalizedSplitsForEngine,
    settlements,
  });

  const pendingIncoming = settlements.filter(
    (st) => st.status === "pending" && st.to_user_id === myParticipantKey
  ).length;

  return {
    group: {
      ...groupDto,
      my_net_balance: simplifiedDebts.balances[myParticipantKey] ?? 0,
      pending_incoming_settlements_count: pendingIncoming,
    },
    expenses,
    simplifiedDebts,
    settlements,
  };
}

/**
 * Giải tán nhóm an toàn: tách các khoản chi gắn với nhóm (không xóa khoản chi cá nhân),
 * xóa đóng góp, thành viên và bản ghi nhóm.
 */
export async function dissolveGroupSafely(
  admin: AdminSupabaseClient,
  groupId: string
): Promise<void> {
  // Gỡ liên kết group_id khỏi recurring_items để bảo toàn dữ liệu khoản chi
  const { error: unlinkError } = await admin
    .from("recurring_items")
    .update({ group_id: null })
    .eq("group_id", groupId);
  if (unlinkError) {
    throw new Error(
      `Không thể gỡ liên kết khoản chi nhóm: ${unlinkError.message}`
    );
  }

  const { error: contribError } = await admin
    .from("group_item_contributions")
    .delete()
    .eq("group_id", groupId);
  if (contribError) {
    throw new Error(
      `Không thể xóa lịch sử đóng góp nhóm: ${contribError.message}`
    );
  }

  const { error: membersError } = await admin
    .from("group_members")
    .delete()
    .eq("group_id", groupId);
  if (membersError) {
    throw new Error(
      `Không thể xóa danh sách thành viên: ${membersError.message}`
    );
  }

  const { error: groupError } = await admin
    .from("groups")
    .delete()
    .eq("id", groupId);
  if (groupError) {
    throw new Error(`Không thể giải tán nhóm: ${groupError.message}`);
  }
}

/**
 * Lấy danh sách ID các nhóm mà người dùng đang tham gia.
 */
export async function getUserGroupIds(
  admin: AdminSupabaseClient,
  userId: string
): Promise<string[]> {
  const { data, error } = await admin
    .from("group_members")
    .select("group_id")
    .eq("user_id", userId);

  if (error || !data) return [];
  return data.map((row) => row.group_id);
}

/**
 * Kiểm tra người dùng hiện tại có thuộc nhóm groupId hay không.
 */
export async function isUserInGroup(
  admin: AdminSupabaseClient,
  groupId: string,
  userId: string
): Promise<boolean> {
  const { data } = await admin
    .from("group_members")
    .select("id")
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .maybeSingle();

  return Boolean(data);
}

type RecurringItemRow =
  Database["public"]["Tables"]["recurring_items"]["Row"];

/**
 * Kiểm tra người dùng có quyền xem/thao tác trên khoản chi hay không:
 * - Là người tạo (user_id === userId) HOẶC là thành viên của nhóm item.group_id.
 */
export async function canUserAccessItem(
  admin: AdminSupabaseClient,
  item: Pick<RecurringItemRow, "user_id" | "group_id">,
  userId: string
): Promise<boolean> {
  if (item.user_id === userId) return true;
  if (!item.group_id) return false;
  return await isUserInGroup(admin, item.group_id, userId);
}

/**
 * Lấy toàn bộ khoản chi thuộc phạm vi người dùng (cá nhân + tất cả nhóm đang tham gia).
 */
export async function fetchAccessibleRecurringItems(
  admin: AdminSupabaseClient,
  userId: string,
  filters?: {
    status?: Database["public"]["Enums"]["item_status"];
    item_type?: Database["public"]["Enums"]["item_type"];
  }
): Promise<RecurringItemRow[]> {
  const myGroupIds = await getUserGroupIds(admin, userId);

  let query = admin
    .from("recurring_items")
    .select("*")
    .order("next_due_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (myGroupIds.length > 0) {
    query = query.or(
      `user_id.eq.${userId},group_id.in.(${myGroupIds.join(",")})`
    );
  } else {
    query = query.eq("user_id", userId);
  }

  if (filters?.status) {
    query = query.eq("status", filters.status);
  }
  if (filters?.item_type) {
    query = query.eq("item_type", filters.item_type);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Không thể tải danh sách khoản chi: ${error.message}`);
  }
  return data ?? [];
}

/**
 * Bổ sung thông tin tính ngày, phần chia, tên/icon nhóm và danh sách thành viên đã tích "Tôi đã đóng"
 * cho kỳ đến hạn hiện tại của từng khoản chi.
 */
export async function enrichRecurringItems(
  admin: AdminSupabaseClient,
  rows: RecurringItemRow[],
  currentUserId: string
): Promise<RecurringItemDTO[]> {
  if (rows.length === 0) return [];

  const groupIds = Array.from(
    new Set(
      rows
        .map((r) => r.group_id)
        .filter((gid): gid is string => typeof gid === "string" && gid.length > 0)
    )
  );

  const groupMetaMap = new Map<
    string,
    { name: string; icon: string; member_count: number }
  >();
  const contribByItemDue = new Map<string, GroupContributionDTO[]>();

  if (groupIds.length > 0) {
    const groupItemIds = rows
      .filter((r) => Boolean(r.group_id))
      .map((r) => r.id);

    const [groupsRes, membersRes, contribsRes] = await Promise.all([
      admin.from("groups").select("id, name, icon").in("id", groupIds),
      admin.from("group_members").select("group_id, user_id").in("group_id", groupIds),
      groupItemIds.length > 0
        ? admin
            .from("group_item_contributions")
            .select("item_id, user_id, due_date, amount, paid_at")
            .in("item_id", groupItemIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const memberCountByGroup = new Map<string, number>();
    for (const m of membersRes.data ?? []) {
      memberCountByGroup.set(
        m.group_id,
        (memberCountByGroup.get(m.group_id) ?? 0) + 1
      );
    }

    for (const g of groupsRes.data ?? []) {
      groupMetaMap.set(g.id, {
        name: g.name,
        icon: g.icon,
        member_count: memberCountByGroup.get(g.id) ?? 1,
      });
    }

    const contribRows = contribsRes.data ?? [];
    const contribUserIds = Array.from(
      new Set(contribRows.map((c) => c.user_id))
    );
    const profileMap = await resolvePublicMemberProfiles(admin, contribUserIds);

    for (const c of contribRows) {
      const key = `${c.item_id}:${c.due_date}`;
      const profile = profileMap.get(c.user_id);
      const list = contribByItemDue.get(key) ?? [];
      list.push({
        user_id: c.user_id,
        full_name: profile?.full_name ?? "Thành viên TingVí",
        avatar_url: profile?.avatar_url ?? null,
        amount: Number(c.amount),
        paid_at: c.paid_at,
      });
      contribByItemDue.set(key, list);
    }
  }

  return rows.map((item) => {
    const amount = Number(item.amount);
    const daysLeft = calculateDaysLeft(item.next_due_date);
    const myShare = calculateMyShare(amount, item.split_count);
    const amountToCollect = calculateAmountToCollect(amount, item.split_count);
    const groupMeta = item.group_id ? groupMetaMap.get(item.group_id) : null;
    const contributions = item.group_id
      ? (contribByItemDue.get(`${item.id}:${item.next_due_date}`) ?? [])
      : [];

    return {
      ...item,
      amount,
      last_paid_amount:
        item.last_paid_amount !== null && item.last_paid_amount !== undefined
          ? Number(item.last_paid_amount)
          : null,
      sinking_saved_amount: Number(item.sinking_saved_amount ?? 0),
      group_id: item.group_id ?? null,
      group_name: groupMeta?.name ?? null,
      group_icon: groupMeta?.icon ?? null,
      group_member_count: groupMeta?.member_count ?? 0,
      group_contributions: contributions,
      my_contributed: contributions.some((c) => c.user_id === currentUserId),
      is_owner: item.user_id === currentUserId,
      days_left: daysLeft,
      radar_status: getRadarStatus(daysLeft),
      my_share: myShare,
      amount_to_collect: amountToCollect,
    };
  });
}

/**
 * Xử lý an toàn tất cả nhóm của 1 user trước khi xóa tài khoản vĩnh viễn:
 * - Với nhóm user đang làm owner: chuyển quyền owner cho thành viên gia nhập sớm nhất còn lại;
 *   nếu không còn thành viên nào thì giải tán luôn nhóm đó.
 * - Xóa sạch tư cách thành viên và bản ghi đóng góp của user đó.
 */
export async function transferOrDissolveOwnedGroupsForUser(
  admin: AdminSupabaseClient,
  userId: string
): Promise<void> {
  const { data: memberships, error: memError } = await admin
    .from("group_members")
    .select("id, group_id, role")
    .eq("user_id", userId);

  if (memError) {
    throw new Error(
      `Không thể kiểm tra nhóm của tài khoản: ${memError.message}`
    );
  }

  for (const membership of memberships ?? []) {
    if (membership.role === "owner") {
      const { data: allMembers } = await admin
        .from("group_members")
        .select("id, user_id, joined_at")
        .eq("group_id", membership.group_id)
        .order("joined_at", { ascending: true });

      const remaining = (allMembers ?? []).filter((m) => m.user_id !== userId);

      if (remaining.length === 0) {
        await dissolveGroupSafely(admin, membership.group_id);
      } else {
        const nextOwner = remaining[0];
        await admin
          .from("group_members")
          .update({ role: "owner" })
          .eq("id", nextOwner.id);
        await admin
          .from("groups")
          .update({
            created_by: nextOwner.user_id,
            updated_at: new Date().toISOString(),
          })
          .eq("id", membership.group_id);
        await admin.from("group_members").delete().eq("id", membership.id);
      }
    } else {
      await admin.from("group_members").delete().eq("id", membership.id);
    }
  }

  // Dọn thêm nhóm nào còn trỏ created_by tới userId (phòng trường hợp dữ liệu lệch)
  const { data: orphanGroups } = await admin
    .from("groups")
    .select("id")
    .eq("created_by", userId);
  for (const g of orphanGroups ?? []) {
    const { data: members } = await admin
      .from("group_members")
      .select("user_id")
      .eq("group_id", g.id)
      .order("joined_at", { ascending: true });
    if (!members || members.length === 0) {
      await dissolveGroupSafely(admin, g.id);
    } else {
      await admin
        .from("groups")
        .update({ created_by: members[0].user_id })
        .eq("id", g.id);
    }
  }

  // Dọn sạch các bản ghi đóng góp của user
  await admin
    .from("group_item_contributions")
    .delete()
    .eq("user_id", userId);
}
