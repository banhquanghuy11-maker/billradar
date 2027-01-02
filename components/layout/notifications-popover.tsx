"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Gift, Sparkles, UserPlus } from "lucide-react";
import { cn } from "cn";
import { useMascot } from "@/components/mascot/mascot-context";

interface InAppNotificationDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

function formatShortTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function NotificationsPopover() {
  const router = useRouter();
  const { openLuckyWheel, triggerMascotExcited } = useMascot();

  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<InAppNotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const list = (json.notifications ?? []) as InAppNotificationDTO[];
      setItems(list);
      const nextUnread = Number(json.unread_count ?? 0);
      setUnreadCount(nextUnread);

      // Nếu có thông báo vừa được trao thưởng thật -> làm Bé Ví hào hứng!
      if (list.some((n) => !n.is_read && n.type === "payout_completed")) {
        triggerMascotExcited();
      }
    } catch {
      // Bỏ qua lỗi mạng nền
    }
  }, [triggerMascotExcited]);

  React.useEffect(() => {
    void loadNotifications();
    const onRefresh = () => void loadNotifications();
    window.addEventListener("tingvi:data-updated", onRefresh);
    return () => window.removeEventListener("tingvi:data-updated", onRefresh);
  }, [loadNotifications]);

  React.useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        !containerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleMarkAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mark_all: true }),
    }).catch(() => {});
  }

  async function handleClickItem(notif: InAppNotificationDTO) {
    setOpen(false);
    if (!notif.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: notif.id }),
      }).catch(() => {});
    }

    if (notif.action_url === "/?open=wheel" || notif.type.startsWith("payout_")) {
      openLuckyWheel();
      return;
    }
    if (notif.action_url && notif.action_url.startsWith("/")) {
      router.push(notif.action_url);
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-tour-id="top-notifications-bell"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void loadNotifications();
        }}
        aria-label="Thông báo"
        title="Thông báo"
        className={cn(
          "relative flex size-9 items-center justify-center rounded-full border bg-white text-foreground shadow-2xs transition-colors hover:bg-slate-50 active:scale-95 cursor-pointer dark:bg-[#131A26] dark:hover:bg-slate-800",
          unreadCount > 0
            ? "border-amber-300/80 bg-amber-50/90 dark:border-amber-500/40 dark:bg-amber-500/15"
            : "border-slate-200/80 dark:border-white/10"
        )}
      >
        <Bell
          className={cn(
            "size-4",
            unreadCount > 0
              ? "text-amber-600 dark:text-amber-300"
              : "text-muted-foreground"
          )}
        />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white ring-2 ring-background">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Hộp thông báo TingVí"
          className="fixed inset-x-3 top-16 z-50 max-h-[70dvh] overflow-y-auto rounded-3xl border-2 border-border bg-popover p-3 text-popover-foreground shadow-xl animate-in fade-in-0 zoom-in-95 duration-100 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:max-h-[70dvh] sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/70">
            <p className="text-xs font-black text-foreground">
              Thông báo {unreadCount > 0 ? `(${unreadCount} mới)` : ""}
            </p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-600 hover:underline cursor-pointer dark:text-emerald-400"
              >
                <CheckCheck className="size-3.5" />
                Đọc tất cả
              </button>
            )}
          </div>

          <div className="mt-2 space-y-1.5">
            {items.length === 0 ? (
              <p className="py-6 text-center text-xs font-bold text-muted-foreground">
                Chưa có thông báo mới nào.
              </p>
            ) : (
              items.map((n) => {
                const Icon = n.type.startsWith("referral_")
                  ? UserPlus
                  : n.type.startsWith("payout_")
                    ? Gift
                    : Sparkles;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void handleClickItem(n)}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-2xl border p-2.5 text-left transition-colors hover:bg-muted/60 cursor-pointer",
                      n.is_read
                        ? "border-transparent bg-transparent opacity-75"
                        : "border-emerald-200 bg-[#E8FBF3]/60 dark:border-emerald-900 dark:bg-emerald-950/35"
                    )}
                  >
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-xl bg-card text-emerald-600 shadow-xs dark:text-emerald-400">
                      <Icon className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-black text-foreground leading-snug">
                        {n.title}
                      </p>
                      <p className="text-[11px] font-semibold text-muted-foreground leading-snug line-clamp-2">
                        {n.body}
                      </p>
                      <p className="text-[10px] font-bold text-muted-foreground/80">
                        {formatShortTime(n.created_at)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
