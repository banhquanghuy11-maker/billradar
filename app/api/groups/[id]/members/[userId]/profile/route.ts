import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  fetchAccessibleRecurringItems,
  normalizeGroupRole,
} from "@/lib/groups/server";
import { computeGamification } from "@/src/lib/gamification";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { isUserPro } from "@/src/lib/subscription";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const { id: groupId, userId: targetUserId } = await context.params;

    if (
      !uuidSchema.safeParse(groupId).success ||
      !uuidSchema.safeParse(targetUserId).success
    ) {
      return NextResponse.json(
        { error: "ID nhóm hoặc thành viên không hợp lệ." },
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
        { error: "Vui lòng đăng nhập để xem hồ sơ thành viên." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();

    // Kiểm tra quyền tuyệt đối: CẢ người xem lẫn người được xem đều phải thuộc cùng nhóm `groupId`
    const { data: memberships, error: memError } = await admin
      .from("group_members")
      .select("user_id, role, joined_at")
      .eq("group_id", groupId)
      .in("user_id", Array.from(new Set([user.id, targetUserId])));

    if (memError) {
      return NextResponse.json(
        { error: "Không thể xác minh quyền xem thành viên nhóm." },
        { status: 500 }
      );
    }

    const viewerRow = (memberships ?? []).find((m) => m.user_id === user.id);
    const targetRow = (memberships ?? []).find(
      (m) => m.user_id === targetUserId
    );

    if (!viewerRow || !targetRow) {
      return NextResponse.json(
        { error: "Bạn không có quyền xem hồ sơ của thành viên này." },
        { status: 403 }
      );
    }

    // Lấy dữ liệu tối thiểu để dựng thẻ hồ sơ công khai trong nhóm (TUYỆT ĐỐI không trả email, hạn mức ví, lịch sử hay khoản chi)
    const [
      profileRes,
      authUserRes,
      paymentsRes,
      targetItems,
      targetGroupsRes,
    ] = await Promise.all([
      admin
        .from("profiles")
        .select(
          "display_name, full_name, bio, avatar_url, cover_theme, share_bank_in_groups, bank_bin, bank_account_no, bank_account_name, plan, pro_expires_at, created_at"
        )
        .eq("id", targetUserId)
        .maybeSingle(),
      admin.auth.admin.getUserById(targetUserId),
      admin
        .from("payment_logs")
        .select("paid_at, due_date_snapshot")
        .eq("user_id", targetUserId),
      fetchAccessibleRecurringItems(admin, targetUserId).catch(() => []),
      admin
        .from("group_members")
        .select("group_id")
        .eq("user_id", targetUserId),
    ]);

    const profile = profileRes.data;
    const authUser = authUserRes.data.user;

    const metaName =
      typeof authUser?.user_metadata?.full_name === "string"
        ? authUser.user_metadata.full_name.trim()
        : typeof authUser?.user_metadata?.name === "string"
          ? authUser.user_metadata.name.trim()
          : null;

    const googleAvatar =
      typeof authUser?.user_metadata?.avatar_url === "string" &&
      authUser.user_metadata.avatar_url.trim().length > 0
        ? authUser.user_metadata.avatar_url.trim()
        : typeof authUser?.user_metadata?.picture === "string" &&
            authUser.user_metadata.picture.trim().length > 0
          ? authUser.user_metadata.picture.trim()
          : null;

    const emailHandle =
      typeof authUser?.email === "string" && authUser.email.includes("@")
        ? authUser.email.split("@")[0]
        : null;

    const displayName =
      profile?.display_name?.trim() ||
      profile?.full_name?.trim() ||
      metaName ||
      emailHandle ||
      "Thành viên TingVí";

    const avatarUrl = profile?.avatar_url?.trim() || googleAvatar || null;
    const hasBankConfig = Boolean(
      profile?.bank_bin && profile?.bank_account_no && profile?.bank_account_name
    );

    const gamification = computeGamification({
      payments: paymentsRes.data ?? [],
      items: targetItems.map((i) => ({
        item_type: i.item_type,
        status: i.status,
        next_due_date: i.next_due_date,
      })),
      groupsCount: targetGroupsRes.data?.length ?? 1,
      hasBankConfig,
    });

    const canShareBank = Boolean(profile?.share_bank_in_groups);
    const bankInfo =
      canShareBank && profile?.bank_bin && profile?.bank_account_no
        ? {
            bankId: profile.bank_bin,
            bankAccountNo: profile.bank_account_no,
            bankAccountName: profile.bank_account_name ?? "",
          }
        : null;

    const isPro = isUserPro(
      {
        plan: profile?.plan,
        pro_expires_at: profile?.pro_expires_at,
      },
      authUser?.email
    );

    return NextResponse.json({
      userId: targetUserId,
      isMe: targetUserId === user.id,
      isPro,
      displayName,
      bio: profile?.bio ?? null,
      avatarUrl,
      coverTheme: profile?.cover_theme || "emerald",
      joinedAt: authUser?.created_at || profile?.created_at || targetRow.joined_at,
      groupJoinedAt: targetRow.joined_at,
      role: normalizeGroupRole(targetRow.role),
      streak: {
        current: gamification.currentStreak,
        best: gamification.bestStreak,
        onTimeCount: gamification.onTimeCount,
      },
      stats: {
        onTimeCount: gamification.onTimeCount,
        cancelledTrialsCount: gamification.cancelledTrialsCount,
        groupsCount: gamification.groupsCount,
      },
      badges: gamification.badges,
      shareBankInGroups: canShareBank,
      bankInfo,
    });
  } catch (err) {
    console.error("[GET /api/groups/[id]/members/[userId]/profile] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được hồ sơ thành viên, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
