"use client";

import * as React from "react";
import {
  CalendarPlus,
  CalendarSync,
  Download,
  ExternalLink,
  HelpCircle,
} from "lucide-react";
import { cn } from "cn";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import {
  buildGoogleCalendarUrl,
  buildIcsCalendar,
  buildSingleItemIcs,
  triggerIcsDownload,
} from "@/src/lib/ics";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import type { RecurringItemDTO } from "@/components/items/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarSyncGuideContent } from "./calendar-sync-guide-dialog";

type SyncSheetTab = "export" | "guide";

interface CalendarSyncSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: RecurringItemDTO[];
  reminderHour?: number;
  onToast?: (msg: string) => void;
}

/**
 * Bottom Sheet / Modal Đồng bộ Lịch điện thoại ưu tiên mở ngay từ màn hình chính:
 * - Xuất toàn bộ file .ics (Apple Calendar / Samsung Calendar / Google Calendar Desktop)
 * - Mở nhanh từng khoản vào Google Calendar 1 chạm (rất tiện cho Android)
 * - Tab Hướng dẫn chi tiết iPhone Safari & Android
 */
export function CalendarSyncSheet({
  open,
  onOpenChange,
  items,
  reminderHour = 8,
  onToast,
}: CalendarSyncSheetProps) {
  const [tab, setTab] = React.useState<SyncSheetTab>("export");

  React.useEffect(() => {
    if (open) {
      setTab("export");
    }
  }, [open]);

  const activeItems = React.useMemo(
    () =>
      items
        .filter((it) => it.status === "active")
        .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)),
    [items]
  );

  function handleExportAll() {
    if (activeItems.length === 0) {
      onToast?.("Chưa có khoản chi đang hoạt động nào để xuất file lịch (.ics).");
      return;
    }
    const ics = buildIcsCalendar(activeItems, { reminderHour });
    triggerIcsDownload(ics, "tingvi-lich-chi-tieu.ics");
    onToast?.(
      `Đã tải tingvi-lich-chi-tieu.ics (${activeItems.length} khoản) — mở tệp để thêm vào Lịch điện thoại!`
    );
  }

  function handleExportSingleIcs(item: RecurringItemDTO) {
    const ics = buildSingleItemIcs(item, { reminderHour });
    const safeSlug = item.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    triggerIcsDownload(
      ics,
      `tingvi-${safeSlug || "lich"}-${item.next_due_date}.ics`
    );
    onToast?.(`Đã tải file lịch (.ics) cho "${item.name}"!`);
  }

  function handleOpenGoogleCalendar(item: RecurringItemDTO) {
    const url = buildGoogleCalendarUrl(item, { reminderHour });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <span className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-xs">
                <CalendarSync className="size-4.5" />
              </span>
              <span>Đồng bộ Lịch điện thoại</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Xuất file <code>.ics</code> cho iPhone / Samsung hoặc bấm mở nhanh Google Calendar 1 chạm — nhận chuông nhắc kể cả khi không mở web!
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* 2 tab: Xuất & Mở nhanh | Hướng dẫn iPhone & Android */}
        <div className="shrink-0 px-4 pb-2 md:px-6">
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 bg-muted/40 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "export"}
              onClick={() => setTab("export")}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-2.5 py-1.5 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                tab === "export"
                  ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                  : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <CalendarPlus className="size-4 shrink-0" />
              <span>Xuất &amp; Mở nhanh</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "guide"}
              onClick={() => setTab("guide")}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-2.5 py-1.5 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                tab === "guide"
                  ? "border-sky-600 border-b-sky-700 bg-sky-500 text-white"
                  : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <HelpCircle className="size-4 shrink-0" />
              <span>Hướng dẫn iPhone &amp; Android</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 py-2 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pb-6">
          {tab === "export" ? (
            <>
              {/* Nút Xuất toàn bộ file .ics nổi bật */}
              <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-card to-sky-50/50 p-3.5 space-y-2.5 dark:border-emerald-900/70 dark:from-emerald-950/30 dark:via-card dark:to-sky-950/20">
                <div className="space-y-0.5">
                  <p className="text-sm font-black text-foreground">
                    Tải 1 file cho tất cả khoản chi ({activeItems.length} khoản)
                  </p>
                  <p className="text-xs font-semibold text-muted-foreground">
                    Kèm sẵn lịch lặp định kỳ và báo thức nhắc lúc{" "}
                    <strong className="text-foreground">
                      {String(reminderHour).padStart(2, "0")}:00
                    </strong>{" "}
                    giờ Việt Nam.
                  </p>
                </div>

                <Button
                  type="button"
                  size="lg"
                  onClick={handleExportAll}
                  disabled={activeItems.length === 0}
                  className="w-full"
                >
                  <Download className="size-4" />
                  Xuất toàn bộ file lịch (.ics)
                </Button>
              </div>

              {/* Danh sách từng khoản mở nhanh Google Calendar / tải .ics lẻ */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                    Hoặc chọn từng khoản mở nhanh Google Calendar
                  </p>
                </div>

                {activeItems.length === 0 ? (
                  <p className="rounded-2xl border-2 border-dashed py-8 text-center text-xs font-semibold text-muted-foreground">
                    Bạn chưa có khoản chi nào đang hoạt động. Hãy thêm khoản chi đầu tiên trên Trang chủ nhé!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeItems.map((item) => {
                      const visual = resolveServiceVisual({
                        name: item.name,
                        category: item.category,
                        item_type: item.item_type,
                      });
                      const Icon = visual.icon;

                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 rounded-2xl border-2 bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-xl",
                                visual.bgClass
                              )}
                            >
                              <Icon className="size-4.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-foreground">
                                {item.name}
                              </p>
                              <p className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                                Hạn {formatDisplayDate(item.next_due_date)} •{" "}
                                {formatVND(item.my_share)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="xs"
                              variant="accent"
                              onClick={() => handleOpenGoogleCalendar(item)}
                              className="flex-1 sm:flex-none"
                            >
                              <ExternalLink className="size-3.5" />
                              Google Calendar
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => handleExportSingleIcs(item)}
                              title="Tải file .ics cho riêng khoản này"
                            >
                              <Download className="size-3.5 text-emerald-600" />
                              .ics
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <CalendarSyncGuideContent />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
