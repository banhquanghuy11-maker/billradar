"use client";

import * as React from "react";
import { Crown, Rocket, Sparkles } from "lucide-react";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import { isLifetimeProExpiry } from "@/src/lib/pro-plans";
import { formatProExpiryDateVn } from "@/src/lib/subscription";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Button } from "@/components/ui/button";

const CONFETTI_PIECES = [
  { left: "8%", delay: "0s", duration: "3.2s", color: "#FBBF24", size: 12 },
  { left: "18%", delay: "0.4s", duration: "3.8s", color: "#FB7185", size: 10 },
  { left: "29%", delay: "0.15s", duration: "3.4s", color: "#34D399", size: 13 },
  { left: "41%", delay: "0.6s", duration: "3.6s", color: "#38BDF8", size: 11 },
  { left: "54%", delay: "0.2s", duration: "3.1s", color: "#F59E0B", size: 12 },
  { left: "66%", delay: "0.5s", duration: "3.9s", color: "#F472B6", size: 10 },
  { left: "78%", delay: "0.1s", duration: "3.3s", color: "#10B981", size: 14 },
  { left: "89%", delay: "0.35s", duration: "3.5s", color: "#FCD34D", size: 11 },
];

interface ProCelebrationOverlayProps {
  open: boolean;
  proExpiresAt: string | null;
  customSubtitle?: string | null;
  onStartTour?: () => void;
  onExplore: () => void;
}

export function ProCelebrationOverlay({
  open,
  proExpiresAt,
  customSubtitle,
  onStartTour,
  onExplore,
}: ProCelebrationOverlayProps) {
  React.useEffect(() => {
    if (!open) return;
    playPiggyComplete();
    triggerSparkleBurst();
  }, [open]);

  if (!open) return null;

  const isLifetime = isLifetimeProExpiry(proExpiresAt);
  const expiryText = customSubtitle
    ? customSubtitle
    : isLifetime
      ? "Thành viên Trọn đời ♾️ — Dùng mãi mãi!"
      : proExpiresAt
        ? `Hiệu lực đến ${formatProExpiryDateVn(proExpiresAt)}`
        : "Toàn bộ đặc quyền Hoàng gia đã mở khóa!";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chào mừng đến với TingVí Pro"
      className="fixed inset-0 z-[130] flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#FEF3C7]/95 via-[#FFFBF5]/95 to-[#E8FBF3]/95 px-5 backdrop-blur-md dark:from-[#261E14]/95 dark:via-[#131722]/95 dark:to-[#112620]/95"
    >
      {/* Pháo giấy pastel rơi nhẹ mượt trên GPU */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {CONFETTI_PIECES.map((p, idx) => (
          <span
            key={idx}
            style={{
              left: p.left,
              width: p.size,
              height: p.size * 0.65,
              backgroundColor: p.color,
              animation: `tingvi-confetti-fall ${p.duration} linear ${p.delay} infinite`,
            }}
            className="absolute -top-6 rounded-sm opacity-90"
          />
        ))}
      </div>

      {/* Thẻ ăn mừng trung tâm */}
      <div className="relative z-10 w-full max-w-sm rounded-3xl border-2 border-amber-300 bg-card/95 p-6 text-center shadow-2xl animate-in zoom-in-95 fade-in-0 duration-300 dark:border-amber-700">
        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-3.5 py-1 text-xs font-black text-amber-950 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200">
          <Crown className="size-3.5 text-amber-500" />
          <span>Kích hoạt thành công</span>
        </div>

        <div className="my-4 flex justify-center">
          <div className="relative flex size-36 items-center justify-center rounded-full border-2 border-amber-200 bg-gradient-to-br from-[#FEF3C7] via-card to-[#E8FBF3] shadow-inner dark:border-amber-800 dark:from-amber-950/50 dark:to-emerald-950/40">
            <TingViMascot
              variant="happy"
              equipped={{ hat: "hat_crown", accessory: "acc_wings" }}
              animated
              className="size-32"
            />
          </div>
        </div>

        <h2 className="text-2xl font-black tracking-tight text-foreground">
          Chào mừng bạn đến với TingVí Pro! 👑
        </h2>

        <p className="mt-2 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
          {expiryText}
        </p>

        <p className="mt-1.5 text-xs font-bold text-muted-foreground">
          Bé Ví đã sẵn sàng đồng hành cùng toàn bộ đặc quyền VIP rồi nè!
        </p>

        {onStartTour ? (
          <div className="mt-5 space-y-2">
            <Button
              type="button"
              size="lg"
              onClick={onStartTour}
              className="w-full border-amber-500 border-b-amber-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 hover:brightness-105 text-sm font-black"
            >
              <Rocket className="size-4.5" />
              <span>Dẫn đi hướng dẫn từng tính năng (A–Z)</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onExplore}
              className="w-full text-xs font-extrabold text-muted-foreground"
            >
              Để sau
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            size="lg"
            onClick={onExplore}
            className="mt-5 w-full border-amber-500 border-b-amber-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 hover:brightness-105 text-base font-black"
          >
            <Sparkles className="size-5" />
            <span>Khám phá ngay</span>
          </Button>
        )}
      </div>
    </div>
  );
}
