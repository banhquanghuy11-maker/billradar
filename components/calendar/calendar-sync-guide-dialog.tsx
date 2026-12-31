"use client";

import * as React from "react";
import { CalendarSync, CheckCircle2, Smartphone } from "lucide-react";
import { cn } from "cn";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type SyncPlatformTab = "ios" | "android";

function detectInitialPlatform(): SyncPlatformTab {
  if (typeof navigator === "undefined") return "ios";
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return "android";
  return "ios";
}

/**
 * Nội dung hướng dẫn chi tiết cách đồng bộ file .ics và Google Calendar
 * cho iPhone (Apple Calendar) & Android (Google Calendar / Samsung Calendar).
 */
export function CalendarSyncGuideContent() {
  const [platform, setPlatform] = React.useState<SyncPlatformTab>("ios");

  React.useEffect(() => {
    setPlatform(detectInitialPlatform());
  }, []);

  return (
    <div className="space-y-4">
      {/* 2 tab chọn hệ điều hành */}
      <div
        role="tablist"
        aria-label="Chọn điện thoại để xem hướng dẫn đồng bộ lịch"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 bg-muted/40 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={platform === "ios"}
          onClick={() => setPlatform("ios")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-2.5 py-1.5 text-xs sm:text-sm font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
            platform === "ios"
              ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Smartphone className="size-4 shrink-0" />
          <span>iPhone (Apple Calendar)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={platform === "android"}
          onClick={() => setPlatform("android")}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-2.5 py-1.5 text-xs sm:text-sm font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
            platform === "android"
              ? "border-pink-600 border-b-pink-700 bg-pink-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Smartphone className="size-4 shrink-0" />
          <span>Android (Google / Samsung)</span>
        </button>
      </div>

      {/* Tab iPhone (Apple Calendar) */}
      {platform === "ios" && (
        <div className="space-y-2.5">
          {[
            {
              step: "1",
              title: "Mở TingVí bằng trình duyệt Safari",
              body: "Nếu bạn mở link bên trong Zalo, Messenger hoặc Facebook, hãy bấm dấu ⋯ ở góc trên phải rồi chọn \"Mở bằng Safari\" để iPhone tự nhận file lịch.",
            },
            {
              step: "2",
              title: "Bấm \"Tải file lịch (.ics)\" → chọn Tải về / Xem",
              body: "Chạm nút \"Xuất toàn bộ lịch (.ics)\" hoặc chọn tải file lịch trên từng khoản chi, sau đó bấm Xem / Tải về khi Safari hỏi.",
            },
            {
              step: "3",
              title: "Bấm \"Thêm tất cả (Add All)\" ở góc trên cùng",
              body: "iPhone sẽ tự mở màn hình xem trước toàn bộ các lịch hóa đơn — chỉ cần bấm Thêm tất cả là tự đồng bộ vào ứng dụng Lịch mặc định và tự rung chuông nhắc kể cả khi bạn không mở web!",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="flex items-start gap-3 rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/45 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/25"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-black text-white">
                {item.step}
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-xs sm:text-sm font-black text-foreground">
                  {item.title}
                </p>
                <p className="text-xs font-medium leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab Android (Google Calendar / Samsung Calendar) */}
      {platform === "android" && (
        <div className="space-y-3">
          {/* Cách 1: Nhanh nhất cho từng khoản */}
          <div className="rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/50 p-3.5 space-y-1.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
            <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-4 shrink-0" />
              1. Cách nhanh nhất cho từng khoản (1 chạm)
            </p>
            <p className="text-xs font-medium leading-relaxed text-muted-foreground">
              Bấm nút <strong>Thêm vào lịch → Mở nhanh Google Calendar</strong> trên khoản chi. Ứng dụng Lịch sẽ tự bật sẵn tiêu đề, ngày giờ và chu kỳ lặp — bạn chỉ cần bấm <strong>Lưu</strong> là xong ngay!
            </p>
          </div>

          {/* Cách 2: Nhập toàn bộ nhiều khoản từ file .ics */}
          <div className="rounded-2xl border-2 border-pink-200/80 bg-pink-50/45 p-3.5 space-y-2.5 dark:border-pink-900/60 dark:bg-pink-950/20">
            <p className="text-xs sm:text-sm font-black text-pink-700 dark:text-pink-300">
              2. Nhập toàn bộ nhiều khoản từ file .ics
            </p>

            <div className="rounded-xl border bg-card p-3 space-y-1">
              <p className="text-xs font-extrabold text-foreground">
                • Nếu dùng điện thoại Samsung:
              </p>
              <p className="text-xs font-medium leading-relaxed text-muted-foreground">
                Mở app <strong>File của bạn (My Files)</strong>, chạm vào tệp{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                  tingvi-lich-chi-tieu.ics
                </code>{" "}
                vừa tải → chọn mở bằng <strong>Samsung Calendar</strong> → bấm{" "}
                <strong>Thêm tất cả</strong>.
              </p>
            </div>

            <div className="rounded-xl border bg-card p-3 space-y-1">
              <p className="text-xs font-extrabold text-foreground">
                • Nếu dùng Google Calendar:
              </p>
              <p className="text-xs font-medium leading-relaxed text-muted-foreground">
                App Google Calendar trên Android hiện chưa hỗ trợ mở trực tiếp file <code>.ics</code> — hãy mở{" "}
                <strong>calendar.google.com</strong> trên <strong>Chrome</strong>{" "}
                (bật chế độ <em>Trang web cho máy tính</em>), vào biểu tượng{" "}
                <strong>Bánh răng (Cài đặt) → Nhập và xuất → Chọn tệp từ máy tính</strong>{" "}
                rồi chọn tệp <code>.ics</code> vừa tải là lịch sẽ tự đồng bộ ngược về app điện thoại trong vài giây!
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface CalendarSyncGuideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CalendarSyncGuideDialog({
  open,
  onOpenChange,
}: CalendarSyncGuideDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <CalendarSync className="size-5 text-primary" />
              <span>Hướng dẫn đồng bộ vào Lịch điện thoại</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Đưa toàn bộ lịch hóa đơn &amp; gói dùng thử TingVí vào lịch gốc iPhone hoặc Android để nhận chuông nhắc tự động.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain px-4 py-2 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pb-6">
          <CalendarSyncGuideContent />
        </div>
      </DialogContent>
    </Dialog>
  );
}
