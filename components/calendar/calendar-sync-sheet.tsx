"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  Hand,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { cn } from "cn";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import {
  buildCalendarFeedIcs,
  buildGoogleCalendarUrl,
  triggerIcsDownload,
} from "@/src/lib/ics";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import type { RecurringItemDTO } from "@/components/items/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CalendarFeedLinks {
  httpsUrl: string;
  webcalUrl: string;
  googleSubscribeUrl: string;
}

interface DeviceEnv {
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
}

function detectDeviceEnv(): DeviceEnv {
  if (typeof navigator === "undefined") {
    return { isIOS: false, isAndroid: false, isInAppBrowser: false };
  }
  const ua = navigator.userAgent || "";
  const isIPadOS =
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || isIPadOS;
  const isAndroid = /Android/i.test(ua);
  const isInAppBrowser =
    /Zalo|FBAN|FBAV|FB_IAB|Messenger|Line\/|TikTok|BytedanceWebview|Instagram/i.test(
      ua
    );
  return { isIOS, isAndroid, isInAppBrowser };
}

interface CalendarSyncSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: RecurringItemDTO[];
  reminderHour?: number;
  onToast?: (msg: string) => void;
}

/**
 * Bottom Sheet Đồng bộ Lịch 1 chạm — siêu tối giản, tự nhận diện iPhone / Android / Desktop
 * và cảnh báo gọn khi mở trong trình duyệt Zalo / Messenger / Facebook.
 */
export function CalendarSyncSheet({
  open,
  onOpenChange,
  items,
  reminderHour = 8,
  onToast,
}: CalendarSyncSheetProps) {
  const [device, setDevice] = React.useState<DeviceEnv>({
    isIOS: false,
    isAndroid: false,
    isInAppBrowser: false,
  });
  const [links, setLinks] = React.useState<CalendarFeedLinks | null>(null);
  const [loadingLinks, setLoadingLinks] = React.useState(false);
  const [linkError, setLinkError] = React.useState<string | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<"page" | "feed" | null>(
    null
  );

  React.useEffect(() => {
    setDevice(detectDeviceEnv());
  }, []);

  const fetchCalendarLinks = React.useCallback(async () => {
    setLoadingLinks(true);
    setLinkError(null);
    try {
      const res = await fetch("/api/calendar/token", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLinkError(json.error || "Không tạo được link lịch.");
        return;
      }
      if (json.httpsUrl && json.webcalUrl && json.googleSubscribeUrl) {
        setLinks({
          httpsUrl: json.httpsUrl,
          webcalUrl: json.webcalUrl,
          googleSubscribeUrl: json.googleSubscribeUrl,
        });
      } else {
        setLinkError("Dữ liệu link lịch không hợp lệ.");
      }
    } catch {
      setLinkError("Lỗi mạng khi lấy link lịch.");
    } finally {
      setLoadingLinks(false);
    }
  }, []);

  React.useEffect(() => {
    if (open && !links && !loadingLinks) {
      void fetchCalendarLinks();
    }
  }, [open, links, loadingLinks, fetchCalendarLinks]);

  const nearestItems = React.useMemo(
    () =>
      items
        .filter((it) => it.status === "active")
        .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))
        .slice(0, 5),
    [items]
  );

  const activeItems = React.useMemo(
    () =>
      items
        .filter((it) => it.status === "active")
        .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)),
    [items]
  );

  async function copyText(text: string, key: "page" | "feed", toastMsg: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast?.(toastMsg);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      onToast?.("Không sao chép được, hãy giữ để copy thủ công.");
    }
  }

  function handleDownloadIcs() {
    if (activeItems.length === 0) {
      onToast?.("Chưa có khoản chi đang hoạt động.");
      return;
    }
    const ics = buildCalendarFeedIcs(activeItems, { reminderHour });
    triggerIcsDownload(ics, "tingvi-lich.ics");
    onToast?.(`Đã tải tingvi-lich.ics (${activeItems.length} khoản)!`);
  }

  const primaryBtnClass =
    "inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600 border-b-4 border-b-emerald-700 bg-emerald-500 px-4 py-3 text-sm font-black text-white shadow-sm transition-all hover:bg-emerald-500/95 active:translate-y-0.5 active:border-b-2 active:scale-[0.99] cursor-pointer";

  const secondaryBtnClass =
    "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 border-border border-b-4 bg-card px-3 py-2 text-xs font-extrabold text-foreground transition-all hover:bg-muted/60 active:translate-y-0.5 active:border-b-2 cursor-pointer";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-5 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-xs">
                <Calendar className="size-4" />
              </span>
              <span>Đồng bộ Lịch</span>
            </DialogTitle>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 pt-1 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-5 md:pb-5">
          {/* Cảnh báo trình duyệt Zalo / Messenger / Facebook */}
          {device.isInAppBrowser && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-3 py-2.5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-extrabold leading-tight">
                  Mở bằng Safari / Chrome để thêm lịch
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    window.location.href,
                    "page",
                    "Đã chép link — dán vào Safari hoặc Chrome nhé!"
                  )
                }
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl border border-amber-400 bg-white px-2.5 py-1.5 text-[11px] font-black text-amber-900 active:scale-95 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100 cursor-pointer"
              >
                {copiedKey === "page" ? (
                  <>
                    <Check className="size-3.5 text-emerald-600" />
                    <span>Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>Copy link</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Thanh minh họa 3 bước nằm ngang bằng icon */}
          <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 rounded-2xl border-2 bg-muted/35 px-2.5 py-3 text-center">
            <div className="flex flex-col items-center gap-1.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                <Hand className="size-4.5" />
              </span>
              <span className="text-[11px] font-extrabold text-foreground leading-tight">
                Bấm nút
              </span>
            </div>

            <ArrowRight className="size-3.5 text-muted-foreground/70" />

            <div className="flex flex-col items-center gap-1.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400">
                <CalendarCheck2 className="size-4.5" />
              </span>
              <span className="text-[11px] font-extrabold text-foreground leading-tight">
                Chọn Đăng ký
              </span>
            </div>

            <ArrowRight className="size-3.5 text-muted-foreground/70" />

            <div className="flex flex-col items-center gap-1.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                <BellRing className="size-4.5" />
              </span>
              <span className="text-[11px] font-extrabold text-foreground leading-tight">
                Tự nhắc
              </span>
            </div>
          </div>

          {/* Vùng nút hành động chính theo thiết bị */}
          {loadingLinks ? (
            <div className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-muted/20 text-xs font-bold text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-emerald-500" />
              <span>Đang tạo link lịch...</span>
            </div>
          ) : linkError ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              <span className="text-xs font-bold truncate">{linkError}</span>
              <button
                type="button"
                onClick={() => void fetchCalendarLinks()}
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-[11px] font-black text-white active:scale-95 cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : links ? (
            <>
              {device.isIOS ? (
                /* ================= iPHONE / iPAD ================= */
                <div className="space-y-2.5">
                  <a href={links.webcalUrl} className={primaryBtnClass}>
                    <CalendarPlus className="size-5 shrink-0" />
                    <span>Đăng ký Lịch iPhone</span>
                  </a>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={links.googleSubscribeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={secondaryBtnClass}
                    >
                      <ExternalLink className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                      <span className="truncate">Google Calendar</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleDownloadIcs}
                      disabled={activeItems.length === 0}
                      className={cn(
                        secondaryBtnClass,
                        activeItems.length === 0 && "opacity-50"
                      )}
                    >
                      <Download className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="truncate">Tải file .ics</span>
                    </button>
                  </div>
                </div>
              ) : device.isAndroid ? (
                /* ================= ANDROID ================= */
                <div className="space-y-3">
                  <a
                    href={links.googleSubscribeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={primaryBtnClass}
                  >
                    <CalendarPlus className="size-5 shrink-0" />
                    <span>Thêm vào Google Calendar</span>
                  </a>
                </div>
              ) : (
                /* ================= DESKTOP ================= */
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <a
                      href={links.googleSubscribeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={primaryBtnClass}
                    >
                      <ExternalLink className="size-4 shrink-0" />
                      <span>Google Calendar</span>
                    </a>
                    <a
                      href={links.webcalUrl}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-sky-600 border-b-4 border-b-sky-700 bg-sky-500 px-4 py-3 text-sm font-black text-white shadow-sm transition-all hover:bg-sky-500/95 active:translate-y-0.5 active:border-b-2 cursor-pointer"
                    >
                      <CalendarPlus className="size-4 shrink-0" />
                      <span>Apple / Outlook</span>
                    </a>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          links.httpsUrl,
                          "feed",
                          "Đã sao chép link lịch (.ics)!"
                        )
                      }
                      className={secondaryBtnClass}
                    >
                      {copiedKey === "feed" ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="size-3.5 text-muted-foreground" />
                      )}
                      <span className="truncate">
                        {copiedKey === "feed" ? "Đã chép link" : "Sao chép link (.ics)"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadIcs}
                      disabled={activeItems.length === 0}
                      className={cn(
                        secondaryBtnClass,
                        activeItems.length === 0 && "opacity-50"
                      )}
                    >
                      <Download className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="truncate">Tải file .ics</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : null}

          {/* Danh sách 5 khoản sắp đến hạn thêm nhanh Google Calendar (ưu tiên Android & Desktop) */}
          {!device.isIOS && nearestItems.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                Thêm lẻ nhanh
              </p>
              <div className="space-y-1.5">
                {nearestItems.map((item) => {
                  const visual = resolveServiceVisual({
                    name: item.name,
                    category: item.category,
                    item_type: item.item_type,
                  });
                  const Icon = visual.icon;
                  const gcalUrl = buildGoogleCalendarUrl(item, { reminderHour });

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border-2 bg-card px-2.5 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-xl",
                            visual.bgClass
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-foreground">
                            {item.name}
                          </p>
                          <p className="truncate text-[11px] font-semibold text-muted-foreground tabular-nums">
                            {formatDisplayDate(item.next_due_date)} ·{" "}
                            {formatVND(item.my_share)}
                          </p>
                        </div>
                      </div>

                      <a
                        href={gcalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl border-2 border-emerald-600 border-b-3 border-b-emerald-700 bg-emerald-500 px-2.5 py-1 text-xs font-black text-white active:translate-y-0.5 active:border-b-2"
                      >
                        <span>+ Lịch</span>
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Nút phụ sao chép link .ics gọn dưới cùng cho Android / iOS */}
          {links && (device.isAndroid || device.isIOS) && (
            <div className="pt-0.5 text-center">
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    links.httpsUrl,
                    "feed",
                    "Đã sao chép link lịch (.ics)!"
                  )
                }
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground active:scale-95 cursor-pointer"
              >
                {copiedKey === "feed" ? (
                  <>
                    <Check className="size-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Đã sao chép link lịch
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>Sao chép link lịch (.ics)</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
