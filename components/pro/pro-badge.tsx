"use client";

import * as React from "react";
import { Crown } from "lucide-react";
import { cn } from "cn";

interface ProCrownBadgeProps {
  size?: "xs" | "sm";
  label?: string;
  className?: string;
}

/**
 * Huy hiệu vương miện PRO sáng nổi bật dùng chung trên Trang cá nhân,
 * Nhóm chung, Header và các nhãn tính năng TingVí Pro.
 */
export function ProCrownBadge({
  size = "xs",
  label = "PRO",
  className,
}: ProCrownBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full border border-amber-400/90 bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 font-black tracking-wide text-amber-950 shadow-xs",
        size === "xs" ? "px-1.5 py-0.5 text-[10px] leading-none" : "px-2.5 py-0.5 text-[11px] leading-tight",
        className
      )}
    >
      <Crown className={cn("fill-amber-950/20", size === "xs" ? "size-2.5" : "size-3")} />
      <span>{label}</span>
    </span>
  );
}
