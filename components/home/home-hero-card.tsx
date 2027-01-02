"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Scale, Users } from "lucide-react";
import { cn } from "cn";
import {
  formatVND,
  getTodayInHoChiMinh,
} from "@/src/lib/billing-date";
import {
  calculateWalletDynamicAllowance,
  formatCycleRemainingLabel,
  getCycleWindow,
  sumUpcomingCycleBills,
} from "@/src/lib/finance-forecast";
import {
  sumInstallmentsDueByDate,
  sumInstallmentsDueInMonth,
  type InstallmentLike,
} from "@/src/lib/installments";
import type { GroupDTO } from "@/src/lib/groups";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import {
  calculateDailyAllowance,
  getTxCategoryMeta,
  getVnDateKey,
  isBalanceAdjustmentCategory,
  type TransactionDTO,
} from "@/src/lib/wallets";
import type { RecurringItemDTO } from "@/components/items/types";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { AnimatedNumber } from "@/components/shared/animated-number";

interface HomeHeroCardProps {
  totalWalletBalance: number;
  monthlyExpense: number;
  monthlyRecurringBurn: number;
  monthlyBudgetLimit: number;
  streakCount?: number;
  items: RecurringItemDTO[];
  transactions: TransactionDTO[];
  installments: InstallmentLike[];
  groups: GroupDTO[];
  onOpenReconcile?: () => void;
  showStaleReconcileHint?: boolean;
}

export function HomeHeroCard({
  totalWalletBalance,
  monthlyExpense,
  monthlyRecurringBurn,
  monthlyBudgetLimit,
  items,
  transactions,
  installments,
  groups,
  onOpenReconcile,
  showStaleReconcileHint = false,
}: HomeHeroCardProps) {
  const {
    financialGoal,
    budgetMode,
    cycleType,
    cycleStartDay,
    monthlyBudgetLimit: prefsBudgetLimit,
  } = useUserPrefs();
  const effectiveMonthlyBudgetLimit =
    prefsBudgetLimit > 0 ? prefsBudgetLimit : monthlyBudgetLimit;
  const { hideAmounts } = usePrivacy();

  const cycleWindow = React.useMemo(
    () => getCycleWindow(cycleType, cycleStartDay),
    [cycleType, cycleStartDay]
  );

  const upcomingCycleBills = React.useMemo(
    () =>
      sumUpcomingCycleBills(items, cycleWindow.cycleEndISO) +
      sumInstallmentsDueByDate(installments, cycleWindow.cycleEndISO),
    [items, installments, cycleWindow.cycleEndISO]
  );

  const dynamicAllowance = React.useMemo(
    () =>
      calculateWalletDynamicAllowance({
        totalWalletBalance,
        upcomingCycleBills,
        cycleType,
        cycleStartDay,
      }),
    [totalWalletBalance, upcomingCycleBills, cycleType, cycleStartDay]
  );

  const fixedAllowance = React.useMemo(
    () =>
      calculateDailyAllowance({
        monthlyBudget: effectiveMonthlyBudgetLimit,
        recurringMonthlyTotal:
          monthlyRecurringBurn +
          sumInstallmentsDueInMonth(installments, getTodayInHoChiMinh().slice(0, 7)),
        dailyExpenseThisMonth: monthlyExpense,
      }),
    [effectiveMonthlyBudgetLimit, monthlyRecurringBurn, monthlyExpense, installments]
  );

  // Top 3 danh mục tốn nhất trong tháng (cho chế độ simple_track — loại trừ balance_adjustment)
  const top3Categories = React.useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== "expense" || isBalanceAdjustmentCategory(tx.category)) {
        continue;
      }
      totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount);
    }
    return Array.from(totals.entries())
      .map(([cat, amount]) => ({
        cat,
        amount,
        meta: getTxCategoryMeta(cat, "expense"),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
  }, [transactions]);

  const hasVariableUpcoming = React.useMemo(
    () =>
      items.some(
        (i) =>
          i.status === "active" &&
          i.is_variable_amount &&
          i.next_due_date <= cycleWindow.cycleEndISO
      ),
    [items, cycleWindow.cycleEndISO]
  );

  const upcomingBillsCount = React.useMemo(
    () =>
      items.filter(
        (i) => i.status === "active" && i.next_due_date <= cycleWindow.cycleEndISO
      ).length,
    [items, cycleWindow.cycleEndISO]
  );

  const heroMood =
    financialGoal === "simple_track"
      ? "happy"
      : budgetMode === "wallet_dynamic"
        ? dynamicAllowance.mood
        : fixedAllowance.mood;

  const todayKey = React.useMemo(() => getTodayInHoChiMinh(), []);
  const fixedMonthWindow = React.useMemo(
    () => getCycleWindow("monthly", 1, todayKey),
    [todayKey]
  );

  const todayExpense = React.useMemo(() => {
    let sum = 0;
    for (const tx of transactions) {
      if (
        tx.type === "expense" &&
        !isBalanceAdjustmentCategory(tx.category) &&
        getVnDateKey(tx.occurred_at) === todayKey
      ) {
        sum += tx.amount;
      }
    }
    return sum;
  }, [transactions, todayKey]);

  const isDynamic = budgetMode === "wallet_dynamic";
  const dailyValue = isDynamic
    ? dynamicAllowance.dailyAmount
    : fixedAllowance.dailyAmount;
  const remainingLabel = isDynamic
    ? formatCycleRemainingLabel({
        remainingDays: dynamicAllowance.remainingDays,
        cycleEndISO: dynamicAllowance.cycleEndISO,
      })
    : formatCycleRemainingLabel({
        remainingDays: fixedAllowance.daysRemaining,
        cycleEndISO: fixedMonthWindow.cycleEndISO,
      });

  const cardTone =
    heroMood === "alarm" && financialGoal === "control_spending"
      ? "border-rose-200 bg-gradient-to-br from-[#FFE4EC]/85 via-card to-[#FEF3C7]/35 dark:border-rose-900/70 dark:from-rose-950/35 dark:via-card dark:to-card"
      : heroMood === "worried" && financialGoal === "control_spending"
        ? "border-amber-200 bg-gradient-to-br from-[#FEF3C7]/85 via-card to-card dark:border-amber-900/70 dark:from-amber-950/30 dark:via-card dark:to-card"
        : "border-emerald-200 bg-gradient-to-br from-[#E8FBF3]/95 via-card to-[#E0F2FE]/40 dark:border-emerald-900/70 dark:from-emerald-950/35 dark:via-card dark:to-card";

  // Nút sửa tiền thật nhỏ gọn & 1 dòng nhắc nhẹ nếu > 48h chưa ghi giao dịch
  const reconcileFooter = onOpenReconcile ? (
    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-black/6 pt-2.5 dark:border-white/10">
      {showStaleReconcileHint ? (
        <button
          type="button"
          onClick={onOpenReconcile}
          className="min-w-0 flex-1 truncate text-left text-[11px] font-extrabold text-amber-800 hover:underline dark:text-amber-300 cursor-pointer"
        >
          Lâu rồi chưa ghi · Cập nhật số dư trong 3 giây?
        </button>
      ) : (
        <span className="truncate text-[11px] font-bold text-muted-foreground tabular-nums">
          Đã chi hôm nay: {hideAmounts ? "••••••" : formatVND(todayExpense)}
        </span>
      )}
      <button
        type="button"
        onClick={onOpenReconcile}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-border bg-card/90 px-2.5 text-[11px] font-extrabold text-foreground transition-colors hover:border-emerald-300 active:scale-95 cursor-pointer"
      >
        <Scale className="size-3 text-emerald-600 dark:text-emerald-400" />
        <span>Sửa số dư</span>
      </button>
    </div>
  ) : null;

  // =========================================================================
  // CHẾ ĐỘ 1: CONTROL_SPENDING (Mặc định) — Hôm nay được tiêu
  // =========================================================================
  if (financialGoal === "control_spending") {
    const progressPct = isDynamic
      ? totalWalletBalance > 0
        ? Math.min(
            100,
            Math.max(
              0,
              Math.round(
                (Math.max(0, dynamicAllowance.availableAmount) /
                  totalWalletBalance) *
                  100
              )
            )
          )
        : 0
      : Math.min(100, Math.max(0, 100 - fixedAllowance.usedPercent));

    const barColor =
      heroMood === "alarm"
        ? "bg-rose-500"
        : heroMood === "worried"
          ? "bg-amber-400"
          : "bg-emerald-500";

    const needsBudgetSetup = dailyValue <= 0 && totalWalletBalance <= 0;

    return (
      <section
        data-tour="daily-allowance"
        className={cn(
          "rounded-3xl border-2 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)]",
          cardTone
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <p className="text-xs font-extrabold text-muted-foreground">
                Hôm nay được tiêu
              </p>
              <span className="inline-flex items-center rounded-full border border-border/60 bg-background/85 px-2 py-0.5 text-[10px] font-bold text-foreground/85 whitespace-nowrap">
                {remainingLabel}
              </span>
            </div>
            <p
              className={cn(
                "mt-1 text-3xl sm:text-4xl font-black tracking-tight tabular-nums",
                heroMood === "alarm"
                  ? "text-rose-600 dark:text-rose-400"
                  : heroMood === "worried"
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
              )}
            >
              {hideAmounts ? (
                "••••••"
              ) : (
                <AnimatedNumber value={dailyValue} formatter={formatVND} />
              )}
            </p>
          </div>
        </div>

        {/* Thanh tiến độ mảnh */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
          <div
            className={cn("h-full rounded-full transition-all duration-500", barColor)}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {needsBudgetSetup ? (
          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-muted-foreground">
              Chưa có hạn mức chi tháng
            </span>
            <Link
              href="/settings"
              className="inline-flex shrink-0 items-center gap-1 font-bold text-emerald-700 hover:underline whitespace-nowrap dark:text-emerald-400"
            >
              <span>Đặt ngân sách tháng</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-muted-foreground">Đã chi: </span>
              <strong className="font-black text-foreground tabular-nums">
                {hideAmounts ? "••••" : formatShortCompactVnd(monthlyExpense)}
              </strong>
            </div>
            <div>
              <span className="font-bold text-muted-foreground">
                Sắp đến hạn:{" "}
              </span>
              <strong className="font-black text-foreground tabular-nums">
                {hideAmounts
                  ? "••••"
                  : `${hasVariableUpcoming ? "~" : ""}${formatShortCompactVnd(upcomingCycleBills)}`}
              </strong>
            </div>
          </div>
        )}
        {reconcileFooter}
      </section>
    );
  }

  // =========================================================================
  // CHẾ ĐỘ 2: SAVE_GOAL — Số dư Ví & Hôm nay được tiêu (hoặc trả góp đến hạn)
  // =========================================================================
  if (financialGoal === "save_goal") {
    const monthlyInstallments = sumInstallmentsDueInMonth(
      installments,
      todayKey.slice(0, 7)
    );

    return (
      <section
        data-tour="daily-allowance"
        className={cn(
          "rounded-3xl border-2 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)] space-y-3",
          cardTone
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-muted-foreground">
              Tổng số dư
            </p>
            <p className="mt-0.5 text-2xl sm:text-3xl font-black tracking-tight text-foreground tabular-nums">
              {hideAmounts ? (
                "••••••"
              ) : (
                <AnimatedNumber value={totalWalletBalance} formatter={formatVND} />
              )}
            </p>
          </div>
        </div>

        {monthlyInstallments > 0 ? (
          <div className="rounded-2xl border border-border bg-card/85 px-3 py-2.5">
            <p className="text-xs font-semibold text-muted-foreground">
              Khoản trả góp đến hạn tháng này
            </p>
            <p className="mt-0.5 text-base font-black tabular-nums">
              {hideAmounts ? "••••••" : formatVND(monthlyInstallments)}
            </p>
          </div>
        ) : dailyValue > 0 ? (
          <div className="rounded-2xl border border-border/80 bg-card/85 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="text-xs font-bold text-muted-foreground">
                Hôm nay được tiêu
              </span>
              <span className="inline-flex items-center rounded-full border border-border/60 bg-background/85 px-2 py-0.5 text-[10px] font-bold text-foreground/80 whitespace-nowrap">
                {remainingLabel}
              </span>
            </div>
            <p className="mt-0.5 text-lg font-black tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
              {hideAmounts ? "••••••" : formatVND(dailyValue)}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/80 bg-card/85 px-3 py-2.5">
            <span className="min-w-0 truncate text-xs font-semibold text-muted-foreground">
              Hôm nay được tiêu
            </span>
            <Link
              href="/settings"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-700 hover:underline whitespace-nowrap dark:text-emerald-400"
            >
              <span>Đặt ngân sách tháng</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        )}
        {reconcileFooter}
      </section>
    );
  }

  // =========================================================================
  // CHẾ ĐỘ 3: GROUP_BILLS — Hóa đơn sắp tới + Công nợ / Quỹ chung + Chấm đỏ chờ duyệt
  // =========================================================================
  if (financialGoal === "group_bills") {
    const totalPendingConfirm = groups.reduce(
      (s, g) => s + Number(g.pending_incoming_settlements_count ?? 0),
      0
    );
    const totalNetSplit = groups
      .filter((g) => g.group_mode === "split")
      .reduce((s, g) => s + Number(g.my_net_balance ?? 0), 0);
    const totalFundBalance = groups
      .filter((g) => g.group_mode === "fund")
      .reduce((s, g) => s + Number(g.fund_balance ?? 0), 0);
    const hasFundGroup = groups.some((g) => g.group_mode === "fund");
    const hasSplitGroup = groups.some((g) => g.group_mode === "split");

    const groupStatusText = hasSplitGroup && totalNetSplit !== 0
      ? totalNetSplit > 0
        ? `Cần thu: +${formatShortCompactVnd(totalNetSplit)}`
        : `Cần trả: -${formatShortCompactVnd(Math.abs(totalNetSplit))}`
      : hasFundGroup
        ? `Quỹ chung còn: ${formatShortCompactVnd(totalFundBalance)}`
        : `Tổng số dư: ${formatShortCompactVnd(totalWalletBalance)}`;

    return (
      <section
        data-tour="daily-allowance"
        className={cn(
          "rounded-3xl border-2 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)] space-y-3",
          cardTone
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-muted-foreground">
              Sắp đến hạn ({upcomingBillsCount} khoản)
            </p>
            <p className="mt-0.5 text-3xl font-black tracking-tight text-foreground tabular-nums">
              {hideAmounts
                ? "••••••"
                : `${hasVariableUpcoming ? "~" : ""}${formatVND(upcomingCycleBills)}`}
            </p>
            <p
              className={cn(
                "mt-0.5 text-xs font-black tabular-nums",
                totalNetSplit < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              )}
            >
              {hideAmounts ? "••••••" : groupStatusText}
            </p>
          </div>
        </div>

        <Link
          href="/groups"
          prefetch
          className="relative flex min-h-11 items-center justify-between rounded-2xl border-2 border-emerald-500 border-b-4 border-b-emerald-700 bg-emerald-500 px-3.5 py-2 text-xs font-black text-white active:border-b-0 active:translate-y-[3px]"
        >
          <span className="inline-flex items-center gap-2">
            <Users className="size-4" />
            <span>
              Vào Nhóm trọ / Gia đình
              {groups.length > 0 ? ` (${groups.length})` : ""}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            {totalPendingConfirm > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white ring-2 ring-white/70">
                {totalPendingConfirm} chờ chốt
              </span>
            )}
            <ArrowRight className="size-4" />
          </span>
        </Link>
        {reconcileFooter}
      </section>
    );
  }

  // =========================================================================
  // CHẾ ĐỘ 4: SIMPLE_TRACK — Đã chi tháng này + Top 3 khoản tốn nhất
  // =========================================================================
  const maxCatAmt = top3Categories[0]?.amount || 1;
  return (
    <section
      data-tour="daily-allowance"
      className={cn(
        "rounded-3xl border-2 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)] space-y-3",
        cardTone
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-muted-foreground">
            Đã chi tháng này
          </p>
          <p className="mt-0.5 text-3xl font-black tracking-tight text-foreground tabular-nums">
            {hideAmounts ? (
              "••••••"
            ) : (
              <AnimatedNumber value={monthlyExpense} formatter={formatVND} />
            )}
          </p>
        </div>
      </div>

      {top3Categories.length > 0 ? (
        <div className="space-y-2 pt-0.5">
          {top3Categories.map((row) => {
            const widthPct = Math.max(
              10,
              Math.round((row.amount / maxCatAmt) * 100)
            );
            return (
              <div key={row.cat} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="truncate">
                    {row.meta.emoji} {row.meta.label}
                  </span>
                  <span className="tabular-nums text-foreground">
                    {hideAmounts ? "••••" : formatShortCompactVnd(row.amount)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: row.meta.colorHex,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs font-bold text-muted-foreground">
          Chưa có giao dịch tháng này — chạm nút + để ghi gọn nhé!
        </p>
      )}
      {reconcileFooter}
    </section>
  );
}
