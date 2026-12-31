"use client";

import * as React from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";
import {
  usePwaInstall,
  type InAppBrowserType,
} from "@/hooks/use-pwa-install";
import { Button } from "@/components/ui/button";

const APP_NAMES: Record<Exclude<InAppBrowserType, null>, string> = {
  zalo: "Zalo",
  messenger: "Messenger",
  facebook: "Facebook",
};

async function copyCurrentUrl(): Promise<boolean> {
  const url = window.location.href;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fallback cho WebView Zalo/Facebook cũ
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = url;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export function InAppBrowserBanner({ className }: { className?: string }) {
  const { mounted, inAppBrowser, platform } = usePwaInstall();
  const [copied, setCopied] = React.useState(false);

  if (!mounted || !inAppBrowser) {
    return null;
  }

  const browserLabel = APP_NAMES[inAppBrowser];
  const targetBrowser = platform === "ios" ? "Mở bằng Safari" : "Mở bằng Chrome";

  async function handleCopy() {
    const ok = await copyCurrentUrl();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <div
      role="alert"
      className={`mb-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-3.5 text-amber-950 shadow-xs dark:border-amber-800 dark:bg-amber-950/45 dark:text-amber-100 ${className ?? ""}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-black">
              Bạn đang mở TingVí bên trong {browserLabel}
            </p>
            <p className="text-xs font-semibold leading-relaxed">
              Để đăng nhập Google mượt và cài App nhận thông báo, hãy bấm dấu{" "}
              <strong className="rounded bg-amber-200/90 px-1.5 py-0.5 text-amber-950 dark:bg-amber-900 dark:text-amber-100">
                •••
              </strong>{" "}
              ở góc trên → chọn <strong>{targetBrowser}</strong>, hoặc sao chép link dán vào trình duyệt:
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleCopy()}
            className="w-full sm:w-auto border-amber-300 border-b-amber-400 bg-white text-amber-950 hover:bg-amber-100/60"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-emerald-600" />
                Đã sao chép link!
              </>
            ) : (
              <>
                <Copy className="size-3.5" />
                Sao chép link
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
