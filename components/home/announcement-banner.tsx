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
        "border-rose-200/80 bg-rose-50/80 text-rose-950 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-100",
      icon: "bg-rose-600 text-white",
      cta: "bg-rose-600 text-white hover:bg-rose-700",
    };
  }
  if (tone === "cream") {
    return {
      wrapper:
        "border-amber-200/80 bg-amber-50/80 text-amber-950 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-100",
      icon: "bg-amber-600 text-white",
      cta: "bg-amber-600 text-white hover:bg-amber-700",
    };
  }
  return {
    wrapper:
      "border-emerald-200/80 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-100",
    icon: "bg-emerald-600 text-white",
    cta: "bg-emerald-600 text-white hover:bg-emerald-700",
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
