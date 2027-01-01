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
  getCycleWindow,
  sumUpcomingCycleBills,
} from "@/src/lib/finance-forecast";
import {
  sumInstallmentsDueByDate,
  sumInstallmentsDueInMonth,
  type InstallmentLike,
} from "@/src/lib/installments";
import type { GroupDTO } from "@/src/lib/groups";
import { resolveMascotEmotion } from "@/src/lib/mascot-evolution";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import {
  calculateDailyAllowance,
  getTxCategoryMeta,
  getVnDateKey,
  isBalanceAdjustmentCategory,
  type TransactionDTO,
} from "@/src/lib/wallets";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import type { RecurringItemDTO } from "@/components/items/types";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { useMascot } from "@/components/mascot/mascot-context";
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
  streakCount = 0,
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
  const { openWardrobe, petMascot, isMascotExcited } = useMascot();

  const [petBounce, setPetBounce] = React.useState(false);
  const [bubbleText, setBubbleText] = React.useState<string | null>(null);
  const bubbleTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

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
  const { todayTxCount, todayExpense } = React.useMemo(() => {
    let count = 0;
    let spent = 0;
    for (const tx of transactions) {
      if (isBalanceAdjustmentCategory(tx.category)) continue;
      if (getVnDateKey(tx.occurred_at) === todayKey) {
        count += 1;
        if (tx.type === "expense") spent += tx.amount;
      }
    }
    return { todayTxCount: count, todayExpense: spent };
  }, [transactions, todayKey]);

  const dailyLimitForEmotion =
    budgetMode === "wallet_dynamic"
      ? dynamicAllowance.dailyAmount
      : fixedAllowance.dailyAmount;
  const dailyBudgetUsedPercent =
    dailyLimitForEmotion > 0
      ? Math.round((todayExpense / dailyLimitForEmotion) * 100)
      : todayExpense > 0
        ? 100
        : 0;

  const emotionState = React.useMemo(
    () =>
      resolveMascotEmotion({
        isExcited: isMascotExcited,
        todayTxCount,
        dailyBudgetUsedPercent,
        streakCount,
        heroMood,
      }),
    [isMascotExcited, todayTxCount, dailyBudgetUsedPercent, streakCount, heroMood]
  );

  function handleMascotTap() {
    setPetBounce(true);
    window.setTimeout(() => setPetBounce(false), 380);
    setBubbleText(emotionState.quote);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleText(null);
      bubbleTimerRef.current = null;
    }, 3000);
    void petMascot();
  }

  const mascotVariant = emotionState.mascotVariant;

  const cardTone =
    heroMood === "alarm" && financialGoal === "control_spending"
      ? "border-rose-200 bg-gradient-to-br from-[#FFE4EC]/85 via-card to-[#FEF3C7]/35 dark:border-rose-900/70 dark:from-rose-950/35 dark:via-card dark:to-card"
      : heroMood === "worried" && financialGoal === "control_spending"
        ? "border-amber-200 bg-gradient-to-br from-[#FEF3C7]/85 via-card to-card dark:border-amber-900/70 dark:from-amber-950/30 dark:via-card dark:to-card"
        : "border-emerald-200 bg-gradient-to-br from-[#E8FBF3]/95 via-card to-[#E0F2FE]/40 dark:border-emerald-900/70 dark:from-emerald-950/35 dark:via-card dark:to-card";

  // Biểu tượng Bé Ví mini ở góc phải trên của thẻ + bong bóng thoại 1 câu tự tắt sau 3 giây
  const miniMascotBadge = (
    <div className="relative shrink-0">
      {bubbleText && (
        <div
          role="status"
          className="pointer-events-none absolute right-0 -top-11 z-20 w-max max-w-[215px] rounded-2xl border-2 border-emerald-200 bg-card px-2.5 py-1 text-[11px] font-extrabold text-foreground shadow-md animate-in fade-in-0 zoom-in-95 duration-150 dark:border-emerald-800"
        >
          {bubbleText}
        </div>
      )}
      <button
        type="button"
        onClick={handleMascotTap}
        onDoubleClick={openWardrobe}
        aria-label="Chạm xoa đầu Bé Ví"
        title="Chạm xoa đầu Bé Ví"
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-card/90 shadow-xs transition-transform active:scale-90 cursor-pointer dark:border-border",
          petBounce && "scale-110 -rotate-6"
        )}
      >
        <TingViMascot
          variant={mascotVariant}
          emotion={emotionState.emotion}
          className="size-10"
        />
      </button>
    </div>
  );

  // Nút khớp số dư nhỏ gọn & 1 dòng nhắc nhẹ nếu > 48h chưa ghi giao dịch
  const reconcileFooter = onOpenReconcile ? (
    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-black/6 pt-2.5 dark:border-white/10">
      {showStaleReconcileHint ? (
        <button
          type="button"
          onClick={onOpenReconcile}
          className="min-w-0 flex-1 truncate text-left text-[11px] font-extrabold text-amber-800 hover:underline dark:text-amber-300 cursor-pointer"
        >
          Lâu rồi chưa ghi · Khớp nhanh số dư trong 3 giây?
        </button>
      ) : (
        <span className="truncate text-[11px] font-bold text-muted-foreground tabular-nums">
          Tổng ví: {hideAmounts ? "••••••" : formatShortCompactVnd(totalWalletBalance)}
        </span>
      )}
      <button
        type="button"
        onClick={onOpenReconcile}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-border bg-card/90 px-2.5 text-[11px] font-extrabold text-foreground transition-colors hover:border-emerald-300 active:scale-95 cursor-pointer"
      >
        <Scale className="size-3 text-emerald-600 dark:text-emerald-400" />
        <span>Khớp số dư</span>
      </button>
    </div>
  ) : null;

  // =========================================================================
  // CHẾ ĐỘ 1: CONTROL_SPENDING (Mặc định) — Hôm nay được tiêu
  // =========================================================================
  if (financialGoal === "control_spending") {
    const isDynamic = budgetMode === "wallet_dynamic";
    const dailyValue = isDynamic
      ? dynamicAllowance.dailyAmount
      : fixedAllowance.dailyAmount;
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

    return (
      <section
        className={cn(
          "rounded-3xl border-2 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)]",
          cardTone
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-muted-foreground">
              Hôm nay được tiêu
              <span className="ml-1.5 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-black text-foreground">
                {isDynamic
                  ? `Còn ${dynamicAllowance.remainingDays} ngày`
                  : `Còn ${fixedAllowance.daysRemaining} ngày`}
              </span>
            </p>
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
              {hideAmounts ? "••••••" : <AnimatedNumber value={dailyValue} />}
            </p>
          </div>
          {miniMascotBadge}
        </div>

        {/* Thanh tiến độ mảnh */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
          <div
            className={cn("h-full rounded-full transition-all duration-500", barColor)}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Đúng 2 số phụ: Đã chi · Hóa đơn và trả góp sắp tới */}
        <div className="mt-3 flex items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-bold text-muted-foreground">Đã chi: </span>
            <strong className="font-black text-foreground tabular-nums">
              {hideAmounts ? "••••" : formatShortCompactVnd(monthlyExpense)}
            </strong>
          </div>
          <div>
            <span className="font-bold text-muted-foreground">
              Hóa đơn &amp; Trả góp sắp tới:{" "}
            </span>
            <strong className="font-black text-foreground tabular-nums">
              {hideAmounts
                ? "••••"
                : `${hasVariableUpcoming ? "~" : ""}${formatShortCompactVnd(upcomingCycleBills)}`}
            </strong>
          </div>
        </div>
        {reconcileFooter}
      </section>
    );
  }

  // =========================================================================
  // CHẾ ĐỘ 2: SAVE_GOAL — Số dư Ví và nghĩa vụ trả góp
  // =========================================================================
  if (financialGoal === "save_goal") {
    const monthlyInstallments = sumInstallmentsDueInMonth(
      installments,
      getTodayInHoChiMinh().slice(0, 7)
    );

    return (
      <section
        className={cn(
          "rounded-3xl border-2 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)] space-y-3",
          cardTone
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-muted-foreground">
              Số dư thực có trong các ví
            </p>
            <p className="mt-0.5 text-2xl sm:text-3xl font-black tracking-tight text-foreground tabular-nums">
              {hideAmounts ? (
                "••••••"
              ) : (
                <AnimatedNumber value={totalWalletBalance} />
              )}
            </p>
          </div>
          {miniMascotBadge}
        </div>

        <div className="rounded-2xl border border-border bg-card/80 p-3">
          <p className="text-xs font-semibold text-muted-foreground">
            Khoản trả góp đến hạn tháng này
          </p>
          <p className="mt-1 text-base font-black tabular-nums">
            {hideAmounts ? "••••••" : formatVND(monthlyInstallments)}
          </p>
        </div>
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
        ? `Cần thu lại: +${formatShortCompactVnd(totalNetSplit)}`
        : `Cần trả nhóm: -${formatShortCompactVnd(Math.abs(totalNetSplit))}`
      : hasFundGroup
        ? `Quỹ chung còn: ${formatShortCompactVnd(totalFundBalance)}`
        : `Ví hiện có: ${formatShortCompactVnd(totalWalletBalance)}`;

    return (
      <section
        className={cn(
          "rounded-3xl border-2 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)] space-y-3",
          cardTone
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-muted-foreground">
              Hóa đơn sắp tới ({upcomingBillsCount} khoản)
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
          {miniMascotBadge}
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
              <AnimatedNumber value={monthlyExpense} />
            )}
          </p>
        </div>
        {miniMascotBadge}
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
          Chưa có khoản chi nào tháng này — chạm nút + để ghi gọn nhé!
        </p>
      )}
      {reconcileFooter}
    </section>
  );
}
