"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MousePointerClick,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "cn";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Button } from "@/components/ui/button";
import { useProTour } from "./pro-tour-context";

const SPOTLIGHT_PAD = 8;

export function ProSpotlightOverlay() {
  const {
    activeTour,
    activeDefinition,
    currentStepIndex,
    currentStep,
    totalSteps,
    targetRect,
    isDialogTourStep,
    nextStep,
    prevStep,
    endTour,
    tryCurrentFeature,
  } = useProTour();

  const { isPro } = usePro();
  const { excelExportCredits } = useMascot();
  const maskId = React.useId();

  const [mounted, setMounted] = React.useState(false);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = React.useState(290);
  const [viewport, setViewport] = React.useState({ width: 390, height: 844 });

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!activeTour) return;
    const syncViewport = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    syncViewport();
    window.addEventListener("resize", syncViewport, { passive: true });
    return () => window.removeEventListener("resize", syncViewport);
  }, [activeTour]);

  React.useLayoutEffect(() => {
    if (!activeTour || !cardRef.current) return;
    const measure = () => {
      const h = cardRef.current?.getBoundingClientRect().height;
      if (h && h > 0) setCardHeight(h);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(cardRef.current);
    return () => ro.disconnect();
  }, [activeTour, currentStep?.id]);

  if (!mounted || !activeTour || !activeDefinition || !currentStep) {
    return null;
  }

  const isMobile = viewport.width < 640;
  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex >= totalSteps - 1;

  // Khung khoanh sáng bo tròn ôm sát phần tử đích (clamped gọn trong viewport)
  const cutout = targetRect
    ? (() => {
        const x = Math.max(4, targetRect.left - SPOTLIGHT_PAD);
        const y = Math.max(4, targetRect.top - SPOTLIGHT_PAD);
        const maxW = Math.max(24, viewport.width - x - 4);
        const maxH = Math.max(24, viewport.height - y - 4);
        return {
          x,
          y,
          w: Math.min(targetRect.width + SPOTLIGHT_PAD * 2, maxW),
          h: Math.min(targetRect.height + SPOTLIGHT_PAD * 2, maxH),
        };
      })()
    : null;

  // Tính tọa độ thẻ hướng dẫn tránh tràn mép 360px & tránh bị thanh đáy mobile che khuất
  const cardWidth = isMobile
    ? Math.min(368, viewport.width - 24)
    : Math.min(380, viewport.width - 32);

  const safeTop = isDialogTourStep ? 16 : isMobile ? 60 : 20;
  const safeBottom = isDialogTourStep ? 18 : isMobile ? 88 : 24;
  const maxAllowedTop = Math.max(
    safeTop,
    viewport.height - safeBottom - cardHeight
  );

  let cardStyle: React.CSSProperties;
  if (!cutout) {
    // Chế độ fallback căn giữa an toàn tuyệt đối (không bao giờ treo)
    const centeredTop = Math.max(
      safeTop,
      Math.min(maxAllowedTop, (viewport.height - cardHeight) / 2)
    );
    cardStyle = {
      width: `${cardWidth}px`,
      top: `${centeredTop}px`,
      left: `${Math.max(12, (viewport.width - cardWidth) / 2)}px`,
    };
  } else {
    const gap = 12;
    const spaceBelow =
      viewport.height - safeBottom - (cutout.y + cutout.h + gap);
    const spaceAbove = cutout.y - gap - safeTop;

    let topPos: number;
    if (spaceBelow >= cardHeight) {
      topPos = cutout.y + cutout.h + gap;
    } else if (spaceAbove >= cardHeight) {
      topPos = cutout.y - gap - cardHeight;
    } else if (spaceBelow >= spaceAbove) {
      topPos = Math.min(maxAllowedTop, cutout.y + cutout.h + gap);
    } else {
      topPos = Math.max(safeTop, cutout.y - gap - cardHeight);
    }

    topPos = Math.max(safeTop, Math.min(maxAllowedTop, topPos));

    const preferredLeft = isMobile
      ? (viewport.width - cardWidth) / 2
      : cutout.x + cutout.w / 2 - cardWidth / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(viewport.width - cardWidth - 12, preferredLeft)
    );

    cardStyle = {
      width: `${cardWidth}px`,
      top: `${topPos}px`,
      left: `${clampedLeft}px`,
    };
  }

  const showFreeExcelBadge =
    activeTour === "excel_export" && !isPro && excelExportCredits > 0;

  // Render trực tiếp qua Portal vào cuối document.body ở z-[140] để luôn đè trên Dialog (z-[51])
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={currentStep.title}
      className="fixed inset-0 z-[140] pointer-events-auto"
    >
      {/* Nền tối mờ có lỗ khoanh sáng sắc nét bằng SVG Mask */}
      <svg
        aria-hidden="true"
        className="fixed inset-0 size-full pointer-events-auto"
      >
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            {cutout && (
              <rect
                x={cutout.x}
                y={cutout.y}
                width={cutout.w}
                height={cutout.h}
                rx={18}
                ry={18}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.68)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Viền sáng nhấp nháy ôm sát nút/khối đích */}
      {cutout && (
        <div
          aria-hidden="true"
          style={{
            top: `${cutout.y}px`,
            left: `${cutout.x}px`,
            width: `${cutout.w}px`,
            height: `${cutout.h}px`,
          }}
          className="fixed pointer-events-none rounded-[18px] ring-2 ring-emerald-400 shadow-[0_0_0_5px_rgba(16,185,129,0.28)] transition-all duration-200 animate-pulse"
        />
      )}

      {/* Thẻ hướng dẫn A–Z Chibi Cute */}
      <div
        ref={cardRef}
        style={cardStyle}
        className="fixed z-[141] max-h-[calc(100dvh-72px)] overflow-y-auto rounded-3xl border-2 border-emerald-300 bg-card/98 p-4 text-card-foreground shadow-2xl backdrop-blur-md transition-[top,left] duration-200 animate-in fade-in-0 zoom-in-95 dark:border-emerald-700"
      >
        {/* Đầu thẻ: Bé Ví mini + Nhãn bước + nút Bỏ qua */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-[#FEF3C7] via-card to-[#E8FBF3] dark:border-amber-800 dark:from-amber-950/50 dark:to-emerald-950/40">
              <TingViMascot
                variant="happy"
                equipped={
                  activeDefinition.mascotCrown
                    ? { hat: "hat_crown", accessory: "acc_wings" }
                    : null
                }
                animated
                className="size-10"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums dark:bg-emerald-950/80 dark:text-emerald-200">
                  {totalSteps > 1
                    ? `Bước ${currentStepIndex + 1}/${totalSteps}`
                    : currentStep.badge}
                </span>
                {totalSteps > 1 && (
                  <span className="truncate text-[10px] font-extrabold text-muted-foreground">
                    {currentStep.badge}
                  </span>
                )}
                {showFreeExcelBadge && (
                  <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-black text-amber-900 tabular-nums dark:bg-amber-950/70 dark:text-amber-200">
                    Còn {excelExportCredits} lượt
                  </span>
                )}
              </div>
              <h3 className="mt-0.5 text-sm sm:text-[15px] font-black leading-snug text-foreground">
                {currentStep.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={endTour}
            aria-label="Bỏ qua hướng dẫn"
            className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted/60 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {/* Nội dung 2–3 bước A–Z ngắn gọn */}
        <ol className="mt-3 space-y-2">
          {currentStep.stepsAZ.map((line, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-xs font-bold leading-relaxed text-foreground/90"
            >
              <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white">
                {i + 1}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>

        {/* Mẹo 1 câu của Bé Ví */}
        <div className="mt-3 flex items-start gap-1.5 rounded-2xl border border-amber-200/90 bg-[#FEF3C7]/60 px-2.5 py-2 text-[11px] font-bold text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/35 dark:text-amber-100">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
          <span>{currentStep.tip}</span>
        </div>

        {/* Chấm tiến độ nhỏ gọn khi có nhiều bước */}
        {totalSteps > 1 && (
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {activeDefinition.steps.map((s, idx) => (
              <span
                key={s.id}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-200",
                  idx === currentStepIndex
                    ? "w-5 bg-emerald-500"
                    : idx < currentStepIndex
                      ? "w-2 bg-emerald-300 dark:bg-emerald-700"
                      : "w-1.5 bg-muted-foreground/30"
                )}
              />
            ))}
          </div>
        )}

        {/* Chân thẻ: Quay lại | Thử bấm ngay | Tiếp theo / Hoàn tất */}
        <div className="mt-3.5 flex items-center justify-between gap-1.5">
          {!isFirst ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={prevStep}
              className="shrink-0 px-2.5"
            >
              <ArrowLeft className="size-3.5" />
              <span>Quay lại</span>
            </Button>
          ) : (
            <button
              type="button"
              onClick={endTour}
              className="px-2 py-1 text-[11px] font-extrabold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Bỏ qua
            </button>
          )}

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={tryCurrentFeature}
              className="px-2.5"
            >
              <MousePointerClick className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Thử bấm ngay</span>
            </Button>

            <Button
              type="button"
              size="xs"
              onClick={nextStep}
              className="px-3 font-black"
            >
              {isLast ? (
                <>
                  <CheckCircle2 className="size-3.5" />
                  <span>Hoàn tất 🎉</span>
                </>
              ) : (
                <>
                  <span>Tiếp theo</span>
                  <ArrowRight className="size-3.5" />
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
