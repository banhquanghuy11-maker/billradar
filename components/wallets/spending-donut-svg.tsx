"use client";

import * as React from "react";
import { formatVND } from "@/src/lib/billing-date";

export interface DonutSliceItem {
  category: string;
  label: string;
  emoji: string;
  colorHex: string;
  amount: number;
  count: number;
  percentage: number;
}

interface SpendingDonutSvgProps {
  slices: DonutSliceItem[];
  totalExpense: number;
  activeCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  hideNumbers?: boolean;
}

/**
 * Biểu đồ tròn Donut thuần SVG siêu nhẹ (không dùng thư viện nặng gây lag mobile).
 * Chạm vào từng cung màu để xem nhanh số tiền & phần trăm của danh mục đó ở tâm vòng tròn.
 */
export function SpendingDonutSvg({
  slices,
  totalExpense,
  activeCategory,
  onSelectCategory,
  hideNumbers = false,
}: SpendingDonutSvgProps) {
  const size = 196;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeSlice =
    slices.find((s) => s.category === activeCategory) ?? null;

  // Tính cung từng lát với khoảng hở nhẹ cho đẹp mắt
  const segments = React.useMemo(() => {
    if (totalExpense <= 0 || slices.length === 0) return [];
    let accumulatedFraction = 0;
    const gap = slices.length > 1 ? 0.008 : 0;

    return slices.map((slice) => {
      const rawFraction = slice.amount / totalExpense;
      const visibleFraction = Math.max(0.012, rawFraction - gap);
      const dashLength = visibleFraction * circumference;
      const dashOffset = -accumulatedFraction * circumference;
      accumulatedFraction += rawFraction;
      return {
        ...slice,
        dashLength,
        dashOffset,
      };
    });
  }, [slices, totalExpense, circumference]);

  return (
    <div className="relative mx-auto flex size-[196px] items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
        role="img"
        aria-label="Biểu đồ cơ cấu chi tiêu theo danh mục"
      >
        {/* Vòng nền mềm */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted/70"
        />

        {segments.map((seg) => {
          const isSelected = activeCategory === seg.category;
          const isDimmed =
            activeCategory !== null && activeCategory !== seg.category;
          return (
            <circle
              key={seg.category}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.colorHex}
              strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
              strokeDasharray={`${seg.dashLength} ${circumference}`}
              strokeDashoffset={seg.dashOffset}
              strokeLinecap="butt"
              opacity={isDimmed ? 0.35 : 1}
              onClick={() =>
                onSelectCategory(isSelected ? null : seg.category)
              }
              className="cursor-pointer transition-all duration-300"
            />
          );
        })}
      </svg>

      {/* Tâm vòng tròn hiển thị tổng chi hoặc danh mục đang chọn */}
      <button
        type="button"
        onClick={() => onSelectCategory(null)}
        className="absolute inset-0 m-auto flex size-[126px] flex-col items-center justify-center rounded-full px-2 text-center cursor-pointer"
      >
        {activeSlice ? (
          <>
            <span className="text-xl leading-none">{activeSlice.emoji}</span>
            <span className="mt-1 max-w-[104px] truncate text-[11px] font-extrabold text-muted-foreground">
              {activeSlice.label}
            </span>
            <span className="text-sm font-black text-foreground tabular-nums whitespace-nowrap">
              {hideNumbers ? "••••" : formatVND(activeSlice.amount)}
            </span>
            <span className="text-[11px] font-black text-primary tabular-nums">
              {activeSlice.percentage}%
            </span>
          </>
        ) : (
          <>
            <span className="text-[11px] font-extrabold text-muted-foreground">
              Tổng chi
            </span>
            <span className="mt-0.5 text-base font-black text-foreground tabular-nums whitespace-nowrap">
              {hideNumbers ? "••••••" : formatVND(totalExpense)}
            </span>
            {slices.length > 0 && (
              <span className="mt-0.5 text-[10px] font-bold text-muted-foreground">
                {slices.length} danh mục
              </span>
            )}
          </>
        )}
      </button>
    </div>
  );
}
