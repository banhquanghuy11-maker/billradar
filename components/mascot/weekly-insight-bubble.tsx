"use client";

import * as React from "react";
import { Shirt, X } from "lucide-react";
import { cn } from "cn";
import type { WeeklyInsightResult } from "@/src/lib/weekly-insights";
import { TingViMascot } from "@/components/brand/tingvi-mascot";

interface WeeklyInsightBubbleProps {
  insight: WeeklyInsightResult;
  compact?: boolean;
  dismissible?: boolean;
  onDismiss?: () => void;
  onOpenWardrobe?: () => void;
  className?: string;
}

/**
 * Bong bóng lời thoại nhỏ xinh của Bé Ví nhắc khéo hằng tuần (tối đa 2 dòng).
 * Bấm vào Bé Ví để mở nhanh Tủ đồ Bé Ví!
 */
export function WeeklyInsightBubble({
  insight,
  compact = false,
  dismissible = false,
  onDismiss,
  onOpenWardrobe,
  className,
}: WeeklyInsightBubbleProps) {
  const toneStyle =
    insight.tone === "gentle"
      ? "border-amber-200 bg-[#FEF3C7]/65 dark:border-amber-900/70 dark:bg-amber-950/35"
      : "border-emerald-200 bg-[#E8FBF3]/75 dark:border-emerald-900/70 dark:bg-emerald-950/35";

  return (
    <div
      className={cn(
        "relative flex items-center gap-2.5 rounded-3xl border-2 px-3 py-2.5 shadow-xs",
        toneStyle,
        className
      )}
    >
      <button
        type="button"
        onClick={onOpenWardrobe}
        title="Mở Tủ đồ Bé Ví"
        className="relative shrink-0 transition-transform active:scale-90 cursor-pointer"
      >
        <TingViMascot
          variant={insight.tone === "gentle" ? "bell" : "happy"}
          animated={!compact}
          className={compact ? "size-10" : "size-12"}
        />
        <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-card">
          <Shirt className="size-2.5" />
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
          Bé Ví nhắc nhẹ tuần này
        </p>
        <p className="line-clamp-2 text-xs font-extrabold leading-snug text-foreground">
          {insight.message}
        </p>
      </div>

      {dismissible && onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Ẩn lời nhắc"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10 cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
