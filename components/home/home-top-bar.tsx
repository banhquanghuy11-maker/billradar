"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { getPersonaConfig } from "@/src/lib/persona-config";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { HomeInstallButton } from "@/components/pwa/home-install-button";

interface HomeTopBarProps {
  displayName: string;
}

function getShortName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "bạn";
  const parts = trimmed.split(/\s+/);
  return parts[parts.length - 1] || trimmed;
}

/**
 * Thanh trên cùng tĩnh, sạch kiểu app ngân hàng:
 * Trái: Lời chào ngắn gọn (không lặp lại ảnh đại diện vì đã có 1 avatar ở thanh điều hướng trên cùng).
 * Phải: Đúng 3 nút gọn (Chuông thông báo · Lịch · Tải app), không có chấm đỏ gây nhiễu.
 */
export function HomeTopBar({ displayName }: HomeTopBarProps) {
  const { userPersona } = useUserPrefs();

  const personaCfg = getPersonaConfig(userPersona);
  const shortName = getShortName(displayName);

  return (
    <div className="flex items-center justify-between gap-2">
      <Link
        href="/profile"
        className="flex min-w-0 flex-col rounded-xl py-0.5 pr-2 transition-opacity active:opacity-80"
      >
        <p className="truncate text-base font-black tracking-tight text-foreground leading-tight">
          Chào {shortName}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-semibold text-muted-foreground">
          {personaCfg.shortLabel}
        </p>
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

        <HomeInstallButton />
      </div>
    </div>
  );
}
