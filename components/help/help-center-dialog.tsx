"use client";

import * as React from "react";
import {
  BellRing,
  BookOpen,
  CalendarSync,
  MessageSquareHeart,
  QrCode,
  Radar,
  RotateCcw,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { cn } from "cn";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { CalendarSyncGuideContent } from "@/components/calendar/calendar-sync-guide-dialog";
import { PwaInstallGuide } from "@/components/pwa/pwa-install-guide";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type HelpCenterTab = "guide" | "install" | "sync";

interface HelpCenterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: HelpCenterTab;
  onRestartOnboarding?: () => void;
  onOpenFeedback?: () => void;
}

const GUIDE_CARDS = [
  {
    step: "1",
    title: "Đọc Radar & Sức khỏe ví",
    description:
      "Thẻ Sức khỏe ví tự đổi màu theo mức chi tháng: Xanh (< 75% an toàn), Cam (75–100% cần chú ý), Đỏ (> 100% hoặc có khoản đến hạn hôm nay). Dùng 3 tab Tất cả / Cá nhân / Chia nhóm để tách riêng chi tiêu của mình và tiền share cùng bạn.",
    icon: Radar,
    iconBg: "bg-emerald-500 text-white",
    cardBorder:
      "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/25",
  },
  {
    step: "2",
    title: "Chặn gói Dùng thử (Trial) quên hủy",
    description:
      "Chọn loại 'Dùng thử' khi thêm các gói AI, nhạc, phim... TingVí sẽ đưa lên nhóm Khẩn cấp trước 2 ngày và nhắc chuông sớm. Khi không dùng nữa, bấm 'Hủy gói' để mở link hủy rồi chọn 'Đánh dấu đã hủy' trong menu ⋯.",
    icon: ShieldAlert,
    iconBg: "bg-amber-500 text-white",
    cardBorder:
      "border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/25",
  },
  {
    step: "3",
    title: "Chia tiền phòng / share gói bằng VietQR",
    description:
      "Chỉ cần điền tài khoản ngân hàng 1 lần ở mục Cài đặt (hoặc nhập ngay trong thẻ QR). Với khoản có từ 2 người chia, bấm 'QR chia tiền' để hiện Thẻ chia tiền có sẵn mã VietQR miễn phí và nút copy mẫu tin nhắn gửi thẳng Zalo.",
    icon: QrCode,
    iconBg: "bg-pink-500 text-white",
    cardBorder:
      "border-pink-200 bg-pink-50/50 dark:border-pink-900 dark:bg-pink-950/25",
  },
  {
    step: "4",
    title: "Nhận chuông nhắc 08:00 sáng mỗi ngày",
    description:
      "Cài TingVí ra màn hình chính (tab Tải App bên cạnh) rồi vào Cài đặt bật Thông báo đẩy (Web Push) và Email. Hệ thống sẽ tự động nhắc trước hạn 08:00 sáng mỗi ngày và không bao giờ gửi trùng.",
    icon: BellRing,
    iconBg: "bg-sky-500 text-white",
    cardBorder:
      "border-sky-200 bg-sky-50/50 dark:border-sky-900 dark:bg-sky-950/25",
  },
];

export function HelpCenterDialog({
  open,
  onOpenChange,
  initialTab = "guide",
  onRestartOnboarding,
  onOpenFeedback,
}: HelpCenterDialogProps) {
  const [activeTab, setActiveTab] = React.useState<HelpCenterTab>(initialTab);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-xl overflow-hidden">
        <div className="shrink-0 space-y-3 px-4 pt-1 pb-3 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 ring-2 ring-emerald-200 dark:bg-emerald-950/50 dark:ring-emerald-800">
                <TingViMascot className="size-8" />
              </div>
              <div>
                <DialogTitle className="text-lg font-black">
                  Trung tâm Hướng dẫn TingVí
                </DialogTitle>
                <DialogDescription className="text-xs font-semibold">
                  Nắm trọn cách dùng trong 1 phút và cách cài app ra màn hình chính.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* 3 Tab chính nổi khối */}
        <div className="shrink-0 px-4 pb-2 md:px-6">
          <div
            role="tablist"
            aria-label="Mục hướng dẫn"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 bg-muted/40 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "guide"}
              onClick={() => setActiveTab("guide")}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border-2 border-b-4 px-2 py-2 text-[11px] sm:text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                activeTab === "guide"
                  ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                  : "border-transparent border-b-transparent bg-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <BookOpen className="size-3.5 shrink-0" />
              <span className="truncate">Cách dùng</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "install"}
              onClick={() => setActiveTab("install")}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border-2 border-b-4 px-2 py-2 text-[11px] sm:text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                activeTab === "install"
                  ? "border-pink-600 border-b-pink-700 bg-pink-500 text-white"
                  : "border-transparent border-b-transparent bg-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <Smartphone className="size-3.5 shrink-0" />
              <span className="truncate">Tải App</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "sync"}
              onClick={() => setActiveTab("sync")}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border-2 border-b-4 px-2 py-2 text-[11px] sm:text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                activeTab === "sync"
                  ? "border-sky-600 border-b-sky-700 bg-sky-500 text-white"
                  : "border-transparent border-b-transparent bg-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <CalendarSync className="size-3.5 shrink-0" />
              <span className="truncate">Đồng bộ Lịch</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pb-6">

        {/* Tab 1: Cách dùng trong 1 phút */}
        {activeTab === "guide" && (
          <div className="space-y-3 pt-1">
            {GUIDE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.step}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border-2 p-3.5",
                    card.cardBorder
                  )}
                >
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl shadow-xs",
                      card.iconBg
                    )}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-extrabold text-foreground">
                      {card.step}. {card.title}
                    </p>
                    <p className="text-xs font-medium leading-relaxed text-muted-foreground">
                      {card.description}
                    </p>
                  </div>
                </div>
              );
            })}

            {(onRestartOnboarding || onOpenFeedback) && (
              <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                {onOpenFeedback && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="flex-1"
                    onClick={() => {
                      onOpenChange(false);
                      onOpenFeedback();
                    }}
                  >
                    <MessageSquareHeart className="size-4" />
                    Góp ý / Báo lỗi
                  </Button>
                )}

                {onRestartOnboarding && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="flex-1"
                    onClick={() => {
                      onOpenChange(false);
                      onRestartOnboarding();
                    }}
                  >
                    <RotateCcw className="size-4" />
                    Mở lại hướng dẫn người mới
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Tải App về máy (PWA Install Guide) */}
        {activeTab === "install" && (
          <div className="pt-1">
            <PwaInstallGuide />
          </div>
        )}

        {/* Tab 3: Đồng bộ vào Lịch điện thoại (.ics + Google Calendar) */}
        {activeTab === "sync" && (
          <div className="pt-1">
            <CalendarSyncGuideContent />
          </div>
        )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
