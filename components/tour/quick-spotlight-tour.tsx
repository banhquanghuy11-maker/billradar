"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Check, X } from "lucide-react";
import { cn } from "cn";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  computeQuickSpotlightPlacement,
  markQuickTourCompletedLocal,
  QUICK_SPOTLIGHT_STEPS,
} from "@/src/lib/quick-onboarding";
import { Button } from "@/components/ui/button";

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface QuickSpotlightTourProps {
  userId: string;
  open: boolean;
  onClose: () => void;
}

const SPOTLIGHT_PAD = 8;

function findFirstVisibleTarget(selectors: readonly string[]): HTMLElement | null {
  if (typeof document === "undefined") return null;
  for (const selector of selectors) {
    const nodes = document.querySelectorAll<HTMLElement>(selector);
    for (const el of Array.from(nodes)) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return el;
      }
    }
  }
  return null;
}

function isFixedPosition(el: HTMLElement): boolean {
  let node: HTMLElement | null = el;
  while (node && node !== document.body) {
    const pos = window.getComputedStyle(node).position;
    if (pos === "fixed" || pos === "sticky") return true;
    node = node.parentElement;
  }
  return false;
}

export function QuickSpotlightTour({
  userId,
  open,
  onClose,
}: QuickSpotlightTourProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const maskId = React.useId();

  const [mounted, setMounted] = React.useState(false);
  const [stepIndex, setStepIndex] = React.useState(0);
  const [targetRect, setTargetRect] = React.useState<SpotlightRect | null>(null);
  const [hasLocatedAnyTarget, setHasLocatedAnyTarget] = React.useState(false);
  const [viewport, setViewport] = React.useState({ width: 390, height: 844 });
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = React.useState(188);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Reset về bước 1 khi mở tour mới
  React.useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    setTargetRect(null);
    setHasLocatedAnyTarget(false);
  }, [open]);

  // Nếu mở tour từ trang khác (VD: trang Cá nhân), tự đưa về Trang chủ trước khi rọi
  React.useEffect(() => {
    if (!open) return;
    if (pathname !== "/") {
      router.push("/");
    }
  }, [open, pathname, router]);

  React.useEffect(() => {
    if (!open) return;
    const syncViewport = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    syncViewport();
    window.addEventListener("resize", syncViewport, { passive: true });
    return () => window.removeEventListener("resize", syncViewport);
  }, [open]);

  React.useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const measure = () => {
      const h = cardRef.current?.getBoundingClientRect().height;
      if (h && h > 0) setCardHeight(h);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(cardRef.current);
    return () => ro.disconnect();
  }, [open, stepIndex, targetRect]);

  const finishTour = React.useCallback(
    (playDoneSound = false) => {
      markQuickTourCompletedLocal(userId);
      setTargetRect(null);
      if (playDoneSound) {
        playPiggyComplete();
      }
      onClose();
    },
    [userId, onClose]
  );

  // Thoát bằng phím Escape
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finishTour(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, finishTour]);

  const currentStep = QUICK_SPOTLIGHT_STEPS[stepIndex] ?? null;

  // Tìm phần tử đích + cuộn mượt + tự bỏ qua bước nếu phần tử chưa render (không bao giờ treo)
  React.useEffect(() => {
    if (!open || !currentStep) return;
    if (pathname !== "/") return;

    let cancelled = false;
    let foundEl: HTMLElement | null = null;
    let observer: MutationObserver | null = null;
    let resizeObs: ResizeObserver | null = null;
    let rafId: number | null = null;
    const settleTimers: number[] = [];

    const measureElement = (el: HTMLElement) => {
      if (cancelled) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        return;
      }
      setTargetRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    const handleViewportChange = () => {
      if (foundEl && document.contains(foundEl)) {
        measureElement(foundEl);
      } else {
        const reFound = findFirstVisibleTarget(currentStep.selectors);
        if (reFound) {
          foundEl = reFound;
          measureElement(reFound);
        }
      }
    };

    const lockTarget = (el: HTMLElement) => {
      if (cancelled || foundEl === el) return;
      foundEl = el;
      setHasLocatedAnyTarget(true);

      if (observer) {
        observer.disconnect();
        observer = null;
      }

      if (!isFixedPosition(el)) {
        try {
          el.scrollIntoView({
            behavior: "smooth",
            block: "center",
            inline: "nearest",
          });
        } catch {
          // Trình duyệt cũ không hỗ trợ options
        }
      }

      measureElement(el);

      for (const delay of [120, 300, 520]) {
        const t = window.setTimeout(() => {
          if (!cancelled && foundEl) measureElement(foundEl);
        }, delay);
        settleTimers.push(t);
      }

      window.addEventListener("scroll", handleViewportChange, {
        capture: true,
        passive: true,
      });
      window.addEventListener("resize", handleViewportChange, {
        passive: true,
      });

      if (typeof ResizeObserver !== "undefined") {
        resizeObs = new ResizeObserver(() => {
          if (foundEl) measureElement(foundEl);
        });
        resizeObs.observe(el);
      }
    };

    const tryFind = () => {
      if (cancelled || foundEl) return;
      const el = findFirstVisibleTarget(currentStep.selectors);
      if (el) {
        lockTarget(el);
      }
    };

    setTargetRect(null);
    rafId = window.requestAnimationFrame(tryFind);

    if (typeof MutationObserver !== "undefined" && document.body) {
      observer = new MutationObserver(() => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(tryFind);
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "data-tour"],
      });
    }

    // Nếu phần tử không xuất hiện sau thời gian chờ -> tự bỏ qua bước thay vì treo màn hình
    const waitMs = hasLocatedAnyTarget ? 650 : 3500;
    const skipTimer = window.setTimeout(() => {
      if (cancelled || foundEl) return;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (stepIndex + 1 < QUICK_SPOTLIGHT_STEPS.length) {
        setStepIndex((prev) => prev + 1);
      } else {
        finishTour(false);
      }
    }, waitMs);

    return () => {
      cancelled = true;
      window.clearTimeout(skipTimer);
      for (const t of settleTimers) window.clearTimeout(t);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      if (resizeObs) resizeObs.disconnect();
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [open, pathname, currentStep, stepIndex, hasLocatedAnyTarget, finishTour]);

  if (!mounted || !open || !currentStep || !targetRect) {
    return null;
  }

  const totalSteps = QUICK_SPOTLIGHT_STEPS.length;
  const isLast = stepIndex >= totalSteps - 1;

  const cutout = (() => {
    // Trên mobile, thanh đáy có nút [+] tròn nổi lên -mt-6 (24px) nên nới phần trên để khoanh sáng trọn vẹn
    const extraTop =
      currentStep.id === "bottom_nav" && viewport.width < 768 ? 22 : 0;
    const x = Math.max(4, targetRect.left - SPOTLIGHT_PAD);
    const y = Math.max(4, targetRect.top - SPOTLIGHT_PAD - extraTop);
    const maxW = Math.max(24, viewport.width - x - 4);
    const maxH = Math.max(24, viewport.height - y - 4);
    return {
      x,
      y,
      w: Math.min(targetRect.width + SPOTLIGHT_PAD * 2, maxW),
      h: Math.min(targetRect.height + SPOTLIGHT_PAD * 2 + extraTop, maxH),
    };
  })();

  const { width: cardWidth, top: topPos, left: leftPos } =
    computeQuickSpotlightPlacement({
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
      cutout,
      cardHeight,
    });

  function handleNext() {
    if (isLast) {
      finishTour(true);
      return;
    }
    playCoinTing();
    setTargetRect(null);
    setStepIndex((prev) => prev + 1);
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hướng dẫn nhanh bước ${stepIndex + 1}/${totalSteps}: ${currentStep.title}`}
      className="fixed inset-0 z-[130] pointer-events-auto"
    >
      {/* Nền tối nhẹ xung quanh kèm lỗ khoanh sáng sắc nét */}
      <svg
        aria-hidden="true"
        className="fixed inset-0 size-full pointer-events-auto"
      >
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            <rect
              x={cutout.x}
              y={cutout.y}
              width={cutout.w}
              height={cutout.h}
              rx={18}
              ry={18}
              fill="black"
            />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.62)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Viền khoanh sáng mảnh quanh phần tử đang rọi */}
      <div
        aria-hidden="true"
        style={{
          top: `${cutout.y}px`,
          left: `${cutout.x}px`,
          width: `${cutout.w}px`,
          height: `${cutout.h}px`,
        }}
        className="fixed pointer-events-none rounded-[18px] ring-2 ring-emerald-400 shadow-[0_0_0_5px_rgba(16,185,129,0.25)] transition-all duration-200"
      />

      {/* Thẻ chú thích gọn nhẹ, không tràn mép mobile 360px–430px */}
      <div
        ref={cardRef}
        style={{
          width: `${cardWidth}px`,
          top: `${topPos}px`,
          left: `${leftPos}px`,
        }}
        className="fixed z-[131] max-h-[calc(100dvh-32px)] overflow-y-auto rounded-2xl border border-emerald-500/35 bg-card p-4 text-card-foreground shadow-2xl transition-[top,left] duration-200 animate-in fade-in-0 zoom-in-95 dark:border-emerald-500/40"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums dark:bg-emerald-400/15 dark:text-emerald-300">
              {stepIndex + 1}/{totalSteps}
            </span>
            <h3 className="truncate text-sm font-extrabold text-foreground">
              {currentStep.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => finishTour(false)}
            aria-label="Đóng hướng dẫn"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="size-3.5" strokeWidth={2} />
          </button>
        </div>

        <p className="mt-2 text-[13px] font-medium leading-relaxed text-muted-foreground">
          {currentStep.description}
        </p>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          {/* Chấm tiến độ nhỏ gọn */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {QUICK_SPOTLIGHT_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-200",
                  idx === stepIndex
                    ? "w-5 bg-emerald-500"
                    : idx < stepIndex
                      ? "w-2 bg-emerald-300 dark:bg-emerald-700"
                      : "w-1.5 bg-muted-foreground/30"
                )}
              />
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => finishTour(false)}
              className="px-2 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
            >
              Bỏ qua
            </button>
            <Button
              type="button"
              size="sm"
              onClick={handleNext}
              className="h-8 rounded-xl px-3 text-xs font-bold"
            >
              {isLast ? (
                <>
                  <Check className="size-3.5" strokeWidth={2.2} />
                  <span>Đã hiểu</span>
                </>
              ) : (
                <>
                  <span>Tiếp theo</span>
                  <ArrowRight className="size-3.5" strokeWidth={2.2} />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
