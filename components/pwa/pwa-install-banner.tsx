"use client";

import * as React from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Button } from "@/components/ui/button";

const DISMISS_STORAGE_KEY = "tingvi_install_banner_dismissed";

interface PwaInstallBannerProps {
  onOpenInstallGuide: () => void;
}

export function PwaInstallBanner({
  onOpenInstallGuide,
}: PwaInstallBannerProps) {
  const { mounted, isStandalone, canNativeInstall, triggerNativeInstall } =
    usePwaInstall();
  const [dismissed, setDismissed] = React.useState(true);

  React.useEffect(() => {
    try {
      const hidden = window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1";
      setDismissed(hidden);
    } catch {
      setDismissed(false);
    }
  }, []);

  // Tự động ẨN hoàn toàn nếu chưa mount, đã cài app standalone hoặc người dùng đã bấm X
  if (!mounted || isStandalone || dismissed) {
    return null;
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  async function handleAction() {
    if (canNativeInstall) {
      const outcome = await triggerNativeInstall();
      if (outcome !== "accepted") {
        onOpenInstallGuide();
      }
      return;
    }
    onOpenInstallGuide();
  }

  return (
    <div className="mb-4 flex items-center justify-between gap-2.5 rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-pink-50 px-3 py-2.5 shadow-xs dark:border-emerald-900/70 dark:from-emerald-950/40 dark:via-card dark:to-pink-950/20">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white ring-2 ring-emerald-200 dark:bg-slate-900 dark:ring-emerald-800">
          <TingViMascot className="size-7" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs sm:text-sm font-extrabold text-foreground">
            Cài TingVí về điện thoại để nhận chuông nhắc
          </p>
          <p className="hidden sm:block text-[11px] font-semibold text-muted-foreground">
            Mở nhanh từ màn hình chính &amp; không bỏ lỡ hạn đóng tiền hay gói dùng thử.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          type="button"
          size="xs"
          onClick={() => void handleAction()}
        >
          {canNativeInstall ? (
            <>
              <Download className="size-3" />
              Cài ngay
            </>
          ) : (
            <>
              <Smartphone className="size-3" />
              Xem cách cài
            </>
          )}
        </Button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Ẩn gợi ý cài ứng dụng"
          className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
