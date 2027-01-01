import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { isAdminEmail, parseAdminEmails, requireAdmin } from "@/lib/auth/admin";
import { getEmailAppUrl } from "@/lib/app-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEmailConfigured } from "@/lib/notifications/email";
import { isWebPushConfigured } from "@/lib/notifications/push";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { isAdminActionSecretConfigured } from "@/src/lib/admin-action-token";
import {
  normalizeFinancialGoal,
  normalizeUserPersona,
} from "@/src/lib/persona-config";
import { resolveOrderPlan } from "@/src/lib/pro-plans";
import type { FinancialGoal, UserPersona } from "@/types/database";
import {
  isUserPro,
  normalizeProOrderStatus,
} from "@/src/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function listAllAuthUsers(): Promise<User[]> {
  const admin = createAdminClient();
  const allUsers: User[] = [];
  let page = 1;
  const perPage = 1000;

  while (page <= 20) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) {
      throw new Error(`Không thể tải danh sách người dùng: ${error.message}`);
    }
    const batch = data.users ?? [];
    allUsers.push(...batch);
    if (batch.length < perPage) break;
    page += 1;
  }

  return allUsers;
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.status === 401
            ? "Vui lòng đăng nhập."
            : "Bạn không có quyền truy cập khu vực Quản trị.",
      },
      { status: auth.status }
    );
  }

  try {
    const admin = createAdminClient();
    const sevenDaysAgoIso = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    const [
      authUsers,
      profilesRes,
      itemsRes,
      pushSubsRes,
      logs7dRes,
      recentLogsRes,
      groupsRes,
      groupMembersRes,
      proOrdersRes,
      proVouchersRes,
      announcementsRes,
      referralsRes,
      txRes,
      rewardRedemptionsRes,
      pendingPayoutsRes,
    ] = await Promise.all([
      listAllAuthUsers(),
      admin
        .from("profiles")
        .select(
          "id, display_name, full_name, avatar_url, monthly_budget_limit, bank_bin, bank_account_no, bank_account_name, email_notifications, push_notifications, plan, pro_expires_at, ting_coins, streak_freezes, referral_code, mascot_affection, user_persona, financial_goal, created_at"
        ),
      admin
        .from("recurring_items")
        .select("id, user_id, name, item_type, status"),
      admin.from("push_subscriptions").select("id, user_id"),
      admin
        .from("notification_logs")
        .select("id, status")
        .gte("sent_at", sevenDaysAgoIso),
      admin
        .from("notification_logs")
        .select(
          "id, item_id, user_id, due_date_snapshot, channel, days_before, status, sent_at"
        )
        .order("sent_at", { ascending: false })
        .limit(50),
      admin.from("groups").select("id, group_mode"),
      admin.from("group_members").select("id, group_id"),
      admin
        .from("pro_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("pro_vouchers")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      admin
        .from("app_announcements")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      admin.from("referrals").select("referrer_id"),
      admin.from("transactions").select("user_id"),
      admin
        .from("reward_redemptions")
        .select("id, reward_code, points_spent"),
      admin
        .from("reward_payout_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
    ]);

    const dbHealthy =
      !profilesRes.error &&
      !itemsRes.error &&
      !pushSubsRes.error &&
      !recentLogsRes.error;

    const profiles = profilesRes.data ?? [];
    const items = itemsRes.data ?? [];
    const pushSubs = pushSubsRes.data ?? [];
    const logs7d = logs7dRes.data ?? [];
    const recentLogs = recentLogsRes.data ?? [];

    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const itemMap = new Map(items.map((item) => [item.id, item]));

    // Thống kê khoản chi theo từng user và toàn hệ thống
    const activeItemsByUser = new Map<string, number>();
    const totalItemsByUser = new Map<string, number>();
    const activeBreakdown = { fixed_bill: 0, subscription: 0, trial: 0 };

    for (const item of items) {
      totalItemsByUser.set(
        item.user_id,
        (totalItemsByUser.get(item.user_id) ?? 0) + 1
      );
      if (item.status === "active") {
        activeItemsByUser.set(
          item.user_id,
          (activeItemsByUser.get(item.user_id) ?? 0) + 1
        );
        activeBreakdown[item.item_type] += 1;
      }
    }

    // Số thiết bị Web Push theo từng user
    const pushDevicesByUser = new Map<string, number>();
    for (const sub of pushSubs) {
      pushDevicesByUser.set(
        sub.user_id,
        (pushDevicesByUser.get(sub.user_id) ?? 0) + 1
      );
    }

    const referralsByUser = new Map<string, number>();
    for (const r of referralsRes.data ?? []) {
      referralsByUser.set(
        r.referrer_id,
        (referralsByUser.get(r.referrer_id) ?? 0) + 1
      );
    }

    const txByUser = new Map<string, number>();
    for (const t of txRes.data ?? []) {
      txByUser.set(t.user_id, (txByUser.get(t.user_id) ?? 0) + 1);
    }

    const toVnDateKey = (iso: string | null | undefined): string => {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d);
    };

    const todayVn = getTodayInHoChiMinh();
    const thisMonthPrefix = todayVn.slice(0, 7);

    // Tạo mảng 7 ngày gần nhất theo giờ Việt Nam cho biểu đồ cột SVG
    const [ty, tm, td] = todayVn.split("-").map(Number);
    const dailyMap = new Map<
      string,
      { date: string; label: string; new_users: number; pro_revenue: number; approved_orders: number }
    >();
    const dailyKeys: string[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const dt = new Date(Date.UTC(ty, tm - 1, td - offset));
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
      const label = `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
      dailyKeys.push(key);
      dailyMap.set(key, {
        date: key,
        label,
        new_users: 0,
        pro_revenue: 0,
        approved_orders: 0,
      });
    }

    // Thống kê 7 ngày người dùng mới & danh sách người dùng an toàn (không bao giờ lộ token/mật khẩu)
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let newUsers7d = 0;
    let newUsersToday = 0;
    const authUserMap = new Map<
      string,
      { email: string; fullName: string | null }
    >();

    const usersList = authUsers
      .map((u) => {
        const createdMs = Date.parse(u.created_at);
        if (Number.isFinite(createdMs) && createdMs >= sevenDaysAgoMs) {
          newUsers7d += 1;
        }
        const createdVn = toVnDateKey(u.created_at);
        if (createdVn === todayVn) {
          newUsersToday += 1;
        }
        const bucket = dailyMap.get(createdVn);
        if (bucket) {
          bucket.new_users += 1;
        }

        const profile = profileMap.get(u.id);
        const metaName =
          typeof u.user_metadata?.full_name === "string"
            ? u.user_metadata.full_name
            : typeof u.user_metadata?.name === "string"
              ? u.user_metadata.name
              : null;

        const fullName =
          profile?.display_name?.trim() ||
          profile?.full_name?.trim() ||
          metaName?.trim() ||
          null;
        const googleAvatarUrl =
          typeof u.user_metadata?.avatar_url === "string" &&
          u.user_metadata.avatar_url.trim().length > 0
            ? u.user_metadata.avatar_url.trim()
            : typeof u.user_metadata?.picture === "string" &&
                u.user_metadata.picture.trim().length > 0
              ? u.user_metadata.picture.trim()
              : null;
        const avatarUrl = profile?.avatar_url?.trim() || googleAvatarUrl;

        const email = u.email ?? "";
        authUserMap.set(u.id, { email, fullName });

        const budgetLimit =
          profile && profile.monthly_budget_limit !== null
            ? Number(profile.monthly_budget_limit)
            : null;

        const hasVietQR = Boolean(
          profile?.bank_bin &&
            profile?.bank_account_no &&
            profile?.bank_account_name
        );

        const isPro = isUserPro(
          {
            plan: profile?.plan,
            pro_expires_at: profile?.pro_expires_at,
          },
          email
        );

        return {
          id: u.id,
          email,
          full_name: fullName,
          avatar_url: avatarUrl,
          created_at: u.created_at,
          active_items_count: activeItemsByUser.get(u.id) ?? 0,
          total_items_count: totalItemsByUser.get(u.id) ?? 0,
          has_budget_limit: budgetLimit !== null && budgetLimit > 0,
          monthly_budget_limit: budgetLimit,
          push_devices_count: pushDevicesByUser.get(u.id) ?? 0,
          has_vietqr: hasVietQR,
          is_pro: isPro,
          is_admin: isAdminEmail(email),
          pro_expires_at: profile?.pro_expires_at ?? null,
          ting_coins: Number(profile?.ting_coins ?? 50),
          streak_freezes: Number(profile?.streak_freezes ?? 1),
          mascot_affection: Number(profile?.mascot_affection ?? 10),
          referral_code: profile?.referral_code ?? null,
          referrals_count: referralsByUser.get(u.id) ?? 0,
          transactions_count: txByUser.get(u.id) ?? 0,
        };
      })
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

    const totalUsers = usersList.length;
    const pushEnabledUsers = usersList.filter(
      (u) => u.push_devices_count > 0
    ).length;
    const pushAdoptionPercent =
      totalUsers > 0
        ? Math.round((pushEnabledUsers / totalUsers) * 1000) / 10
        : 0;

    let notif7dSent = 0;
    let notif7dFailed = 0;
    for (const row of logs7d) {
      if (row.status === "sent") {
        notif7dSent += 1;
      } else if (row.status.startsWith("failed")) {
        notif7dFailed += 1;
      }
    }

    const formattedLogs = recentLogs.map((log) => {
      const recipient = authUserMap.get(log.user_id);
      const item = itemMap.get(log.item_id);
      const isFailed = log.status.startsWith("failed");
      const errorDetail =
        isFailed && log.status.includes(":")
          ? log.status.slice(log.status.indexOf(":") + 1).trim()
          : isFailed
            ? "Gửi thông báo thất bại"
            : null;

      return {
        id: log.id,
        sent_at: log.sent_at,
        channel: log.channel,
        status: isFailed ? "failed" : log.status,
        error_detail: errorDetail,
        days_before: log.days_before,
        due_date_snapshot: log.due_date_snapshot,
        user_email: recipient?.email ?? "Không xác định",
        user_name: recipient?.fullName ?? null,
        item_name: item?.name ?? "Khoản chi đã xóa",
      };
    });

    const activeItemsTotal =
      activeBreakdown.fixed_bill +
      activeBreakdown.subscription +
      activeBreakdown.trial;

    const rawProOrders = proOrdersRes.data ?? [];
    let proRevenueTotal = 0;
    let proRevenueThisMonth = 0;
    let proPendingOrdersCount = 0;
    let proConfirmedWaitingCount = 0;

    const formattedProOrders = rawProOrders.map((o) => {
      const status = normalizeProOrderStatus(o.status);
      const amount = Number(o.amount);
      if (status === "approved") {
        proRevenueTotal += amount;
        const approvedVn = toVnDateKey(o.approved_at || o.updated_at || o.created_at);
        if (approvedVn.startsWith(thisMonthPrefix)) {
          proRevenueThisMonth += amount;
        }
        const bucket = dailyMap.get(approvedVn);
        if (bucket) {
          bucket.pro_revenue += amount;
          bucket.approved_orders += 1;
        }
      } else if (status === "confirmed_by_user") {
        proPendingOrdersCount += 1;
        proConfirmedWaitingCount += 1;
      } else if (status === "pending") {
        proPendingOrdersCount += 1;
      }

      const buyer = authUserMap.get(o.user_id);
      const plan = resolveOrderPlan({
        plan_type: o.plan_type,
        plan_code: o.plan_code,
      });

      return {
        id: o.id,
        user_id: o.user_id,
        user_name: buyer?.fullName ?? null,
        user_email: buyer?.email ?? "Không xác định",
        plan_code: plan.legacyCode,
        plan_type: plan.type,
        plan_name: plan.name,
        original_amount:
          o.original_amount !== null && o.original_amount !== undefined
            ? Number(o.original_amount)
            : plan.price,
        discount_amount:
          o.discount_amount !== null && o.discount_amount !== undefined
            ? Number(o.discount_amount)
            : 0,
        voucher_code: o.voucher_code ?? null,
        user_marked_paid_at: o.user_marked_paid_at ?? null,
        amount,
        transfer_code: o.transfer_code,
        status,
        user_note: o.user_note,
        admin_note: o.admin_note,
        approved_at: o.approved_at,
        created_at: o.created_at,
        updated_at: o.updated_at,
      };
    });

    const proMembersCount = usersList.filter((u) => u.is_pro).length;

    const feedbackInboxEmail =
      parseAdminEmails()[0] || process.env.GMAIL_USER?.trim() || null;

    const formattedVouchers = proVouchersRes.error
      ? []
      : (proVouchersRes.data ?? []).map((v) => ({
          ...v,
          discount_type: v.type,
          discount_value: Number(v.value ?? 0),
        }));

    // Phân bổ Đối tượng (user_persona) & Mục tiêu (financial_goal) trên DB Singapore
    const personaBreakdown: Record<UserPersona, number> = {
      student: 0,
      worker: 0,
      freelancer: 0,
      family: 0,
    };
    const goalBreakdown: Record<FinancialGoal, number> = {
      control_spending: 0,
      save_goal: 0,
      group_bills: 0,
      simple_track: 0,
    };
    for (const u of authUsers) {
      const profile = profileMap.get(u.id);
      const p = normalizeUserPersona(profile?.user_persona);
      const g = normalizeFinancialGoal(profile?.financial_goal);
      personaBreakdown[p] += 1;
      goalBreakdown[g] += 1;
    }

    let topGoal: FinancialGoal | null = null;
    let topGoalCount = 0;
    for (const [goalKey, count] of Object.entries(goalBreakdown) as Array<
      [FinancialGoal, number]
    >) {
      if (count > topGoalCount) {
        topGoalCount = count;
        topGoal = goalKey;
      }
    }

    // Phân bổ chế độ Nhóm (Chia tiền vs Quỹ chung)
    const groupsBreakdown = { split: 0, fund: 0 };
    for (const g of groupsRes.data ?? []) {
      if (g.group_mode === "fund") groupsBreakdown.fund += 1;
      else groupsBreakdown.split += 1;
    }

    // Tổng lượt đổi thưởng Điểm Ting
    const redemptionRows = rewardRedemptionsRes.error
      ? []
      : (rewardRedemptionsRes.data ?? []);
    const rewardsSummary = {
      total_redemptions: redemptionRows.length,
      total_points_spent: redemptionRows.reduce(
        (sum, row) => sum + Math.max(0, Number(row.points_spent ?? 0)),
        0
      ),
    };

    return NextResponse.json({
      kpis: {
        total_users: totalUsers,
        new_users_today: newUsersToday,
        new_users_7d: newUsers7d,
        active_items_total: activeItemsTotal,
        active_items_breakdown: activeBreakdown,
        active_groups_total: groupsRes.data?.length ?? 0,
        group_members_total: groupMembersRes.data?.length ?? 0,
        pro_members_count: proMembersCount,
        pro_revenue_total: proRevenueTotal,
        pro_revenue_this_month: proRevenueThisMonth,
        pro_pending_orders_count: proPendingOrdersCount,
        pro_confirmed_waiting_count: proConfirmedWaitingCount,
        pending_payouts_count: pendingPayoutsRes.error
          ? 0
          : Number(pendingPayoutsRes.count ?? 0),
        push_enabled_users: pushEnabledUsers,
        push_adoption_percent: pushAdoptionPercent,
        total_push_devices: pushSubs.length,
        notifications_7d_total: logs7d.length,
        notifications_7d_sent: notif7dSent,
        notifications_7d_failed: notif7dFailed,
      },
      persona_breakdown: personaBreakdown,
      goal_breakdown: goalBreakdown,
      top_goal: topGoal,
      groups_breakdown: groupsBreakdown,
      rewards_summary: rewardsSummary,
      daily_7d_series: dailyKeys.map((k) => dailyMap.get(k)!),
      users: usersList,
      pro_orders: formattedProOrders,
      pro_vouchers: formattedVouchers,
      announcements: announcementsRes.error ? [] : (announcementsRes.data ?? []),
      feedback_inbox_email: feedbackInboxEmail,
      email_base_url: getEmailAppUrl(),
      system_status: {
        supabase_db: dbHealthy,
        vapid_push: isWebPushConfigured(),
        gmail_smtp: isEmailConfigured(),
        cron_secret: Boolean(process.env.CRON_SECRET?.trim()),
        quick_action: isAdminActionSecretConfigured(),
      },
      recent_logs: formattedLogs,
      generated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[GET /api/admin/overview] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Không thể tải dữ liệu quản trị: ${err.message}`
            : "Đã xảy ra lỗi khi tải dữ liệu quản trị.",
      },
      { status: 500 }
    );
  }
}
