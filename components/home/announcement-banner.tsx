"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Megaphone, X } from "lucide-react";
import { cn } from "cn";

export interface ActiveAnnouncement {
  id: string;
  title: string;
  message: string;
  cta_label: string | null;
  cta_href: string | null;
  tone: string;
  updated_at?: string;
}

const DISMISS_PREFIX = "tingvi_announcement_dismissed_";

function getToneClasses(tone: string) {
  if (tone === "pink") {
    return {
      wrapper:
        "border-rose-200 bg-gradient-to-r from-[#FFE4EC] via-[#FFF6F9] to-[#FEF3C7]/60 text-rose-950 dark:border-rose-800/80 dark:from-rose-950/55 dark:via-[#241A24] dark:to-amber-950/25 dark:text-rose-100",
      icon: "bg-rose-500 text-white",
      cta: "border-rose-600 border-b-rose-700 bg-rose-500 text-white hover:bg-rose-400",
    };
  }
  if (tone === "cream") {
    return {
      wrapper:
        "border-amber-200 bg-gradient-to-r from-[#FEF3C7] via-[#FFFBF5] to-[#FFE4EC]/50 text-amber-950 dark:border-amber-800/80 dark:from-amber-950/50 dark:via-[#231F18] dark:to-rose-950/20 dark:text-amber-100",
      icon: "bg-amber-500 text-white",
      cta: "border-amber-600 border-b-amber-700 bg-amber-500 text-white hover:bg-amber-400",
    };
  }
  return {
    wrapper:
      "border-emerald-200 bg-gradient-to-r from-[#E8FBF3] via-[#F4FFFA] to-[#E0F2FE]/60 text-emerald-950 dark:border-emerald-800/80 dark:from-emerald-950/55 dark:via-[#162321] dark:to-sky-950/30 dark:text-emerald-100",
    icon: "bg-emerald-500 text-white",
    cta: "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white hover:bg-emerald-400",
  };
}

export function AnnouncementBanner() {
  const [announcements, setAnnouncements] = React.useState<ActiveAnnouncement[]>([]);
  const [dismissedIds, setDismissedIds] = React.useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch("/api/announcements/active", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.announcements)) return;
        const list = json.announcements as ActiveAnnouncement[];
        const dismissed = new Set<string>();
        for (const item of list) {
          try {
            if (window.localStorage.getItem(`${DISMISS_PREFIX}${item.id}`) === "1") {
              dismissed.add(item.id);
            }
          } catch {
            // Bỏ qua
          }
        }
        setDismissedIds(dismissed);
        setAnnouncements(list);
      })
      .catch(() => {
        // Không làm gián đoạn Trang chủ
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = announcements.find((item) => !dismissedIds.has(item.id));
  if (!visible) return null;

  const theme = getToneClasses(visible.tone);
  const ctaHref = visible.cta_href?.trim() || "";
  const isCopyAction = ctaHref.toLowerCase().startsWith("copy:");
  const copyValue = isCopyAction ? ctaHref.slice(5).trim() : "";

  function handleDismiss(id: string) {
    setDismissedIds((prev) => new Set(prev).add(id));
    try {
      window.localStorage.setItem(`${DISMISS_PREFIX}${id}`, "1");
    } catch {
      // Bỏ qua
    }
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Bỏ qua
    }
  }

  return (
    <div
      role="region"
      aria-label="Thông báo từ TingVí"
      className={cn(
        "rounded-3xl border-2 px-3.5 py-3 shadow-[0_4px_0_0_rgba(180,165,142,0.14)] dark:shadow-[0_4px_0_0_rgba(0,0,0,0.3)]",
        theme.wrapper
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            className={cn(
              "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-2xl shadow-xs",
              theme.icon
            )}
          >
            <Megaphone className="size-4" />
          </span>

          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-black leading-snug">{visible.title}</p>
            {visible.message && (
              <p className="text-xs font-semibold opacity-90 leading-relaxed">
                {visible.message}
              </p>
            )}

            {visible.cta_label && ctaHref && (
              <div className="pt-1.5">
                {isCopyAction ? (
                  <button
                    type="button"
                    onClick={() => void handleCopy(visible.id, copyValue)}
                    className={cn(
                      "inline-flex min-h-8 items-center gap-1.5 rounded-full border-2 border-b-3 px-3 py-1 text-xs font-black transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                      theme.cta
                    )}
                  >
                    {copiedId === visible.id ? (
                      <>
                        <Check className="size-3.5" />
                        Đã chép {copyValue}
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        {visible.cta_label}
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href={ctaHref}
                    className={cn(
                      "inline-flex min-h-8 items-center gap-1.5 rounded-full border-2 border-b-3 px-3 py-1 text-xs font-black transition-all active:border-b-0 active:translate-y-0.5",
                      theme.cta
                    )}
                  >
                    <span>{visible.cta_label}</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleDismiss(visible.id)}
          aria-label="Đóng thông báo"
          className="flex size-7 shrink-0 items-center justify-center rounded-xl opacity-70 transition-opacity hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10 cursor-pointer"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
