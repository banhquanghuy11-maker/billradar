"use client";

import * as React from "react";
import { cn } from "cn";

interface AnimatedNumberProps {
  value: number;
  formatter?: (val: number) => string;
  durationMs?: number;
  masked?: boolean;
  maskText?: string;
  className?: string;
}

const defaultFormatter = (n: number) =>
  new Intl.NumberFormat("vi-VN").format(Math.round(n));

/**
 * Hiển thị số tiền / KPI chạy số mượt theo hàm ease-out cubic,
 * tôn trọng `prefers-reduced-motion` và chế độ Ẩn số tiền toàn app.
 */
export function AnimatedNumber({
  value,
  formatter = defaultFormatter,
  durationMs = 460,
  masked = false,
  maskText = "••••••",
  className,
}: AnimatedNumberProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = React.useState<number>(safeTarget);
  const currentRef = React.useRef<number>(safeTarget);

  React.useEffect(() => {
    if (masked) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const from = currentRef.current;
    const to = safeTarget;
    if (Math.abs(to - from) < 0.5) {
      currentRef.current = to;
      setDisplayValue(to);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || durationMs <= 0) {
      currentRef.current = to;
      setDisplayValue(to);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (to - from) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
        setDisplayValue(to);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, durationMs, masked]);

  return (
    <span className={cn("tabular-nums", className)}>
      {masked ? maskText : formatter(displayValue)}
    </span>
  );
}
