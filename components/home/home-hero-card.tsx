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
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 p-5 text-white shadow-[0_16px_36px_-12px_rgba(6,78,59,0.52)] ring-1 ring-inset ring-white/15"
    >
      {/* Ánh sáng tinh tế góc thẻ ngân hàng số */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-teal-300/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 size-40 rounded-full bg-emerald-400/10 blur-3xl"
      />

      <div className="relative space-y-4">
        {/* Hàng đầu: Tổng số dư + nút Sửa số dư dạng glass pill */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-emerald-100/80">
              Tổng số dư
            </p>
            <p className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight text-white tabular-nums">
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
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/12 px-3 text-xs font-medium text-white ring-1 ring-inset ring-white/20 backdrop-blur-md transition-all hover:bg-white/20 active:scale-95 cursor-pointer"
            >
              <Scale className="size-3.5 text-emerald-200" />
              <span>Sửa số dư</span>
            </button>
          )}
        </div>

        {/* Khối kính mờ bên trong: Hôm nay được tiêu & Đã chi tháng này */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm ring-1 ring-inset ring-white/12">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-medium text-emerald-100/80">
              Hôm nay được tiêu
            </p>
            {dailyValue > 0 ? (
              <>
                <p className="truncate text-base sm:text-lg font-bold tracking-tight text-white tabular-nums">
                  {hideAmounts ? "••••••" : formatVND(dailyValue)}
                </p>
                <p className="truncate text-[11px] font-medium text-emerald-100/75">
                  {remainingLabel}
                </p>
              </>
            ) : (
              <div className="pt-0.5">
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-200 transition-colors hover:text-white"
                >
                  <span>Đặt ngân sách tháng</span>
                  <ArrowRight className="size-3.5 shrink-0" />
                </Link>
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-1 border-l border-white/15 pl-3">
            <p className="text-[11px] font-medium text-emerald-100/80">
              Đã chi tháng này
            </p>
            <p className="truncate text-base sm:text-lg font-bold tracking-tight text-white tabular-nums">
              {hideAmounts ? "••••••" : formatVND(monthlyExpense)}
            </p>
            <p className="truncate text-[11px] font-medium text-emerald-100/75 tabular-nums">
              Hôm nay: {hideAmounts ? "••••" : formatVND(todayExpense)}
            </p>
          </div>
        </div>

        {/* Chỉ hiện nhắc trả góp khi thực sự có khoản đến hạn > 0đ */}
        {monthlyInstallments > 0 && (
          <Link
            href="/wallets?tab=installments"
            className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs transition-colors hover:bg-white/15"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-emerald-50">
              <CalendarClock className="size-3.5 shrink-0 text-amber-300" />
              <span className="truncate">Trả góp đến hạn tháng này</span>
            </span>
            <span className="shrink-0 font-semibold text-white tabular-nums">
              {hideAmounts ? "••••" : formatVND(monthlyInstallments)}
            </span>
          </Link>
        )}

        {/* Lối tắt nhóm khi người dùng ưu tiên mục tiêu chia tiền nhóm */}
        {financialGoal === "group_bills" && groups.length > 0 && (
          <Link
            href="/groups"
            prefetch
            className="flex items-center justify-between gap-2 rounded-xl bg-white/12 px-3 py-2 text-xs font-medium text-white ring-1 ring-inset ring-white/15 transition-colors hover:bg-white/18"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="size-3.5 text-emerald-200" />
              <span>Nhóm chia tiền ({groups.length})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              {totalPendingConfirm > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {totalPendingConfirm} chờ chốt
                </span>
              )}
              <ArrowRight className="size-3.5 text-emerald-200" />
            </span>
          </Link>
        )}

        {/* Nhắc nhẹ nếu > 48h chưa ghi */}
        {showStaleReconcileHint && onOpenReconcile && (
          <button
            type="button"
            onClick={onOpenReconcile}
            className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2 text-left text-xs font-medium text-amber-200 transition-colors hover:bg-white/15 cursor-pointer"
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
