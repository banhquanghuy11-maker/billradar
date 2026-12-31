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
  const todayISO = React.useMemo(() => getTodayInHoChiMinh(), []);
  const todayParts = React.useMemo(() => parseISODate(todayISO), [todayISO]);

  const [viewYear, setViewYear] = React.useState(todayParts.year);
  const [viewMonth, setViewMonth] = React.useState(todayParts.month);
  const [selectedDate, setSelectedDate] = React.useState<string>(todayISO);
  const [activeTab, setActiveTab] = React.useState<CalendarPageTab>("calendar");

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

  const fetchCalendarData = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const [itemsRes, analyticsRes, profileRes] = await Promise.all([
        fetch("/api/items?status=active", { cache: "no-store" }),
        fetch("/api/analytics", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
      ]);

      const [itemsJson, analyticsJson] = await Promise.all([
        itemsRes.json(),
        analyticsRes.json(),
      ]);

      if (!itemsRes.ok) {
        setErrorMessage(itemsJson.error || "Không thể tải danh sách lịch.");
        return;
      }

      setItems(itemsJson.items ?? []);
      if (analyticsRes.ok) {
        setAnalytics(analyticsJson);
      }
      if (profileRes.ok) {
        const profileJson = await profileRes.json();
        if (profileJson.profile) {
          setProfile(profileJson.profile);
        }
      }
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải lịch.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchCalendarData();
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
  const categoryData = analytics?.category_breakdown ?? [];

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
                Đồng bộ Lịch điện thoại
              </span>
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
                iPhone &amp; Android
              </span>
              {!isPro && <ProCrownBadge size="xs" />}
            </div>
            <p className="truncate text-xs font-semibold text-muted-foreground">
              {isPro
                ? "Đăng ký lịch 1 chạm — tự cập nhật & nhắc trên điện thoại"
                : "Đưa lịch hóa đơn vào iPhone & Android — từ 5.000đ"}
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
                <CardTitle className="text-base">
                  Tháng {viewMonth}/{viewYear}
                </CardTitle>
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
                      return <div key={`blank-${idx}`} className="h-12 sm:h-14" />;
                    }

                    const dayItems = occurrencesByDate.get(cell.dateStr) ?? [];
                    const isToday = cell.dateStr === todayISO;
                    const isSelected = cell.dateStr === selectedDate;

                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        onClick={() => setSelectedDate(cell.dateStr!)}
                        className={cn(
                          "relative flex h-12 sm:h-14 flex-col items-center justify-between rounded-lg border p-1.5 text-xs transition-colors",
                          isSelected
                            ? "border-primary bg-primary/10 text-primary font-bold ring-1 ring-primary/40"
                            : isToday
                              ? "border-primary/40 bg-muted/60 font-semibold"
                              : "border-transparent hover:bg-muted/60",
                          dayItems.length > 0 && !isSelected && "bg-card border-border/70"
                        )}
                      >
                        <span>{cell.day}</span>
                        {dayItems.length > 0 ? (
                          <div className="flex items-center justify-center gap-0.5 flex-wrap max-w-full">
                            {dayItems.slice(0, 3).map((item) => (
                              <span
                                key={`${cell.dateStr}-${item.id}`}
                                className={cn(
                                  "size-1.5 rounded-full",
                                  getDotColor(item, cell.dateStr!)
                                )}
                              />
                            ))}
                            {dayItems.length > 3 && (
                              <span className="text-[9px] leading-none text-muted-foreground">
                                +{dayItems.length - 3}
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

                {/* Chú thích chấm màu */}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-red-700" />
                    Quá hạn / Gấp
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-amber-500" />
                    Sắp tới / Dùng thử
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full bg-emerald-500" />
                    An toàn (&gt; 7 ngày)
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Cột phải: Chi tiết ngày đang chọn */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Ngày {formatDisplayDate(selectedDate)}
            </CardTitle>
            <CardDescription className="text-xs">
              {selectedDayItems.length > 0
                ? `${selectedDayItems.length} khoản đến hạn vào ngày này`
                : "Không có khoản chi nào đến hạn vào ngày này."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            {loading ? (
              <Skeleton className="h-32 w-full rounded-xl" />
            ) : selectedDayItems.length === 0 ? (
              <div className="rounded-xl border border-dashed py-10 px-4 text-center text-xs text-muted-foreground">
                Chọn ngày có chấm màu trên lịch để xem chi tiết khoản cần đóng.
              </div>
            ) : (
              selectedDayItems.map((item) => {
                const isExactCurrentDue = item.next_due_date === selectedDate;
                return (
                  <div
                    key={`${selectedDate}-${item.id}`}
                    className="rounded-xl border bg-muted/30 p-3 space-y-2.5"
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
              })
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
