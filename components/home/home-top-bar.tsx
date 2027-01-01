"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, Eye, EyeOff, Gift } from "lucide-react";
import { cn } from "cn";
import { getPersonaConfig } from "@/src/lib/persona-config";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { UserAvatar } from "@/components/profile/user-avatar";

interface HomeTopBarProps {
  userId?: string;
  displayName: string;
  avatarUrl?: string | null;
  streakCount?: number;
}

function getShortName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "bạn";
  const parts = trimmed.split(/\s+/);
  return parts[parts.length - 1] || trimmed;
}

/**
 * Thanh trên cùng 1 dòng siêu gọn cho Trang chủ:
 * Trái: Avatar + lời chào ngắn.
 * Phải: Đúng 3 nút icon tròn (Lịch · Quà/Điểm có chấm đỏ · Ẩn/hiện tiền).
 */
export function HomeTopBar({
  userId = "",
  displayName,
  avatarUrl = null,
  streakCount = 0,
}: HomeTopBarProps) {
  const { userPersona } = useUserPrefs();
  const { openRewardShop, claimableQuestsCount } = useMascot();
  const { hideAmounts, toggleHideAmounts } = usePrivacy();

  const personaCfg = getPersonaConfig(userPersona);
  const shortName = getShortName(displayName);

  return (
    <div className="flex items-center justify-between gap-2">
      <Link
        href="/profile"
        className="flex min-w-0 items-center gap-2.5 rounded-2xl pr-2 py-0.5 transition-opacity active:opacity-80"
      >
        <UserAvatar
          avatarUrl={avatarUrl}
          displayName={displayName}
          seed={userId || displayName}
          size="sm"
          streakCount={streakCount}
          className="size-9 shrink-0"
        />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-black text-foreground">
            Chào {shortName} 👋
          </p>
          <p className="truncate text-[11px] font-bold text-muted-foreground">
            {personaCfg.emoji} {personaCfg.shortLabel}
          </p>
        </div>
      </Link>

      <div className="flex shrink-0 items-center gap-1.5">
        <NotificationsPopover />

        <Link
          href="/calendar"
          prefetch
          aria-label="Mở lịch hóa đơn"
          title="Lịch"
          className="flex size-9 items-center justify-center rounded-full border-2 border-border border-b-3 bg-card text-foreground transition-all hover:bg-muted/60 active:border-b-0 active:translate-y-0.5"
        >
          <CalendarDays className="size-4 text-emerald-600 dark:text-emerald-400" />
        </Link>

        <button
          type="button"
          onClick={openRewardShop}
          aria-label="Cửa hàng Điểm Ting & Quà"
          title="Đổi Điểm Ting"
          className={cn(
            "relative flex size-9 items-center justify-center rounded-full border-2 border-b-3 bg-card text-foreground transition-all hover:bg-muted/60 active:border-b-0 active:translate-y-0.5 cursor-pointer",
            claimableQuestsCount > 0
              ? "border-rose-300 border-b-rose-400 bg-[#FFE4EC] dark:border-rose-800 dark:bg-rose-950/60"
              : "border-border"
          )}
        >
          <Gift className="size-4 text-rose-500" />
          {claimableQuestsCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex size-3.5 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white ring-2 ring-background">
              {claimableQuestsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={toggleHideAmounts}
          aria-label={hideAmounts ? "Hiện số tiền" : "Ẩn số tiền"}
          title={hideAmounts ? "Hiện số tiền" : "Ẩn số tiền"}
          className="flex size-9 items-center justify-center rounded-full border-2 border-border border-b-3 bg-card text-foreground transition-all hover:bg-muted/60 active:border-b-0 active:translate-y-0.5 cursor-pointer"
        >
          {hideAmounts ? (
            <EyeOff className="size-4 text-muted-foreground" />
          ) : (
            <Eye className="size-4 text-sky-600 dark:text-sky-400" />
          )}
        </button>
      </div>
    </div>
  );
}
