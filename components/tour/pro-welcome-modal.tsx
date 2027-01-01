"use client";

import * as React from "react";
import { Crown, Rocket, X } from "lucide-react";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import { isLifetimeProExpiry } from "@/src/lib/pro-plans";
import { PRO_WELCOME_HIGHLIGHTS } from "@/src/lib/pro-tour-steps";
import { formatProExpiryDateVn } from "@/src/lib/subscription";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Button } from "@/components/ui/button";

interface ProWelcomeModalProps {
  open: boolean;
  proExpiresAt: string | null;
  onStartTour: () => void;
  onDismiss: () => void;
}

export function ProWelcomeModal({
  open,
  proExpiresAt,
  onStartTour,
  onDismiss,
}: ProWelcomeModalProps) {
  React.useEffect(() => {
    if (!open) return;
    playPiggyComplete();
    triggerSparkleBurst();
  }, [open]);

  if (!open) return null;

  const isLifetime = isLifetimeProExpiry(proExpiresAt);
  const expiryLabel = isLifetime
    ? "Thành viên Trọn đời ♾️"
    : proExpiresAt
      ? `Hiệu lực đến ${formatProExpiryDateVn(proExpiresAt)}`
      : "Toàn bộ đặc quyền đã mở khóa";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chào mừng lên TingVí Pro"
      className="fixed inset-0 z-[125] flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-sm animate-in fade-in-0 duration-200"
    >
      <div className="relative w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl border-2 border-amber-300 bg-card p-5 text-center shadow-2xl animate-in zoom-in-95 duration-200 dark:border-amber-700">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng hộp chào mừng"
          className="absolute right-3.5 top-3.5 flex size-8 items-center justify-center rounded-full border border-border bg-muted/60 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X className="size-4" />
        </button>

        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-3 py-0.5 text-[11px] font-black text-amber-950 dark:border-amber-700 dark:bg-amber-950/75 dark:text-amber-200">
          <Crown className="size-3.5 text-amber-500" />
          <span>TingVí Pro đã kích hoạt</span>
        </div>

        <div className="my-3 flex justify-center">
          <div className="flex size-24 items-center justify-center rounded-full border-2 border-amber-200 bg-gradient-to-br from-[#FEF3C7] via-card to-[#E8FBF3] shadow-inner dark:border-amber-800 dark:from-amber-950/50 dark:to-emerald-950/40">
            <TingViMascot
              variant="happy"
              equipped={{ hat: "hat_crown", accessory: "acc_wings" }}
              animated
              className="size-22"
            />
          </div>
        </div>

        <h2 className="text-xl font-black tracking-tight text-foreground">
          Chào mừng bạn lên TingVí Pro! 👑
        </h2>
        <p className="mt-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
          {expiryLabel}
        </p>

        {/* Tóm tắt 4 đặc quyền vừa mở */}
        <ul className="mt-3.5 space-y-2 text-left">
          {PRO_WELCOME_HIGHLIGHTS.map((item) => (
            <li
              key={item.title}
              className="flex items-start gap-2.5 rounded-2xl border border-border bg-muted/35 px-3 py-2"
            >
              <span className="text-base leading-none mt-0.5 shrink-0">
                {item.emoji}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-black text-foreground leading-snug">
                  {item.title}
                </p>
                <p className="text-[11px] font-semibold text-muted-foreground leading-snug">
                  {item.desc}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-2">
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
            onClick={onDismiss}
            className="w-full text-xs font-extrabold text-muted-foreground"
          >
            Để sau
          </Button>
        </div>
      </div>
    </div>
  );
}
