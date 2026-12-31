"use client";

import * as React from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  HelpCircle,
  Info,
  QrCode,
  Users,
} from "lucide-react";
import { cn } from "cn";
import {
  calculateDaysLeft,
  daysInMonth,
  formatDisplayDate,
  formatISODate,
  formatVND,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";
import {
  buildMonthCalendarSummary,
  formatCompactVND,
} from "@/src/lib/calendar-sinking";
import { buildIcsCalendar, triggerIcsDownload } from "@/src/lib/ics";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import { AddToCalendarMenu } from "@/components/calendar/add-to-calendar-menu";
import { CalendarSyncGuideDialog } from "@/components/calendar/calendar-sync-guide-dialog";
import { GroupIconGlyph } from "@/components/groups/group-icon";
import type { RecurringItemDTO } from "@/components/items/types";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function getCategoryDotClass(
  item: RecurringItemDTO,
  occurrenceDate: string,
  todayIso: string
): string {
  const daysLeft = calculateDaysLeft(occurrenceDate, todayIso);
  if (item.item_type === "trial" || daysLeft <= 2) {
    return "bg-rose-500";
  }
  if (item.group_id) {
    return "bg-violet-500";
  }
  return "bg-amber-500";
}

interface RadarCalendarViewProps {
  items: RecurringItemDTO[];
  spaceLabel: string;
  reminderHour?: number;
  onPay: (item: RecurringItemDTO) => void;
  onOpenDetail: (item: RecurringItemDTO) => void;
  onOpenQR: (item: RecurringItemDTO) => void;
  onToast?: (msg: string) => void;
}

export function RadarCalendarView({
  items,
  spaceLabel,
  reminderHour = 8,
  onPay,
  onOpenDetail,
  onOpenQR,
  onToast,
}: RadarCalendarViewProps) {
  const { isPro, openUpgradeModal } = usePro();
  const todayIso = React.useMemo(() => getTodayInHoChiMinh(), []);
  const todayParts = React.useMemo(() => parseISODate(todayIso), [todayIso]);

  const [viewYear, setViewYear] = React.useState(todayParts.year);
  const [viewMonth, setViewMonth] = React.useState(todayParts.month);
  const [selectedDate, setSelectedDate] = React.useState<string>(todayIso);
  const [mobileSheetOpen, setMobileSheetOpen] = React.useState(false);
  const [syncGuideOpen, setSyncGuideOpen] = React.useState(false);

  const summary = React.useMemo(
    () => buildMonthCalendarSummary(items, viewYear, viewMonth),
    [items, viewYear, viewMonth]
  );

  // Lưới ô lịch 7 cột bắt đầu từ T2 -> CN
  const calendarCells = React.useMemo(() => {
    const totalDays = daysInMonth(viewYear, viewMonth);
    const firstWeekdayUtc = new Date(
      Date.UTC(viewYear, viewMonth - 1, 1)
    ).getUTCDay();
    const leadingBlanks = (firstWeekdayUtc + 6) % 7;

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

  // Nếu đổi tháng mà selectedDate nằm ngoài tháng đang xem -> chọn hôm nay hoặc ngày đầu tiên có khoản chi
  React.useEffect(() => {
    const prefix = `${String(viewYear).padStart(4, "0")}-${String(viewMonth).padStart(2, "0")}-`;
    if (!selectedDate.startsWith(prefix)) {
      if (todayIso.startsWith(prefix)) {
        setSelectedDate(todayIso);
      } else {
        const sortedDates = Array.from(summary.daysMap.keys()).sort();
        setSelectedDate(sortedDates[0] ?? `${prefix}01`);
      }
    }
  }, [viewYear, viewMonth, selectedDate, todayIso, summary.daysMap]);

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
    setSelectedDate(todayIso);
  }

  function handleSelectDay(dateStr: string, hasItems: boolean) {
    setSelectedDate(dateStr);
    // Trên điện thoại (< 768px): chạm ngày có khoản chi sẽ mở ngay Bottom Sheet gọn mượt
    if (
      hasItems &&
      typeof window !== "undefined" &&
      window.innerWidth < 768
    ) {
      setMobileSheetOpen(true);
    }
  }

  function handleJumpToHeaviestWeek() {
    const hw = summary.heaviestWeek;
    if (!hw) return;
    const matchDate = Array.from(summary.daysMap.keys())
      .sort()
      .find((d) => d >= hw.startDate && d <= hw.endDate);
    if (matchDate) {
      handleSelectDay(matchDate, true);
    }
  }

  function handleExportAllIcs() {
    if (!isPro) {
      openUpgradeModal("calendar_sync");
      return;
    }
    const activeItems = items.filter((it) => it.status === "active");
    if (activeItems.length === 0) {
      onToast?.("Chưa có khoản chi đang hoạt động nào để xuất file lịch (.ics).");
      return;
    }
    const icsContent = buildIcsCalendar(activeItems, { reminderHour });
    triggerIcsDownload(icsContent, "tingvi-lich-chi-tieu.ics");
    onToast?.(
      `Đã tải tingvi-lich-chi-tieu.ics (${activeItems.length} khoản) — mở tệp để đồng bộ lịch điện thoại!`
    );
  }

  const selectedBucket = summary.daysMap.get(selectedDate) ?? null;
  const selectedDayItems = selectedBucket?.items ?? [];
  const selectedDayTotal = selectedBucket?.totalMyShare ?? 0;

  function renderDayItemsList(closeSheetAfterAction = false) {
    if (selectedDayItems.length === 0) {
      return (
        <div className="rounded-2xl border-2 border-dashed py-8 px-4 text-center text-xs font-semibold text-muted-foreground">
          Không có khoản chi nào đến hạn vào ngày {formatDisplayDate(selectedDate)}.
          Hãy chạm vào các ngày có chấm màu trên lịch để xem chi tiết!
        </div>
      );
    }

    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <span className="text-xs font-extrabold text-muted-foreground">
            Tổng phần bạn trong ngày ({selectedDayItems.length} khoản)
          </span>
          <span className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
            {formatVND(selectedDayTotal)}
          </span>
        </div>

        {selectedDayItems.map((item) => {
          const visual = resolveServiceVisual({
            name: item.name,
            category: item.category,
            item_type: item.item_type,
          });
          const ServiceIcon = visual.icon;
          const isExactCurrentDue = item.next_due_date === selectedDate;
          const isGroupItem = Boolean(item.group_id);

          return (
            <div
              key={`${selectedDate}-${item.id}`}
              className="rounded-2xl border-2 bg-card p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl shadow-xs",
                      visual.bgClass
                    )}
                  >
                    <ServiceIcon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-extrabold text-foreground">
                        {item.name}
                      </p>
                      {item.item_type === "trial" && (
                        <Badge className="rounded-full bg-rose-500 text-white hover:bg-rose-500 text-[10px] font-extrabold">
                          Trial
                        </Badge>
                      )}
                      {isGroupItem && item.group_name && (
                        <Badge className="rounded-full bg-violet-100 text-violet-700 border border-violet-200 hover:bg-violet-100 text-[10px] font-extrabold gap-1 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800">
                          <GroupIconGlyph icon={item.group_icon} className="size-2.5" />
                          {item.group_name}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      {item.category}
                      {item.split_count > 1 ? ` • Chia ${item.split_count}` : ""}
                      {!isExactCurrentDue ? " • Dự phóng kỳ tới" : ""}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-black text-foreground tabular-nums whitespace-nowrap">
                    {formatVND(item.my_share)}
                  </p>
                  {item.split_count > 1 && (
                    <p className="text-[10px] font-bold text-pink-600 dark:text-pink-400 tabular-nums whitespace-nowrap">
                      Tổng {formatVND(item.amount)}
                    </p>
                  )}
                </div>
              </div>

              {/* Cụm thao tác nhanh: Đã đóng | Chi tiết | Thêm vào lịch điện thoại */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {isExactCurrentDue && (
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => {
                      if (closeSheetAfterAction) setMobileSheetOpen(false);
                      onPay(item);
                    }}
                  >
                    <CheckCircle2 className="size-3.5" />
                    {isGroupItem ? "Chốt cả kỳ" : "Đã đóng"}
                  </Button>
                )}

                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    if (closeSheetAfterAction) setMobileSheetOpen(false);
                    onOpenDetail(item);
                  }}
                >
                  <Info className="size-3.5" />
                  Chi tiết
                </Button>

                {item.split_count > 1 && (
                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    onClick={() => {
                      if (closeSheetAfterAction) setMobileSheetOpen(false);
                      onOpenQR(item);
                    }}
                  >
                    <QrCode className="size-3.5" />
                    QR
                  </Button>
                )}

                <AddToCalendarMenu
                  item={item}
                  overrideDueDate={selectedDate}
                  reminderHour={reminderHour}
                  size="xs"
                  onToast={onToast}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3 space-y-3">
          {/* Thanh điều hướng tháng */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg font-black">
                <CalendarDays className="size-5 text-primary" />
                <span>
                  Tháng {String(viewMonth).padStart(2, "0")}/{viewYear}
                </span>
              </CardTitle>
              <p className="text-xs font-semibold text-muted-foreground">
                Không gian: <strong className="text-foreground">{spaceLabel}</strong> • Dự kiến phần bạn:{" "}
                <strong className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                  {formatVND(summary.monthTotalMyShare)}
                </strong>
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handlePrevMonth}
                aria-label="Tháng trước"
              >
                <ChevronLeft className="size-4" />
                <span className="hidden sm:inline">Tháng trước</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={handleGoToday}
              >
                Hôm nay
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleNextMonth}
                aria-label="Tháng sau"
              >
                <span className="hidden sm:inline">Tháng sau</span>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>

          {/* Thanh công cụ Xuất toàn bộ lịch (.ics) + Hướng dẫn đồng bộ iPhone / Android */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handleExportAllIcs}
            >
              <Download className="size-3.5 text-emerald-600" />
              Xuất toàn bộ lịch (.ics)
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

          {/* Dải tóm tắt Tuần bị dồn tiền nặng nhất trong tháng */}
          {summary.heaviestWeek && (
            <button
              type="button"
              onClick={handleJumpToHeaviestWeek}
              className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-300/90 bg-gradient-to-r from-amber-50 via-orange-50/70 to-rose-50/60 px-3.5 py-2.5 text-left text-xs font-extrabold text-amber-950 transition-colors hover:border-amber-400 cursor-pointer dark:border-amber-800/80 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-rose-950/25 dark:text-amber-100"
            >
              <span className="inline-flex items-center gap-1.5">
                <Flame className="size-4 shrink-0 fill-amber-500 text-amber-500" />
                <span>
                  Tuần nặng nhất:{" "}
                  <strong className="font-black">
                    {summary.heaviestWeek.label}
                  </strong>{" "}
                  · {summary.heaviestWeek.itemCount} khoản ·{" "}
                  <strong className="font-black text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                    {formatVND(summary.heaviestWeek.totalMyShare)}
                  </strong>
                </span>
              </span>
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                Chủ động giữ tiền trước →
              </span>
            </button>
          )}
        </CardHeader>

        <CardContent className="space-y-3">
          {/* Hàng thứ T2 -> CN */}
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-black text-muted-foreground">
            {WEEKDAY_HEADERS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Lưới 7 cột */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr || cell.day === null) {
                return (
                  <div
                    key={`blank-${idx}`}
                    className="min-h-[60px] sm:min-h-[76px]"
                  />
                );
              }

              const bucket = summary.daysMap.get(cell.dateStr);
              const dayItems = bucket?.items ?? [];
              const hasItems = dayItems.length > 0;
              const isToday = cell.dateStr === todayIso;
              const isSelected = cell.dateStr === selectedDate;
              const isInHeaviestWeek =
                summary.heaviestWeek !== null &&
                cell.dateStr >= summary.heaviestWeek.startDate &&
                cell.dateStr <= summary.heaviestWeek.endDate;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => handleSelectDay(cell.dateStr!, hasItems)}
                  className={cn(
                    "relative flex min-h-[60px] sm:min-h-[76px] flex-col items-center justify-between rounded-xl border-2 p-1 sm:p-1.5 transition-all cursor-pointer",
                    isSelected
                      ? "border-emerald-500 bg-emerald-50/90 ring-2 ring-emerald-500/25 dark:bg-emerald-950/45"
                      : hasItems
                        ? "border-border bg-card hover:border-emerald-300 dark:hover:border-emerald-700"
                        : isInHeaviestWeek
                          ? "border-transparent bg-amber-50/35 hover:bg-muted/60 dark:bg-amber-950/15"
                          : "border-transparent hover:bg-muted/60"
                  )}
                >
                  {/* Số ngày */}
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-xs font-extrabold tabular-nums",
                      isToday
                        ? "bg-emerald-500 text-white font-black shadow-xs"
                        : isSelected
                          ? "text-emerald-700 dark:text-emerald-300 font-black"
                          : "text-foreground"
                    )}
                  >
                    {cell.day}
                  </span>

                  {/* Chấm màu phân loại + tổng tiền rút gọn */}
                  {hasItems ? (
                    <div className="flex w-full flex-col items-center gap-0.5">
                      <div className="flex items-center justify-center gap-0.5 flex-wrap">
                        {dayItems.slice(0, 3).map((item) => (
                          <span
                            key={`${cell.dateStr}-${item.id}`}
                            className={cn(
                              "size-1.5 sm:size-2 rounded-full",
                              getCategoryDotClass(item, cell.dateStr!, todayIso)
                            )}
                          />
                        ))}
                        {dayItems.length > 3 && (
                          <span className="text-[9px] font-black leading-none text-muted-foreground">
                            +{dayItems.length - 3}
                          </span>
                        )}
                      </div>

                      {bucket && bucket.totalMyShare > 0 && (
                        <span className="max-w-full truncate rounded-md bg-muted/80 px-1 py-0.5 text-[9px] sm:text-[10px] font-black leading-none text-foreground tabular-nums">
                          {formatCompactVND(bucket.totalMyShare)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="h-3" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Chú thích màu */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px] font-bold text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-rose-500" />
              Trial / Sắp tới hạn
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-amber-500" />
              Hóa đơn / Gói cá nhân
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-violet-500" />
              <Users className="size-3" />
              Nhóm chung
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Panel chi tiết ngày đang chọn trên Desktop (và fallback sạch dưới lịch) */}
      <Card className="hidden md:block">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between gap-2 text-base font-black">
            <span>Chi tiết ngày {formatDisplayDate(selectedDate)}</span>
            {selectedDayItems.length > 0 && (
              <Badge variant="secondary" className="rounded-full font-extrabold">
                {selectedDayItems.length} khoản
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>{renderDayItemsList(false)}</CardContent>
      </Card>

      {/* Mobile: Hiện gợi ý chạm ngày hoặc mở Bottom Sheet */}
      <div className="md:hidden">
        {selectedDayItems.length > 0 ? (
          <Card>
            <CardHeader className="pb-2.5">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-black">
                  Ngày {formatDisplayDate(selectedDate)} ({selectedDayItems.length} khoản)
                </CardTitle>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setMobileSheetOpen(true)}
                >
                  Mở rộng
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {renderDayItemsList(false)}
            </CardContent>
          </Card>
        ) : (
          <p className="text-center text-xs font-semibold text-muted-foreground">
            Chạm vào các ngày có chấm màu trên lịch để mở chi tiết khoản chi.
          </p>
        )}
      </div>

      {/* Mobile Bottom Sheet chi tiết ngày */}
      <Dialog open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
        <DialogContent className="p-0 pb-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-1 pb-2 pr-12">
            <DialogHeader>
              <DialogTitle className="text-lg font-black">
                Ngày {formatDisplayDate(selectedDate)}
              </DialogTitle>
              <DialogDescription className="text-xs font-semibold">
                {selectedDayItems.length} khoản đến hạn trong ngày này.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-y-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
            {renderDayItemsList(true)}
          </div>
        </DialogContent>
      </Dialog>
      {/* Hộp thoại Hướng dẫn đồng bộ vào Lịch điện thoại */}
      <CalendarSyncGuideDialog
        open={syncGuideOpen}
        onOpenChange={setSyncGuideOpen}
      />
    </div>
  );
}
