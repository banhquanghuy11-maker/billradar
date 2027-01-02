"use client";

import * as React from "react";
import { cn } from "cn";

export interface TingViLogoProps {
  size?: "xs" | "sm" | "md" | "lg";
  showTagline?: boolean;
  iconOnly?: boolean;
  className?: string;
}

const MARK_SIZE: Record<NonNullable<TingViLogoProps["size"]>, string> = {
  xs: "size-8 rounded-xl",
  sm: "size-9 rounded-xl",
  md: "size-10 rounded-2xl",
  lg: "size-12 rounded-2xl",
};

const ICON_SIZE: Record<NonNullable<TingViLogoProps["size"]>, string> = {
  xs: "size-[18px]",
  sm: "size-5",
  md: "size-[22px]",
  lg: "size-6",
};

const TEXT_SIZE: Record<NonNullable<TingViLogoProps["size"]>, string> = {
  xs: "text-[17px]",
  sm: "text-lg",
  md: "text-xl",
  lg: "text-2xl",
};

/**
 * Logo Tactile 3D Cute của TingVí — khối vuông bo tròn 3D xanh lục bảo có gờ đáy đậm,
 * ánh sáng highlight tròn trịa dễ thương dùng chung cho Header Mobile & Sidebar Desktop.
 */
export function TingViLogo({
  size = "md",
  showTagline = false,
  iconOnly = false,
  className,
}: TingViLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "relative flex shrink-0 items-center justify-center border-2 border-[#047857] border-b-4 bg-[#10B981] text-white shadow-xs",
          MARK_SIZE[size]
        )}
      >
        {/* Vệt sáng bóng nhẹ phía trên tạo chất 3D dễ thương */}
        <span className="pointer-events-none absolute top-0.5 inset-x-1.5 h-1 rounded-full bg-white/30" />
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={ICON_SIZE[size]}
        >
          <path
            d="M4.2 8.4C4.2 7.07 5.27 6 6.6 6H16.6C17.93 6 19 7.07 19 8.4V9.6H15.5C14.01 9.6 12.8 10.81 12.8 12.3C12.8 13.79 14.01 15 15.5 15H19V16.2C19 17.53 17.93 18.6 16.6 18.6H6.6C5.27 18.6 4.2 17.53 4.2 16.2V8.4Z"
            fill="currentColor"
          />
          <rect
            x="14.2"
            y="10.8"
            width="5.8"
            height="3"
            rx="1.5"
            fill="#FFC800"
          />
          <circle cx="15.8" cy="12.3" r="0.9" fill="#92400E" />
          <path
            d="M7 6L13.4 3.8C14.25 3.52 15.14 4.02 15.36 4.88L15.65 6"
            stroke="#D1FAE5"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {!iconOnly && (
        <div className="leading-tight">
          <p
            className={cn(
              "font-black tracking-tight text-foreground",
              TEXT_SIZE[size]
            )}
          >
            Ting<span className="text-[#10B981]">Ví</span>
          </p>
          {showTagline && (
            <p className="text-[11px] font-bold text-muted-foreground">
              Biết hôm nay được tiêu bao nhiêu
            </p>
          )}
        </div>
      )}
    </div>
  );
}
