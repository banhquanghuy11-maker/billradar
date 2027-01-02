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
  xs: "size-8 rounded-[10px]",
  sm: "size-9 rounded-xl",
  md: "size-10 rounded-xl",
  lg: "size-12 rounded-2xl",
};

const ICON_SIZE: Record<NonNullable<TingViLogoProps["size"]>, string> = {
  xs: "size-[18px]",
  sm: "size-5",
  md: "size-[22px]",
  lg: "size-6",
};

const TEXT_SIZE: Record<NonNullable<TingViLogoProps["size"]>, string> = {
  xs: "text-[16px]",
  sm: "text-lg",
  md: "text-xl",
  lg: "text-2xl",
};

/**
 * Logo hình học tối giản của TingVí — ô vuông bo tròn gradient xanh lục bảo
 * với ký hiệu ví cách điệu sắc nét và wordmark hiện đại.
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
          "relative flex shrink-0 items-center justify-center bg-gradient-to-br from-emerald-950 via-emerald-700 to-teal-500 text-white shadow-[0_4px_12px_-2px_rgba(5,150,105,0.42)] ring-1 ring-inset ring-white/20",
          MARK_SIZE[size]
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={ICON_SIZE[size]}
        >
          {/* Khung ví hình học tối giản */}
          <path
            d="M4.5 8.2C4.5 6.98 5.48 6 6.7 6H16.6C17.82 6 18.8 6.98 18.8 8.2V9.5H15.4C13.96 9.5 12.8 10.66 12.8 12.1C12.8 13.54 13.96 14.7 15.4 14.7H18.8V16C18.8 17.22 17.82 18.2 16.6 18.2H6.7C5.48 18.2 4.5 17.22 4.5 16V8.2Z"
            fill="currentColor"
            fillOpacity="0.96"
          />
          {/* Nắp khóa ví & điểm nhấn hình học */}
          <rect
            x="14.2"
            y="10.7"
            width="5.6"
            height="2.8"
            rx="1.4"
            fill="#A7F3D0"
          />
          <circle cx="15.8" cy="12.1" r="0.85" fill="#065F46" />
          {/* Đường gập tinh tế phía trên */}
          <path
            d="M6.8 6L13.5 3.8C14.3 3.54 15.15 4.02 15.35 4.84L15.65 6"
            stroke="#A7F3D0"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {!iconOnly && (
        <div className="leading-tight">
          <p
            className={cn(
              "font-bold tracking-tight text-slate-900 dark:text-white",
              TEXT_SIZE[size]
            )}
          >
            Ting<span className="text-emerald-600 dark:text-emerald-400">Ví</span>
          </p>
          {showTagline && (
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Biết hôm nay được tiêu bao nhiêu
            </p>
          )}
        </div>
      )}
    </div>
  );
}
