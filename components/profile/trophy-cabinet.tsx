"use client";

import * as React from "react";
import {
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  QrCode,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { cn } from "cn";
import type { BadgeIconKey, GamificationBadge } from "@/src/lib/gamification";

const BADGE_ICONS: Record<
  BadgeIconKey,
  React.ComponentType<{ className?: string }>
> = {
  check: CheckCircle2,
  flame: Flame,
  crown: Crown,
  shield: ShieldCheck,
  users: Users,
  qr: QrCode,
};

interface TrophyCabinetProps {
  badges: GamificationBadge[];
  compact?: boolean;
}

/**
 * Tủ Huy hiệu Thành tích (6 huy hiệu TingVí):
 * - Đã mở khóa: sáng rực nổi khối 3D kèm dấu tích hoàn thành.
 * - Chưa mở khóa: hiển thị thanh tiến độ rõ ràng.
 */
export function TrophyCabinet({
  badges,
  compact = false,
}: TrophyCabinetProps) {
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm sm:text-base font-black text-foreground">
          <Trophy className="size-4.5 text-amber-500" />
          <span>Tủ Huy hiệu Thành tích</span>
        </h3>
        <span className="rounded-full border-2 border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-black text-amber-700 tabular-nums dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          {unlockedCount} / {badges.length} đã mở
        </span>
      </div>

      <div
        className={cn(
          "grid gap-2.5",
          compact
            ? "grid-cols-2"
            : "grid-cols-2 sm:grid-cols-3"
        )}
      >
        {badges.map((badge) => {
          const Icon = BADGE_ICONS[badge.iconKey] ?? Trophy;
          return (
            <div
              key={badge.id}
              className={cn(
                "relative flex flex-col justify-between gap-2.5 rounded-2xl border-2 p-3 transition-all",
                badge.unlocked
                  ? "border-amber-300 border-b-4 border-b-amber-400 bg-gradient-to-b from-amber-50/70 via-card to-card shadow-xs dark:border-amber-700/80 dark:border-b-amber-800 dark:from-amber-950/30"
                  : "border-border bg-muted/25 opacity-85"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-2xl shadow-xs",
                    badge.unlocked
                      ? `bg-gradient-to-br ${badge.colorClass} text-white`
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  <Icon className="size-5" />
                </div>

                {badge.unlocked ? (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white">
                    Đã mở
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-2 py-0.5 text-[10px] font-extrabold text-muted-foreground">
                    <Lock className="size-2.5" />
                    {badge.current}/{badge.target}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <p
                  className={cn(
                    "text-xs sm:text-sm font-black leading-snug",
                    badge.unlocked ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {badge.name}
                </p>
                <p className="text-[11px] font-medium leading-snug text-muted-foreground">
                  {badge.description}
                </p>
              </div>

              {!badge.unlocked && (
                <div className="space-y-1 pt-0.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${badge.progressPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
