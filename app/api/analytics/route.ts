import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  calculateAmountToCollect,
  calculateDaysLeft,
  calculateMonthlyBurnRaw,
  calculateMyShare,
  calculateTotalMonthlyBurn,
  getSurvivalLevel,
} from "@/src/lib/billing-date";

export const dynamic = "force-dynamic";

const DEFAULT_MONTHLY_BUDGET_LIMIT = 5_000_000;

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xem thống kê." },
        { status: 401 }
      );
    }

    const [profileRes, itemsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("monthly_budget_limit, default_currency, timezone")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("recurring_items")
        .select("*")
        .eq("user_id", user.id)
        .order("next_due_date", { ascending: true }),
    ]);

    if (itemsRes.error) {
      return NextResponse.json(
        {
          error: "Không thể tải dữ liệu phân tích.",
          details: itemsRes.error.message,
        },
        { status: 500 }
      );
    }

    const items = itemsRes.data ?? [];
    const activeItems = items.filter((item) => item.status === "active");

    const budgetLimit = profileRes.data
      ? Number(profileRes.data.monthly_budget_limit)
      : DEFAULT_MONTHLY_BUDGET_LIMIT;

    const burnInputs = activeItems.map((item) => ({
      amount: Number(item.amount),
      split_count: item.split_count,
      billing_cycle: item.billing_cycle,
      custom_interval_days: item.custom_interval_days,
      item_type: item.item_type,
      status: item.status,
    }));

    const monthlyBurn = calculateTotalMonthlyBurn(burnInputs);
    const survival = getSurvivalLevel(monthlyBurn, budgetLimit);
    const budgetPercent =
      budgetLimit > 0
        ? Math.round((monthlyBurn / budgetLimit) * 1000) / 10
        : monthlyBurn > 0
          ? 100
          : 0;

    let due7dTotal = 0;
    let due7dCount = 0;
    let overdueTotal = 0;
    let overdueCount = 0;
    let activeTrialsCount = 0;
    let urgentTrialsCount = 0;
    let collectibleFromFriends = 0;

    const categoryTotals = new Map<
      string,
      { rawAmount: number; count: number }
    >();

    for (const item of activeItems) {
      const amount = Number(item.amount);
      const myShare = calculateMyShare(amount, item.split_count);
      const daysLeft = calculateDaysLeft(item.next_due_date);

      if (item.split_count > 1) {
        collectibleFromFriends += calculateAmountToCollect(
          amount,
          item.split_count
        );
      }

      if (item.item_type === "trial") {
        activeTrialsCount += 1;
        if (daysLeft <= 2) {
          urgentTrialsCount += 1;
        }
        continue;
      }

      if (daysLeft < 0) {
        overdueTotal += myShare;
        overdueCount += 1;
      } else if (daysLeft <= 7) {
        due7dTotal += myShare;
        due7dCount += 1;
      }

      const monthlyRaw = calculateMonthlyBurnRaw({
        amount,
        split_count: item.split_count,
        billing_cycle: item.billing_cycle,
        custom_interval_days: item.custom_interval_days,
        item_type: item.item_type,
        status: item.status,
      });

      const current = categoryTotals.get(item.category) ?? {
        rawAmount: 0,
        count: 0,
      };
      current.rawAmount += monthlyRaw;
      current.count += 1;
      categoryTotals.set(item.category, current);
    }

    const totalCategoryRaw = Array.from(categoryTotals.values()).reduce(
      (sum, entry) => sum + entry.rawAmount,
      0
    );

    const categoryBreakdown = Array.from(categoryTotals.entries())
      .map(([category, stats]) => {
        const roundedAmount = Math.round(stats.rawAmount);
        const percentage =
          totalCategoryRaw > 0
            ? Math.round((stats.rawAmount / totalCategoryRaw) * 1000) / 10
            : 0;
        return {
          category,
          amount: roundedAmount,
          percentage,
          count: stats.count,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return NextResponse.json({
      monthly_burn: monthlyBurn,
      budget_limit: budgetLimit,
      budget_percent: budgetPercent,
      survival_level: survival.level,
      due_7d_total: due7dTotal,
      due_7d_count: due7dCount,
      overdue_total: overdueTotal,
      overdue_count: overdueCount,
      active_trials_count: activeTrialsCount,
      urgent_trials_count: urgentTrialsCount,
      collectible_from_friends: collectibleFromFriends,
      category_breakdown: categoryBreakdown,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tính toán thống kê.",
      },
      { status: 500 }
    );
  }
}
