"use client";

import * as React from "react";
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  CalendarSync,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  ExternalLink,
  HelpCircle,
  PieChart as PieChartIcon,
  Plus,
  QrCode,
  Users,
} from "lucide-react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { cn } from "cn";
import {
  calculateDaysLeft,
  daysInMonth,
  formatDisplayDate,
  formatISODate,
  formatVND,
  getItemOccurrencesInMonth,
  getRadarStatus,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";
import { buildIcsCalendar, triggerIcsDownload } from "@/src/lib/ics";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import type { InstallmentLike } from "@/src/lib/installments";
import type { PersonalDebtDTO } from "@/src/lib/debts";
import { getLowestProPriceShortLabel } from "@/src/lib/pro-plans";
import {
  getTxCategoryMeta,
  getVnDateKey,
  type TransactionDTO,
} from "@/src/lib/wallets";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { AddToCalendarMenu } from "@/components/calendar/add-to-calendar-menu";
import { CalendarSyncGuideDialog } from "@/components/calendar/calendar-sync-guide-dialog";
import { CalendarSyncSheet } from "@/components/calendar/calendar-sync-sheet";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PayItemDialog } from "@/components/items/pay-item-dialog";
import {
  ITEM_TYPE_LABELS,
  type ProfileDTO,
  type RecurringItemDTO,
} from "@/components/items/types";
import { VietQRModal } from "@/components/items/vietqr-modal";
import type { AnalyticsDTO } from "@/components/radar/radar-dashboard";
import { SpendingHistorySection } from "@/components/history/spending-history-section";

type CalendarPageTab = "calendar" | "history";

const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

const DONUT_COLORS = [
  "#059669", // emerald-600
  "#2563eb", // blue-600
  "#d97706", // amber-600
  "#dc2626", // red-600
  "#7c3aed", // violet-600
  "#0891b2", // cyan-600
  "#db2777", // pink-600
  "#64748b", // slate-500
];

function getDotColor(item: RecurringItemDTO, occurrenceDate: string): string {
  if (item.item_type === "trial") return "bg-amber-500";
  const daysLeft = calculateDaysLeft(occurrenceDate);
  const status = getRadarStatus(daysLeft);
  if (status === "overdue") return "bg-red-700";
  if (status === "urgent") return "bg-red-500";
  if (status === "upcoming") return "bg-amber-500";
  return "bg-emerald-500";
}

export function CalendarView() {
  const { isPro, openUpgradeModal } = usePro();
  const { hideAmounts } = usePrivacy();
  const todayISO = React.useMemo(() => getTodayInHoChiMinh(), []);
  const todayParts = React.useMemo(() => parseISODate(todayISO), [todayISO]);

  const [viewYear, setViewYear] = React.useState(todayParts.year);
  const [viewMonth, setViewMonth] = React.useState(todayParts.month);
  const [selectedDate, setSelectedDate] = React.useState<string>(todayISO);
  const [activeTab, setActiveTab] = React.useState<CalendarPageTab>("calendar");
  const [monthTransactions, setMonthTransactions] = React.useState<
    TransactionDTO[]
  >([]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "history") {
      setActiveTab("history");
    }
  }, []);

  function handleSwitchTab(nextTab: CalendarPageTab) {
    setActiveTab(nextTab);
    try {
      const url = new URL(window.location.href);
      if (nextTab === "history") {
        url.searchParams.set("tab", "history");
      } else {
        url.searchParams.delete("tab");
      }
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch {
      // Bỏ qua
    }
  }

  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [installments, setInstallments] = React.useState<InstallmentLike[]>([]);
  const [debts, setDebts] = React.useState<PersonalDebtDTO[]>([]);
  const [analytics, setAnalytics] = React.useState<AnalyticsDTO | null>(null);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const [payingItem, setPayingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [qrItem, setQrItem] = React.useState<RecurringItemDTO | null>(null);
  const [syncGuideOpen, setSyncGuideOpen] = React.useState(false);
  const [calendarSyncSheetOpen, setCalendarSyncSheetOpen] =
    React.useState(false);

  const viewMonthKey = React.useMemo(
    () =>
      `${String(viewYear).padStart(4, "0")}-${String(viewMonth).padStart(2, "0")}`,
    [viewYear, viewMonth]
  );

  const fetchCalendarData = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const [
        itemsRes,
        analyticsRes,
        profileRes,
        txRes,
        installmentsRes,
        debtsRes,
      ] = await Promise.all([
        fetch("/api/items?status=active", { cache: "no-store" }),
        fetch("/api/analytics", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
        fetch(`/api/transactions?month=${viewMonthKey}&limit=400`, {
          cache: "no-store",
        }),
        fetch("/api/installments", { cache: "no-store" }),
        fetch("/api/debts", { cache: "no-store" }),
      ]);

      const [itemsJson, analyticsJson, installmentsJson, debtsJson] =
        await Promise.all([
        itemsRes.json(),
        analyticsRes.json(),
        installmentsRes.ok ? installmentsRes.json() : Promise.resolve({}),
        debtsRes.ok ? debtsRes.json() : Promise.resolve({}),
      ]);

      if (!itemsRes.ok) {
        setErrorMessage(itemsJson.error || "Không thể tải danh sách lịch.");
        return;
      }

      setItems(itemsJson.items ?? []);
      setInstallments(installmentsJson.installments ?? []);
      setDebts(debtsJson.debts ?? []);
      if (analyticsRes.ok) {
        setAnalytics(analyticsJson);
      }
      if (profileRes.ok) {
        const profileJson = await profileRes.json();
        if (profileJson.profile) {
          setProfile(profileJson.profile);
        }
      }
      if (txRes.ok) {
        const txJson = await txRes.json().catch(() => ({}));
        setMonthTransactions((txJson.transactions ?? []) as TransactionDTO[]);
      }
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải lịch.");
    } finally {
      setLoading(false);
    }
  }, [viewMonthKey]);

  React.useEffect(() => {
    void fetchCalendarData();
  }, [fetchCalendarData]);

  React.useEffect(() => {
    const onTxRefresh = () => {
      void fetchCalendarData();
    };
    window.addEventListener("tingvi:tx-confirmed", onTxRefresh);
    window.addEventListener("tingvi:tx-changed", onTxRefresh);
    return () => {
      window.removeEventListener("tingvi:tx-confirmed", onTxRefresh);
      window.removeEventListener("tingvi:tx-changed", onTxRefresh);
    };
  }, [fetchCalendarData]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }

  function handlePrevMonth() {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleGoToday() {
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setSelectedDate(todayISO);
  }

  function handleExportAllIcs() {
    if (!isPro) {
      openUpgradeModal("calendar_sync");
      return;
    }
    const activeItems = items.filter((it) => it.status === "active");
    if (activeItems.length === 0) {
      showToast("Chưa có khoản chi đang hoạt động nào để tải tệp lịch.");
      return;
    }
    const ics = buildIcsCalendar(activeItems, {
      reminderHour: profile?.reminder_hour ?? 8,
    });
    triggerIcsDownload(ics, "tingvi-lich-chi-tieu.ics");
    showToast(
      `Đã tải tệp lịch (${activeItems.length} khoản) — mở tệp để thêm vào lịch điện thoại!`
    );
  }

  // Ánh xạ ngày YYYY-MM-DD -> danh sách các khoản đến hạn trong tháng đang xem
  const occurrencesByDate = React.useMemo(() => {
    const map = new Map<string, RecurringItemDTO[]>();
    for (const item of items) {
      if (item.status !== "active") continue;
      const dates = getItemOccurrencesInMonth(item, viewYear, viewMonth);
      for (const dateStr of dates) {
        const list = map.get(dateStr) ?? [];
        list.push(item);
        map.set(dateStr, list);
      }
    }
    return map;
  }, [items, viewYear, viewMonth]);

  // Tổng số tiền phần của bạn đến hạn trong tháng đang xem (không tính trial)
  const monthTotalMyShare = React.useMemo(() => {
    let total = 0;
    for (const dayItems of occurrencesByDate.values()) {
      for (const item of dayItems) {
        if (item.item_type !== "trial") {
          total += item.my_share;
        }
      }
    }
    return total;
  }, [occurrencesByDate]);

  // Tạo lưới ô lịch bắt đầu từ Thứ 2
  const calendarCells = React.useMemo(() => {
    const totalDays = daysInMonth(viewYear, viewMonth);
    const firstWeekdayUtc = new Date(
      Date.UTC(viewYear, viewMonth - 1, 1)
    ).getUTCDay(); // 0=CN, 1=T2 ... 6=T7
    const leadingBlanks = (firstWeekdayUtc + 6) % 7; // 0=T2 ... 6=CN

    const cells: Array<{ dateStr: string | null; day: number | null }> = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      cells.push({ dateStr: null, day: null });
    }
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push({
        dateStr: formatISODate(viewYear, viewMonth, d),
        day: d,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Nếu tháng đổi mà selectedDate không nằm trong tháng mới, chọn ngày đầu tiên có khoản chi hoặc ngày 1
  React.useEffect(() => {
    const prefix = `${String(viewYear).padStart(4, "0")}-${String(viewMonth).padStart(2, "0")}-`;
    if (!selectedDate.startsWith(prefix)) {
      if (todayISO.startsWith(prefix)) {
        setSelectedDate(todayISO);
      } else {
        const sortedDates = Array.from(occurrencesByDate.keys()).sort();
        setSelectedDate(sortedDates[0] ?? `${prefix}01`);
      }
    }
  }, [viewYear, viewMonth, selectedDate, todayISO, occurrencesByDate]);

  const selectedDayItems = occurrencesByDate.get(selectedDate) ?? [];
  const selectedDayInstallments = installments.filter(
    (item) =>
      item.status === "active" && item.next_due_date === selectedDate
  );
  const selectedDayDebts = debts.filter(
    (debt) => !debt.is_settled && debt.due_date === selectedDate
  );
  const installmentsByDate = React.useMemo(() => {
    const map = new Map<string, InstallmentLike[]>();
    for (const installment of installments) {
      if (
        installment.status !== "active" ||
        !installment.next_due_date?.startsWith(`${viewMonthKey}-`)
      ) {
        continue;
      }
      const list = map.get(installment.next_due_date) ?? [];
      list.push(installment);
      map.set(installment.next_due_date, list);
    }
    return map;
  }, [installments, viewMonthKey]);
  const debtsByDate = React.useMemo(() => {
    const map = new Map<string, PersonalDebtDTO[]>();
    for (const debt of debts) {
      if (
        debt.is_settled ||
        !debt.due_date?.startsWith(`${viewMonthKey}-`)
      ) {
        continue;
      }
      const list = map.get(debt.due_date) ?? [];
      list.push(debt);
      map.set(debt.due_date, list);
    }
    return map;
  }, [debts, viewMonthKey]);
  const categoryData = analytics?.category_breakdown ?? [];

  // Bản đồ nhiệt chi tiêu theo từng ngày trong tháng đang xem
  const txByDate = React.useMemo(() => {
    const map = new Map<string, { expense: number; income: number; list: TransactionDTO[] }>();
    for (const tx of monthTransactions) {
      const dk = getVnDateKey(tx.occurred_at);
      const curr = map.get(dk) ?? { expense: 0, income: 0, list: [] };
      curr.list.push(tx);
      if (tx.type === "income") curr.income += tx.amount;
      else curr.expense += tx.amount;
      map.set(dk, curr);
    }
    return map;
  }, [monthTransactions]);

  const dailyHeatThreshold = React.useMemo(() => {
    const monthlyBudget =
      analytics?.budget_limit ?? profile?.monthly_budget_limit ?? 5_000_000;
    const recurringBurn = analytics?.monthly_burn ?? 0;
    const available = Math.max(1_000_000, monthlyBudget - recurringBurn);
    const totalDays = daysInMonth(viewYear, viewMonth);
    return Math.max(50_000, Math.round(available / totalDays));
  }, [analytics, profile, viewYear, viewMonth]);

  const selectedDayTx = txByDate.get(selectedDate)?.list ?? [];
  const selectedDayExpense = txByDate.get(selectedDate)?.expense ?? 0;
  const selectedDayIncome = txByDate.get(selectedDate)?.income ?? 0;
  const hasOverdueOnCalendar = React.useMemo(
    () =>
      items.some((item) => item.status === "active" && item.days_left < 0) ||
      installments.some(
        (installment) =>
          installment.status === "active" &&
          Boolean(installment.next_due_date) &&
          calculateDaysLeft(installment.next_due_date!, todayISO) < 0
      ) ||
      debts.some(
        (debt) =>
          !debt.is_settled &&
          Boolean(debt.due_date) &&
          calculateDaysLeft(debt.due_date!, todayISO) < 0
      ),
    [items, installments, debts, todayISO]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <TingViMascot variant="happy" animated className="size-11 shrink-0" />
        <h1 className="text-xl sm:text-2xl font-black tracking-tight">
          {activeTab === "history" ? "Thống kê" : "Lịch"}
        </h1>
      </div>

      {/* Thẻ nổi bật Đồng bộ Lịch điện thoại ngay đầu tab Lịch */}
      <button
        type="button"
        data-tour-id="pro-calendar-sync"
        onClick={() => {
          if (isPro) {
            setCalendarSyncSheetOpen(true);
          } else {
            openUpgradeModal("calendar_sync");
          }
        }}
        className="group flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-sky-300 border-b-4 border-b-sky-400 bg-gradient-to-r from-sky-50 via-white to-emerald-50/90 px-3.5 py-3 text-left shadow-xs transition-all hover:border-sky-400 active:scale-[0.99] cursor-pointer dark:border-sky-800 dark:border-b-sky-900 dark:from-sky-950/45 dark:via-card dark:to-emerald-950/35"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white shadow-xs">
            <CalendarSync className="size-5" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-black text-foreground">
                Đồng bộ Lịch
              </span>
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
                iPhone &amp; Android
              </span>
              {!isPro && <ProCrownBadge size="xs" />}
            </div>
            <p className="truncate text-xs font-semibold text-muted-foreground">
              {isPro
                ? "Đăng ký lịch 1 chạm — tự nhắc để không quá hạn"
                : `Đồng bộ lịch hóa đơn vào iPhone & Android — chỉ từ ${getLowestProPriceShortLabel()}`}
            </p>
          </div>
        </div>

        <ChevronRight className="size-5 shrink-0 text-sky-600 transition-transform group-hover:translate-x-0.5 dark:text-sky-400" />
      </button>

      {/* Thanh chuyển đổi 2 tab nổi khối */}
      <div
        role="tablist"
        aria-label="Chế độ xem lịch và thống kê"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-border bg-white/95 p-1.5 shadow-xs dark:bg-card"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "calendar"}
          onClick={() => handleSwitchTab("calendar")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
            activeTab === "calendar"
              ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          )}
        >
          <CalendarDays className="size-4 shrink-0" />
          <span>Lịch &amp; Cơ cấu</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "history"}
          onClick={() => handleSwitchTab("history")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
            activeTab === "history"
              ? "border-pink-600 border-b-pink-700 bg-pink-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          )}
        >
          <BarChart3 className="size-4 shrink-0" />
          <span>Thống kê &amp; Lịch sử</span>
        </button>
      </div>

      {activeTab === "history" ? (
        <SpendingHistorySection />
      ) : (
        <div className="space-y-6">

      {toastMessage && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertDescription>{toastMessage}</AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Cột trái: Lịch tháng */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <CardTitle className="text-base">
                    Tháng {viewMonth}/{viewYear}
                  </CardTitle>
                  {!loading && !hasOverdueOnCalendar && (
                    <span className="rounded-full bg-[#E8FBF3] px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      Không quá hạn
                    </span>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Dự kiến đóng trong tháng (phần bạn):{" "}
                  <strong className="text-foreground">
                    {formatVND(monthTotalMyShare)}
                  </strong>
                </CardDescription>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGoToday}
                >
                  Hôm nay
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={handlePrevMonth}
                  aria-label="Tháng trước"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleNextMonth}
                  aria-label="Tháng sau"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleExportAllIcs}
              >
                <Download className="size-3.5 text-emerald-600" />
                Tải tệp lịch
                {!isPro && <ProCrownBadge size="xs" />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setSyncGuideOpen(true)}
                className="text-muted-foreground hover:text-foreground"
              >
                <HelpCircle className="size-3.5 text-sky-500" />
                Cách thêm vào lịch iPhone / Android
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {loading ? (
              <Skeleton className="h-64 w-full rounded-xl" />
            ) : (
              <>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground">
                  {WEEKDAY_HEADERS.map((label) => (
                    <div key={label} className="py-1">
                      {label}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((cell, idx) => {
                    if (!cell.dateStr || cell.day === null) {
                      return <div key={`blank-${idx}`} className="h-13 sm:h-15" />;
                    }

                    const dayItems = occurrencesByDate.get(cell.dateStr) ?? [];
                    const dayInstallments =
                      installmentsByDate.get(cell.dateStr) ?? [];
                    const dayDebts = debtsByDate.get(cell.dateStr) ?? [];
                    const hasDueItems =
                      dayItems.length + dayInstallments.length + dayDebts.length > 0;
                    const dayTxInfo = txByDate.get(cell.dateStr);
                    const dayExp = dayTxInfo?.expense ?? 0;
                    const isToday = cell.dateStr === todayISO;
                    const isSelected = cell.dateStr === selectedDate;

                    // Màu bản đồ nhiệt pastel theo mức chi tiêu so với hạn mức ngày
                    const heatRatio = dayExp > 0 ? dayExp / dailyHeatThreshold : 0;
                    const heatClass =
                      dayExp <= 0
                        ? ""
                        : heatRatio > 1.2
                          ? "bg-[#FFE4EC]/85 border-rose-200 dark:bg-rose-950/50 dark:border-rose-800/70"
                          : heatRatio >= 0.8
                            ? "bg-[#FEF3C7]/85 border-amber-200 dark:bg-amber-950/45 dark:border-amber-800/70"
                            : "bg-[#E8FBF3]/85 border-emerald-200 dark:bg-emerald-950/45 dark:border-emerald-800/70";

                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        onClick={() => setSelectedDate(cell.dateStr!)}
                        className={cn(
                          "relative flex h-13 sm:h-15 flex-col items-center justify-between rounded-2xl border-2 p-1 text-xs transition-all active:scale-95 cursor-pointer",
                          heatClass,
                          isSelected
                            ? "border-primary ring-2 ring-primary/35 font-black"
                            : isToday
                              ? "border-primary/60 font-extrabold"
                              : dayExp > 0 || hasDueItems
                                ? ""
                                : "border-transparent hover:bg-muted/60",
                          hasDueItems && !isSelected && dayExp === 0 && "bg-card border-border/70"
                        )}
                      >
                        <span className={cn("leading-none", isSelected && "text-primary")}>
                          {cell.day}
                        </span>

                        {dayExp > 0 && !hideAmounts ? (
                          <span className="max-w-full truncate text-[9px] font-black leading-none text-foreground/85 tabular-nums">
                            {formatShortCompactVnd(dayExp)}
                          </span>
                        ) : (
                          <span className="h-2" />
                        )}

                        {hasDueItems ? (
                          <div className="flex items-center justify-center gap-0.5 flex-wrap max-w-full">
                            {dayItems.slice(0, 2).map((item) => (
                              <span
                                key={`${cell.dateStr}-${item.id}`}
                                className={cn(
                                  "size-1.5 rounded-full",
                                  getDotColor(item, cell.dateStr!)
                                )}
                              />
                            ))}
                            {dayInstallments.slice(0, 1).map((item, index) => (
                              <span
                                key={`${cell.dateStr}-installment-${index}`}
                                className="size-1.5 rounded-full bg-violet-500"
                              />
                            ))}
                            {dayDebts.slice(0, 1).map((item) => (
                              <span
                                key={`${cell.dateStr}-debt-${item.id}`}
                                className="size-1.5 rounded-full bg-sky-500"
                              />
                            ))}
                            {dayItems.length + dayInstallments.length + dayDebts.length > 4 && (
                              <span className="text-[8px] leading-none text-muted-foreground">
                                +{dayItems.length + dayInstallments.length + dayDebts.length - 4}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="h-1.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Chú thích bản đồ nhiệt & chấm hóa đơn */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-[11px] font-bold text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span className="size-3 rounded-md border border-emerald-300 bg-[#E8FBF3] dark:border-emerald-700 dark:bg-emerald-950/60" />
                    Chi nhẹ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-3 rounded-md border border-amber-300 bg-[#FEF3C7] dark:border-amber-700 dark:bg-amber-950/60" />
                    Vừa mức
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-3 rounded-md border border-rose-300 bg-[#FFE4EC] dark:border-rose-700 dark:bg-rose-950/60" />
                    Chi cao
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-red-600" />
                    Hóa đơn đến hạn
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-violet-500" />
                    Trả góp
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-sky-500" />
                    Vay &amp; Nợ
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Cột phải: Chi tiết ngày đang chọn (Thu/Chi + Hóa đơn + nút + Ghi ngày này) */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-black">
                  Ngày {formatDisplayDate(selectedDate)}
                </CardTitle>
                <CardDescription className="text-xs font-semibold">
                  {selectedDayTx.length > 0 ||
                  selectedDayItems.length > 0 ||
                  selectedDayInstallments.length > 0 ||
                  selectedDayDebts.length > 0
                    ? `${selectedDayTx.length} giao dịch · ${selectedDayItems.length} hóa đơn · ${selectedDayInstallments.length} trả góp · ${selectedDayDebts.length} khoản nợ`
                    : "Chưa có giao dịch"}
                </CardDescription>
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("tingvi:open-quick-add", {
                      detail: { date: selectedDate },
                    })
                  )
                }
              >
                <Plus className="size-3.5" />
                Ghi ngày này
              </Button>
            </div>
            {(selectedDayExpense > 0 || selectedDayIncome > 0) && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-extrabold tabular-nums">
                {selectedDayExpense > 0 && (
                  <span className="text-rose-600 dark:text-rose-400">
                    Chi: {hideAmounts ? "••••" : `-${formatVND(selectedDayExpense)}`}
                  </span>
                )}
                {selectedDayIncome > 0 && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Thu: {hideAmounts ? "••••" : `+${formatVND(selectedDayIncome)}`}
                  </span>
                )}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-3">
            {loading ? (
              <Skeleton className="h-32 w-full rounded-2xl" />
            ) : selectedDayItems.length === 0 &&
              selectedDayInstallments.length === 0 &&
              selectedDayDebts.length === 0 &&
              selectedDayTx.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed py-8 px-4 text-center text-xs font-semibold text-muted-foreground">
                Chạm vào bất kỳ ngày nào trên lịch để xem Thu/Chi &amp; Hóa đơn, hoặc bấm &ldquo;Ghi ngày này&rdquo; để bổ sung nhé!
              </div>
            ) : (
              <>
                {selectedDayTx.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                      Chi / Thu trong ngày
                    </p>
                    {selectedDayTx.map((tx) => {
                      const cat = getTxCategoryMeta(tx.category, tx.type);
                      const isInc = tx.type === "income";
                      return (
                        <button
                          key={tx.id}
                          type="button"
                          onClick={() =>
                            window.dispatchEvent(
                              new CustomEvent("tingvi:open-quick-add", {
                                detail: { tx },
                              })
                            )
                          }
                          className="flex w-full items-center justify-between gap-2 rounded-2xl border-2 border-border bg-card px-3 py-2 text-left transition-colors hover:bg-muted/40 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={cn(
                                "flex size-8 shrink-0 items-center justify-center rounded-xl text-base",
                                cat.softBgClass
                              )}
                            >
                              {cat.emoji}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-black text-foreground">
                                {tx.note === "Sửa tiền thật"
                                  ? "Điều chỉnh số dư"
                                  : tx.note?.trim() || cat.label}
                              </p>
                              <p className="truncate text-[10px] font-bold text-muted-foreground">
                                {cat.label}
                                {tx.wallet_name ? ` · ${tx.wallet_name}` : ""}
                              </p>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 text-xs font-black tabular-nums whitespace-nowrap",
                              isInc
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            )}
                          >
                            {hideAmounts
                              ? "••••"
                              : `${isInc ? "+" : "-"}${formatVND(tx.amount)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedDayItems.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                      Hóa đơn định kỳ
                    </p>
                    {selectedDayItems.map((item) => {
                const isExactCurrentDue = item.next_due_date === selectedDate;
                return (
                  <div
                    key={`${selectedDate}-${item.id}`}
                    className="rounded-2xl border-2 border-border bg-muted/30 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-semibold text-sm truncate">
                            {item.name}
                          </p>
                          {item.item_type === "trial" && (
                            <Badge className="bg-amber-500 text-white hover:bg-amber-500 text-[10px]">
                              Dùng thử
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {item.category} • {ITEM_TYPE_LABELS[item.item_type]}
                        </p>
                      </div>
                      <p className="font-bold text-sm text-primary shrink-0">
                        {formatVND(item.my_share)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                      {item.payment_source && (
                        <span className="inline-flex items-center gap-1">
                          <CreditCard className="size-3" />
                          {item.payment_source}
                        </span>
                      )}
                      {item.split_count > 1 && (
                        <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-300">
                          <Users className="size-3" />
                          Chia {item.split_count} • Thu lại{" "}
                          {formatVND(item.amount_to_collect)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {isExactCurrentDue && (
                        <Button
                          size="xs"
                          onClick={() => setPayingItem(item)}
                        >
                          <CheckCircle2 className="size-3" />
                          Đã đóng
                        </Button>
                      )}
                      {item.split_count > 1 && (
                        <Button
                          size="xs"
                          variant="secondary"
                          onClick={() => setQrItem(item)}
                        >
                          <QrCode className="size-3" />
                          Thu tiền QR
                        </Button>
                      )}
                      {item.item_type === "trial" && item.cancel_url && (
                        <a
                          href={item.cancel_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonVariants({
                            size: "xs",
                            variant: "destructive",
                          })}
                        >
                          <ExternalLink className="size-3" />
                          Mở link hủy
                        </a>
                      )}
                      <AddToCalendarMenu
                        item={item}
                        overrideDueDate={selectedDate}
                        reminderHour={profile?.reminder_hour ?? 8}
                        size="xs"
                        onToast={showToast}
                      />
                    </div>
                  </div>
                );
              })}
                  </div>
                )}
                {selectedDayInstallments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                      Trả góp đến hạn
                    </p>
                    {selectedDayInstallments.map((installment, index) => (
                      <div
                        key={`installment-${index}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 px-3 py-2.5 dark:border-violet-900 dark:bg-violet-950/30"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">
                            {installment.name ?? "Khoản trả góp"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Kỳ {Number(installment.paid_periods) + 1} /{" "}
                            {installment.total_periods}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-black tabular-nums">
                          {hideAmounts ? "••••" : formatVND(installment.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {selectedDayDebts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                      Ngày hẹn Vay &amp; Nợ
                    </p>
                    {selectedDayDebts.map((debt) => (
                      <div
                        key={`debt-${debt.id}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-3 py-2.5 dark:border-sky-900 dark:bg-sky-950/30"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">
                            {debt.person_name}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {debt.direction === "lent" ? "Cần thu" : "Cần trả"}
                            {debt.note ? ` · ${debt.note}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-black tabular-nums">
                          {hideAmounts
                            ? "••••"
                            : formatVND(debt.remaining_amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Biểu đồ Donut cơ cấu chi phí theo danh mục (Recharts) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PieChartIcon className="size-4.5 text-primary" />
            <span>Cơ cấu chi phí tháng theo danh mục</span>
          </CardTitle>
          <CardDescription>
            Chuẩn hóa theo tháng dựa trên phần cá nhân phải trả (không gồm gói dùng thử).
          </CardDescription>
        </CardHeader>

        <CardContent>
          {loading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : categoryData.length === 0 ? (
            <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
              Chưa có dữ liệu chi cố định để vẽ biểu đồ. Hãy thêm khoản chi đầu tiên!
            </div>
          ) : (
            <div className="grid items-center gap-6 md:grid-cols-12">
              <div className="relative h-64 w-full md:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={94}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          strokeWidth={0}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [
                        formatVND(Number(value ?? 0)),
                        "Chi phí/tháng",
                      ]}
                      contentStyle={{
                        borderRadius: "1rem",
                        fontSize: "12px",
                        backgroundColor: "var(--popover)",
                        borderColor: "var(--border)",
                        color: "var(--popover-foreground)",
                      }}
                      itemStyle={{ color: "var(--popover-foreground)" }}
                      labelStyle={{ color: "var(--popover-foreground)" }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] text-muted-foreground">
                    Tổng / tháng
                  </span>
                  <span className="text-sm font-bold text-foreground">
                    {formatVND(analytics?.monthly_burn ?? 0)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 md:col-span-7">
                {categoryData.map((entry, idx) => {
                  const color = DONUT_COLORS[idx % DONUT_COLORS.length];
                  return (
                    <div
                      key={entry.category}
                      className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {entry.category}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {entry.count} khoản • {entry.percentage}%
                          </p>
                        </div>
                      </div>
                      <p className="text-sm font-semibold shrink-0">
                        {formatVND(entry.amount)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <PayItemDialog
        item={payingItem}
        open={Boolean(payingItem)}
        onOpenChange={(open) => {
          if (!open) setPayingItem(null);
        }}
        onPaid={() => {
          showToast("Đã ghi nhận thanh toán và cập nhật lịch tháng!");
          void fetchCalendarData();
        }}
      />

      <VietQRModal
        item={qrItem}
        profile={profile}
        open={Boolean(qrItem)}
        onOpenChange={(open) => {
          if (!open) setQrItem(null);
        }}
        onProfileUpdated={(updated) => {
          setProfile(updated);
          showToast("Đã lưu tài khoản ngân hàng VietQR!");
        }}
      />

      <CalendarSyncGuideDialog
        open={syncGuideOpen}
        onOpenChange={setSyncGuideOpen}
      />

      <CalendarSyncSheet
        open={calendarSyncSheetOpen}
        onOpenChange={setCalendarSyncSheetOpen}
        items={items}
        reminderHour={profile?.reminder_hour ?? 8}
        onToast={showToast}
      />
        </div>
      )}
    </div>
  );
}
