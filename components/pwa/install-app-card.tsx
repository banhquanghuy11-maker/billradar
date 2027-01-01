"use client";

import * as React from "react";
import { CheckCircle2, Download, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Button } from "@/components/ui/button";

const HOME_BANNER_DISMISS_KEY = "tingvi_v3_install_banner_dismissed";

interface InstallAppCardProps {
  variant?: "card" | "banner";
}

/**
 * Thẻ cài đặt TingVí ra màn hình chính (Android 1 chạm, iPhone 2 bước trực quan).
 * Không dùng bất kỳ thuật ngữ kỹ thuật nào.
 */
export function InstallAppCard({ variant = "card" }: InstallAppCardProps) {
  const {
    mounted,
    platform,
    isStandalone,
    justInstalled,
    canNativeInstall,
    triggerNativeInstall,
  } = usePwaInstall();

  const [dismissed, setDismissed] = React.useState(variant === "banner");
  const [showIosGuide, setShowIosGuide] = React.useState(false);
  const [installing, setInstalling] = React.useState(false);

  React.useEffect(() => {
    if (variant !== "banner") return;
    try {
      const hidden =
        window.localStorage.getItem(HOME_BANNER_DISMISS_KEY) === "1";
      setDismissed(hidden);
    } catch {
      setDismissed(false);
    }
  }, [variant]);

  if (!mounted) return null;

  if (variant === "banner" && (isStandalone || dismissed)) {
    return null;
  }

  function handleDismissBanner() {
    setDismissed(true);
    try {
      window.localStorage.setItem(HOME_BANNER_DISMISS_KEY, "1");
    } catch {
      // Bỏ qua
    }
  }

  async function handleInstallClick() {
    if (canNativeInstall) {
      setInstalling(true);
      try {
        const outcome = await triggerNativeInstall();
        if (outcome === "accepted") {
          handleDismissBanner();
        } else {
          setShowIosGuide(true);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowIosGuide((prev) => !prev);
  }

  // Phiên bản dải gợi ý 1 lần ở Trang chủ
  if (variant === "banner") {
    return (
      <div className="rounded-3xl border-2 border-emerald-200/90 bg-gradient-to-r from-[#E8FBF3] via-[#FFFBF5] to-[#FFE4EC]/70 p-3.5 shadow-[0_4px_0_0_rgba(16,185,129,0.14)] dark:border-emerald-800/70 dark:from-emerald-950/45 dark:via-[#1A202B] dark:to-rose-950/25">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-white dark:border-emerald-800 dark:bg-[#171C24]">
              <TingViMascot className="size-8" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-foreground">
                📲 Cài TingVí ra màn hình chính
              </p>
              <p className="truncate text-xs font-semibold text-muted-foreground">
                {platform === "ios"
                  ? "Mở siêu nhanh trong 2 bước trên iPhone"
                  : "Mở như ứng dụng gốc, ghi chi tiêu 1 chạm"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              disabled={installing}
              onClick={() => void handleInstallClick()}
            >
              {canNativeInstall ? (
                <>
                  <Download className="size-3.5" />
                  Cài ngay
                </>
              ) : (
                <>
                  <Smartphone className="size-3.5" />
                  {showIosGuide ? "Ẩn bước" : "Cách cài"}
                </>
              )}
            </Button>
            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label="Đóng gợi ý cài ứng dụng"
              className="flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {showIosGuide && (
          <div className="mt-3 grid grid-cols-2 gap-2 border-t-2 border-emerald-200/70 pt-3 dark:border-emerald-800/60">
            <div className="flex items-center gap-2 rounded-2xl border-2 border-border bg-card px-3 py-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                <Share className="size-4" />
              </span>
              <div className="min-w-0 text-[11px] leading-tight">
                <p className="font-black text-foreground">Bước 1</p>
                <p className="font-semibold text-muted-foreground">
                  {platform === "ios"
                    ? "Bấm nút Chia sẻ ở đáy"
                    : "Bấm dấu ⋮ góc trên"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border-2 border-border bg-card px-3 py-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <PlusSquare className="size-4" />
              </span>
              <div className="min-w-0 text-[11px] leading-tight">
                <p className="font-black text-foreground">Bước 2</p>
                <p className="font-semibold text-muted-foreground">
                  Chọn &ldquo;Thêm vào MH chính&rdquo;
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Phiên bản thẻ đầy đủ đặt trong trang Cài đặt
  return (
    <div className="rounded-3xl border-2 border-emerald-200/90 bg-gradient-to-br from-[#E8FBF3]/80 via-card to-[#FFFBF5] p-4 shadow-[0_4px_0_0_rgba(16,185,129,0.12)] dark:border-emerald-800/70 dark:from-emerald-950/35 dark:via-card dark:to-[#1A202B]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-white shadow-xs dark:border-emerald-800 dark:bg-[#171C24]">
            <TingViMascot className="size-9" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-black text-foreground">
              📲 Cài TingVí ra màn hình chính
            </h3>
            <p className="text-xs font-semibold text-muted-foreground">
              {isStandalone || justInstalled
                ? "Bạn đang mở TingVí ngay từ màn hình chính rồi!"
                : "Dùng mượt toàn màn hình, mở sổ ghi chi chỉ 1 chạm"}
            </p>
          </div>
        </div>

        {isStandalone || justInstalled ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200">
            <CheckCircle2 className="size-3.5" />
            Đã cài
          </span>
        ) : canNativeInstall ? (
          <Button
            type="button"
            size="sm"
            disabled={installing}
            onClick={() => void handleInstallClick()}
          >
            <Download className="size-4" />
            Cài 1 chạm
          </Button>
        ) : null}
      </div>

      {!isStandalone && !justInstalled && !canNativeInstall && (
        <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex items-center gap-2.5 rounded-2xl border-2 border-border bg-card px-3 py-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              <Share className="size-4" />
            </span>
            <div className="min-w-0 text-xs">
              <p className="font-black text-foreground">
                1. {platform === "ios" ? "Bấm biểu tượng Chia sẻ" : "Bấm menu góc trên"}
              </p>
              <p className="font-semibold text-muted-foreground">
                {platform === "ios"
                  ? "Nằm ở thanh dưới của trình duyệt iPhone"
                  : "Biểu tượng 3 chấm dọc trên trình duyệt"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-2xl border-2 border-border bg-card px-3 py-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <PlusSquare className="size-4" />
            </span>
            <div className="min-w-0 text-xs">
              <p className="font-black text-foreground">
                2. Thêm vào màn hình chính
              </p>
              <p className="font-semibold text-muted-foreground">
                Bấm &ldquo;Thêm&rdquo; là có ngay biểu tượng TingVí
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
