"use client";

import * as React from "react";
import { Download, Plus, Share2, Smartphone } from "lucide-react";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function HomeInstallButton() {
  const {
    mounted,
    platform,
    inAppBrowser,
    isStandalone,
    canNativeInstall,
    triggerNativeInstall,
  } = usePwaInstall();
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [installing, setInstalling] = React.useState(false);

  if (!mounted || isStandalone) return null;

  async function handleInstallClick() {
    if (!canNativeInstall) {
      setGuideOpen(true);
      return;
    }

    setInstalling(true);
    try {
      const outcome = await triggerNativeInstall();
      if (outcome === "unavailable") setGuideOpen(true);
    } finally {
      setInstalling(false);
    }
  }

  const steps =
    platform === "ios"
      ? [
          {
            icon: <Share2 className="size-4" />,
            text: "Chạm biểu tượng Chia sẻ ở thanh dưới Safari.",
          },
          {
            icon: <Plus className="size-4" />,
            text: 'Chọn "Thêm vào MH chính" rồi xác nhận.',
          },
        ]
      : platform === "android"
        ? [
            {
              icon: <Download className="size-4" />,
              text: "Mở menu ⋮ trên trình duyệt.",
            },
            {
              icon: <Plus className="size-4" />,
              text: 'Chọn "Thêm vào màn hình chính" hoặc "Cài đặt ứng dụng".',
            },
          ]
        : [
            {
              icon: <Download className="size-4" />,
              text: "Chọn biểu tượng cài đặt cạnh thanh địa chỉ.",
            },
            {
              icon: <Plus className="size-4" />,
              text: 'Chọn "Cài đặt TingVí".',
            },
          ];

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        disabled={installing}
        aria-label="Tải app"
        title="Tải app"
        className="flex size-9 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-50 active:scale-95 disabled:opacity-60 cursor-pointer dark:border-white/10 dark:bg-[#131A26] dark:text-slate-300 dark:hover:bg-slate-800"
      >
        {installing ? (
          <Smartphone className="size-4 animate-pulse text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Download className="size-4 text-emerald-600 dark:text-emerald-400" />
        )}
      </button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="fixed inset-x-3 bottom-3 top-auto left-1/2 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 translate-y-0 rounded-3xl p-4 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-9 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Smartphone className="size-5" />
              </span>
              Tải app
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold leading-relaxed">
              {inAppBrowser
                ? "Hãy mở liên kết này bằng Safari hoặc Chrome, rồi làm theo 2 bước:"
                : "Chỉ mất vài giây để thêm TingVí vào màn hình chính:"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5">
            {steps.map((step, index) => (
              <div
                key={step.text}
                className="flex items-center gap-3 rounded-2xl border border-border bg-muted/35 p-3"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-card text-emerald-600 shadow-xs dark:text-emerald-400">
                  {step.icon}
                </span>
                <p className="text-xs font-bold leading-relaxed text-foreground">
                  <span className="mr-1 text-muted-foreground">
                    {index + 1}.
                  </span>
                  {step.text}
                </p>
              </div>
            ))}
          </div>

          <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-center text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            Mở nhanh 1 chạm như app thật &amp; nhận nhắc hạn trả góp.
          </p>

          <Button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="w-full font-black"
          >
            Đã hiểu
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
