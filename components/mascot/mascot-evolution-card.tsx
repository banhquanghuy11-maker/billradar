"use client";

import * as React from "react";
import { Sparkles, UserPlus } from "lucide-react";
import { cn } from "cn";
import { getMascotEvolution } from "@/src/lib/mascot-evolution";
import { ChibiAvatar } from "@/components/avatar/chibi-avatar";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Button } from "@/components/ui/button";
import { TingPointBadge } from "@/components/rewards/ting-coin-badge";

interface MascotEvolutionCardProps {
  compact?: boolean;
  onOpenWheel?: () => void;
  onOpenReferral?: () => void;
}

/**
 * Thẻ trưng bày Bé Ví phiên bản lớn cùng Cấp bậc tiến hóa (1..5), thanh XP & lối tắt Vòng quay / Mời bạn.
 */
export function MascotEvolutionCard({
  compact = false,
  onOpenWheel,
  onOpenReferral,
}: MascotEvolutionCardProps) {
  const {
    mascotXp,
    isMascotExcited,
    petMascot,
    openLuckyWheel,
    avatarConfig,
  } = useMascot();
  const { isPro } = usePro();
  const [bouncing, setBouncing] = React.useState(false);

  const evo = getMascotEvolution(mascotXp);

  function handleTapMascot() {
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 380);
    void petMascot();
  }

  return (
    <section
      className={cn(
        "rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-[#E8FBF3]/90 via-card to-[#FEF3C7]/65 shadow-[0_4px_0_0_rgba(16,185,129,0.08)] dark:border-emerald-900/70 dark:from-emerald-950/35 dark:via-card dark:to-amber-950/20",
        compact ? "p-3 space-y-2.5" : "p-4 space-y-3"
      )}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleTapMascot}
          aria-label="Chạm xoa đầu Bé Ví"
          className={cn(
            "relative flex shrink-0 items-center justify-center rounded-3xl border-2 border-white/90 bg-card/90 shadow-sm transition-transform active:scale-95 cursor-pointer dark:border-border",
            compact ? "size-16" : "size-20",
            bouncing && "scale-105 -rotate-3"
          )}
        >
          <ChibiAvatar
            config={avatarConfig}
            isPro={isPro || evo.stage === 5}
            mood={isMascotExcited ? "radiant" : undefined}
            animated
            className={compact ? "size-14" : "size-18"}
          />
          <span className="absolute -bottom-1.5 -right-1.5 rounded-full border-2 border-card bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-amber-950 tabular-nums shadow-xs">
            Lv.{evo.stage}
          </span>
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black",
                evo.accentBgClass,
                evo.accentTextClass
              )}
            >
              <span>{evo.badgeEmoji}</span>
              <span>Cấp {evo.stage}/5</span>
            </span>
            <span className="text-[11px] font-black text-amber-700 dark:text-amber-300 tabular-nums">
              {evo.currentXp} XP
            </span>
          </div>

          <h2 className="truncate text-sm sm:text-base font-black text-foreground">
            {evo.title}
          </h2>
          <p className="truncate text-[11px] font-semibold text-muted-foreground">
            {evo.tagline}
          </p>
        </div>
      </div>

      {/* Thanh tiến hóa XP */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
          <span className="truncate text-foreground">
            {evo.isMaxStage
              ? "👑 Đã đạt cấp tiến hóa tối đa!"
              : `Còn ${evo.xpToNext} XP → ${evo.nextStageTitle}`}
          </span>
          <span className="shrink-0 text-emerald-700 dark:text-emerald-300 tabular-nums">
            {evo.progressPercent}%
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400 transition-all duration-500"
            style={{ width: `${Math.max(4, evo.progressPercent)}%` }}
          />
        </div>
      </div>

      {(onOpenWheel || onOpenReferral || !compact) && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            size="sm"
            onClick={onOpenWheel ?? openLuckyWheel}
            className="w-full"
          >
            <Sparkles className="size-3.5" />
            <span>Vòng quay quà</span>
          </Button>
          {onOpenReferral ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenReferral}
              className="w-full"
            >
              <UserPlus className="size-3.5 text-rose-500" />
              <span>Mời bạn</span>
              <TingPointBadge points={30} size="sm" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleTapMascot}
              className="w-full"
            >
              <span>💚 Xoa đầu Bé Ví</span>
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
