"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, Scale, Users } from "lucide-react";
import { formatVND, getTodayInHoChiMinh } from "@/src/lib/billing-date";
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
import {
  calculateDailyAllowance,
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

  const todayKey = React.useMemo(() => getTodayInHoChiMinh(), []);

  const cycleWindow = React.useMemo(
    () => getCycleWindow(cycleType, cycleStartDay),
    [cycleType, cycleStartDay]
  );

  const fixedMonthWindow = React.useMemo(
    () => getCycleWindow("monthly", 1, todayKey),
    [todayKey]
  );

  const upcomingCycleBills = React.useMemo(
    () =>
      sumUpcomingCycleBills(items, cycleWindow.cycleEndISO) +
      sumInstallmentsDueByDate(installments, cycleWindow.cycleEndISO),
    [items, installments, cycleWindow.cycleEndISO]
  );

  const monthlyInstallments = React.useMemo(
    () => sumInstallmentsDueInMonth(installments, todayKey.slice(0, 7)),
    [installments, todayKey]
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
        recurringMonthlyTotal: monthlyRecurringBurn + monthlyInstallments,
        dailyExpenseThisMonth: monthlyExpense,
      }),
    [
      effectiveMonthlyBudgetLimit,
      monthlyRecurringBurn,
      monthlyExpense,
      monthlyInstallments,
    ]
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

  const allowanceProgressPct = React.useMemo(() => {
    if (dailyValue <= 0) return 0;
    if (isDynamic) {
      if (totalWalletBalance <= 0) return 0;
      return Math.min(
        100,
        Math.max(
          8,
          Math.round(
            (Math.max(0, dynamicAllowance.availableAmount) / totalWalletBalance) *
              100
          )
        )
      );
    }
    return Math.min(100, Math.max(8, 100 - fixedAllowance.usedPercent));
  }, [
    dailyValue,
    isDynamic,
    totalWalletBalance,
    dynamicAllowance.availableAmount,
    fixedAllowance.usedPercent,
  ]);

  const totalPendingConfirm = React.useMemo(
    () =>
      groups.reduce(
        (s, g) => s + Number(g.pending_incoming_settlements_count ?? 0),
        0
      ),
    [groups]
  );

  return (
    <section
      data-tour="daily-allowance"
      className="tactile-card relative overflow-hidden border-[#047857] bg-[#10B981] p-5 text-white dark:border-[#047857]"
    >
      {/* Họa tiết hình học tròn mờ vui mắt ở nền */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-white/12"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-14 -top-6 size-16 rounded-full bg-white/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-10 size-32 rounded-full bg-emerald-900/15"
      />

      <div className="relative space-y-4">
        {/* Hàng đầu: Tổng số dư + nút Sửa số dư dạng pill nổi 3D */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-50/90">
              Tổng số dư
            </p>
            <p className="mt-0.5 text-3xl sm:text-4xl font-black tracking-tight text-white tabular-nums">
              {hideAmounts ? (
                "••••••"
              ) : (
                <AnimatedNumber value={totalWalletBalance} formatter={formatVND} />
              )}
            </p>
          </div>

          {onOpenReconcile && (
            <button
              type="button"
              onClick={onOpenReconcile}
              className="tactile-chip inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-emerald-700/50 bg-white/20 px-3 text-xs font-black text-white backdrop-blur-xs hover:bg-white/28 cursor-pointer"
            >
              <Scale className="size-3.5 text-white" strokeWidth={2.3} />
              <span>Sửa số dư</span>
            </button>
          )}
        </div>

        {/* 2 ô mini bên trong thẻ: Hôm nay được tiêu (kèm thanh tiến độ tròn dày) & Đã chi tháng này */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border-2 border-white/15 bg-emerald-600/55 p-3">
            <div className="space-y-1">
              <p className="text-[11px] font-extrabold text-emerald-50/90">
                Hôm nay được tiêu
              </p>
              {dailyValue > 0 ? (
                <>
                  <p className="truncate text-base sm:text-lg font-black tracking-tight text-white tabular-nums">
                    {hideAmounts ? "••••••" : formatVND(dailyValue)}
                  </p>
                  <div className="pt-1 space-y-1">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-950/30 p-0.5">
                      <div
                        className="h-full rounded-full bg-[#FFC800] transition-all duration-500"
                        style={{ width: `${allowanceProgressPct}%` }}
                      />
                    </div>
                    <p className="truncate text-[10.5px] font-bold text-emerald-50/85">
                      {remainingLabel}
                    </p>
                  </div>
                </>
              ) : (
                <div className="pt-1.5">
                  <Link
                    href="/settings"
                    className="tactile-chip inline-flex items-center gap-1 rounded-xl border-emerald-700/40 bg-white px-2.5 py-1.5 text-[11px] font-black text-emerald-700 hover:bg-emerald-50"
                  >
                    <span>Đặt ngân sách</span>
                    <ArrowRight className="size-3 shrink-0 stroke-[2.5]" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-col justify-between rounded-2xl border-2 border-white/15 bg-emerald-600/55 p-3">
            <div className="space-y-1">
              <p className="text-[11px] font-extrabold text-emerald-50/90">
                Đã chi tháng này
              </p>
              <p className="truncate text-base sm:text-lg font-black tracking-tight text-white tabular-nums">
                {hideAmounts ? "••••••" : formatVND(monthlyExpense)}
              </p>
            </div>
            <p className="mt-2 truncate text-[11px] font-bold text-emerald-50/85 tabular-nums">
              Hôm nay: {hideAmounts ? "••••" : formatVND(todayExpense)}
            </p>
          </div>
        </div>

        {/* Chỉ hiện dải nhắc trả góp khi thực sự có khoản đến hạn > 0đ */}
        {monthlyInstallments > 0 && (
          <Link
            href="/wallets?tab=installments"
            className="flex items-center justify-between gap-2 rounded-2xl border-2 border-white/20 bg-emerald-700/45 px-3.5 py-2 text-xs transition-colors hover:bg-emerald-700/60"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 font-extrabold text-white">
              <CalendarClock className="size-4 shrink-0 text-[#FFC800]" />
              <span className="truncate">Trả góp đến hạn tháng này</span>
            </span>
            <span className="shrink-0 font-black text-[#FFC800] tabular-nums">
              {hideAmounts ? "••••" : formatVND(monthlyInstallments)}
            </span>
          </Link>
        )}

        {/* Lối tắt nhóm khi ưu tiên mục tiêu chia tiền nhóm */}
        {financialGoal === "group_bills" && groups.length > 0 && (
          <Link
            href="/groups"
            prefetch
            className="tactile-chip flex items-center justify-between gap-2 border-emerald-700/50 bg-white/18 px-3.5 py-2 text-xs font-black text-white hover:bg-white/25"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="size-4 text-[#FFC800]" />
              <span>Nhóm chia tiền ({groups.length})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              {totalPendingConfirm > 0 && (
                <span className="rounded-full bg-[#FF4B4B] px-2 py-0.5 text-[10px] font-black text-white">
                  {totalPendingConfirm} chờ chốt
                </span>
              )}
              <ArrowRight className="size-4" />
            </span>
          </Link>
        )}

        {/* Nhắc nhẹ nếu > 48h chưa ghi */}
        {showStaleReconcileHint && onOpenReconcile && (
          <button
            type="button"
            onClick={onOpenReconcile}
            className="flex w-full items-center justify-between gap-2 rounded-2xl border-2 border-[#FFC800]/50 bg-[#FFC800]/20 px-3.5 py-2 text-left text-xs font-extrabold text-white transition-colors hover:bg-[#FFC800]/30 cursor-pointer"
          >
            <span className="truncate">
              Lâu rồi chưa ghi · Cập nhật số dư trong 3 giây
            </span>
            <ArrowRight className="size-3.5 shrink-0" />
          </button>
        )}
      </div>
    </section>
  );
}
