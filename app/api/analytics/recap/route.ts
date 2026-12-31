import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAccessibleRecurringItems } from "@/lib/groups/server";
import {
  buildProRequiredResponse,
  getServerUserProStatus,
} from "@/lib/pro/server";
import { calculateMyShare, getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { computeGamification } from "@/src/lib/gamification";
import {
  getMonthKeyInHoChiMinh,
  getRecentMonthKeys,
} from "@/src/lib/spending-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xem TingVí Recap." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedMonth = searchParams.get("month")?.trim() || null;

    const admin = createAdminClient();
    const proStatus = await getServerUserProStatus(admin, user.id, user.email);
    if (!proStatus.isPro) {
      return buildProRequiredResponse(
        "Thẻ tổng kết cuối tháng TingVí Recap là đặc quyền của TingVí Pro (chỉ từ 5.000đ).",
        "recap_csv"
      );
    }

    const [profileRes, paymentsRes, accessibleItems, membershipsRes] =
      await Promise.all([
        admin
          .from("profiles")
          .select(
            "display_name, full_name, avatar_url, cover_theme, bank_bin, bank_account_no, bank_account_name"
          )
          .eq("id", user.id)
          .maybeSingle(),
        admin
          .from("payment_logs")
          .select("*")
          .eq("user_id", user.id)
          .order("paid_at", { ascending: false }),
        fetchAccessibleRecurringItems(admin, user.id),
        admin
          .from("group_members")
          .select("group_id")
          .eq("user_id", user.id),
      ]);

    const profile = profileRes.data;
    const payments = paymentsRes.data ?? [];
    const recentMonths = getRecentMonthKeys(6);
    const currentMonthKey = getTodayInHoChiMinh().slice(0, 7);

    // Đánh dấu các tháng có dữ liệu thanh toán
    const monthsWithLogs = new Set(
      payments.map((p) => getMonthKeyInHoChiMinh(p.paid_at))
    );

    const availableMonths = [...recentMonths].reverse().map((m) => ({
      monthKey: m.monthKey,
      label: m.fullLabel,
      shortLabel: m.label,
      hasData: monthsWithLogs.has(m.monthKey),
    }));

    // Mặc định chọn tháng được yêu cầu, hoặc tháng hiện tại nếu có dữ liệu, hoặc tháng gần nhất có dữ liệu
    let selectedMonth = currentMonthKey;
    if (requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth)) {
      selectedMonth = requestedMonth;
    } else if (!monthsWithLogs.has(currentMonthKey)) {
      const latestWithData = availableMonths.find((m) => m.hasData);
      if (latestWithData) {
        selectedMonth = latestWithData.monthKey;
      }
    }

    const itemById = new Map(accessibleItems.map((item) => [item.id, item]));
    const monthPayments = payments.filter(
      (p) => getMonthKeyInHoChiMinh(p.paid_at) === selectedMonth
    );

    // 1. Tổng phần tiền đã chi thực tế trong tháng
    const totalSpentMyShare = monthPayments.reduce(
      (sum, p) => sum + Math.round(Number(p.my_share_amount)),
      0
    );

    // 2. Khoản / danh mục tốn tiền nhất tháng
    const spendByItem = new Map<string, { name: string; amount: number }>();
    for (const p of monthPayments) {
      const item = itemById.get(p.item_id);
      const name = item?.name ?? "Khoản chi định kỳ";
      const prev = spendByItem.get(p.item_id) ?? { name, amount: 0 };
      prev.amount += Math.round(Number(p.my_share_amount));
      spendByItem.set(p.item_id, prev);
    }

    let topExpense: { name: string; amount: number } | null = null;
    for (const entry of spendByItem.values()) {
      if (!topExpense || entry.amount > topExpense.amount) {
        topExpense = entry;
      }
    }

    // Fallback nhẹ nếu tháng này chưa có payment log: lấy khoản cố định lớn nhất đang hoạt động
    if (!topExpense) {
      const activeNonTrial = accessibleItems.filter(
        (i) => i.status === "active" && i.item_type !== "trial"
      );
      for (const item of activeNonTrial) {
        const share = calculateMyShare(Number(item.amount), item.split_count);
        if (!topExpense || share > topExpense.amount) {
          topExpense = { name: item.name, amount: share };
        }
      }
    }

    // 3. Tổng số tiền cứu được nhờ hủy kịp gói Dùng thử (Trial) trong tháng
    const cancelledTrialsInMonth = accessibleItems.filter(
      (item) =>
        item.item_type === "trial" &&
        item.status === "cancelled" &&
        getMonthKeyInHoChiMinh(item.updated_at) === selectedMonth
    );
    const savedFromTrials = cancelledTrialsInMonth.reduce(
      (sum, item) =>
        sum + calculateMyShare(Number(item.amount), item.split_count),
      0
    );

    // 4. Chuỗi lửa Streak hiện tại & số huy hiệu đã mở
    const hasBankConfig = Boolean(
      profile?.bank_bin && profile?.bank_account_no && profile?.bank_account_name
    );

    const gamification = computeGamification({
      payments: payments.map((p) => ({
        paid_at: p.paid_at,
        due_date_snapshot: p.due_date_snapshot,
      })),
      items: accessibleItems.map((i) => ({
        item_type: i.item_type,
        status: i.status,
        next_due_date: i.next_due_date,
      })),
      groupsCount: membershipsRes.data?.length ?? 0,
      hasBankConfig,
    });

    const authName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name.trim()
          : null;

    const displayName =
      profile?.display_name?.trim() ||
      profile?.full_name?.trim() ||
      authName ||
      user.email?.split("@")[0] ||
      "Bạn";

    const [yStr, mStr] = selectedMonth.split("-");

    return NextResponse.json({
      selectedMonth,
      monthLabel: `Tháng ${mStr}/${yStr}`,
      availableMonths,
      displayName,
      coverTheme: profile?.cover_theme || "emerald",
      totalSpentMyShare,
      paidCountInMonth: monthPayments.length,
      topExpense,
      savedFromTrials,
      cancelledTrialsInMonthCount: cancelledTrialsInMonth.length,
      onTimeCount: gamification.onTimeCount,
      streak: {
        current: gamification.currentStreak,
        best: gamification.bestStreak,
      },
      badges: {
        unlocked: gamification.unlockedBadgesCount,
        total: gamification.badges.length,
      },
    });
  } catch (err) {
    console.error("[GET /api/analytics/recap] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tạo TingVí Recap.",
      },
      { status: 500 }
    );
  }
}
