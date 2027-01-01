"use client";

import * as React from "react";
import {
  AlertCircle,
  Download,
  EyeOff,
  Flame,
  Loader2,
  Share2,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import { generateWeeklyStoryPngBlob } from "@/src/lib/story-card-generator";
import type { WeeklyWrappedDTO } from "@/src/lib/weekly-wrapped";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

interface WeeklyWrappedDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function WeeklyWrappedDialog({
  open,
  onOpenChange,
}: WeeklyWrappedDialogProps) {
  const [data, setData] = React.useState<WeeklyWrappedDTO | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hideAmounts, setHideAmounts] = React.useState(true);
  const [busyAction, setBusyAction] = React.useState<"download" | "share" | null>(
    null
  );

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetch("/api/insights/weekly", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("fetch"))))
      .then((json) => {
        if (active) setData(json as WeeklyWrappedDTO);
      })
      .catch(() => {
        if (active) setError("Chưa tải được Bản tin tuần lúc này.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleExport(mode: "download" | "share") {
    if (!data || busyAction) return;
    setBusyAction(mode);
    setError(null);
    try {
      const blob = await generateWeeklyStoryPngBlob(data, { hideAmounts });
      const filename = `tingvi-ban-tin-tuan.png`;

      if (mode === "share" && typeof navigator !== "undefined" && navigator.share) {
        const file = new File([blob], filename, { type: "image/png" });
        const canShareFiles =
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] });

        if (canShareFiles) {
          try {
            await navigator.share({
              title: "Bản tin tuần TingVí của mình!",
              text: data.referralCode
                ? `Cấp ${data.discipline.mascotStage} ${data.discipline.mascotTitle} trên TingVí · Mã mời: ${data.referralCode}`
                : `Bản tin tuần TingVí · ${data.discipline.mascotTitle}`,
              files: [file],
            });
            playPiggyComplete();
            triggerSparkleBurst();
            return;
          } catch (err) {
            if (err instanceof Error && err.name === "AbortError") return;
          }
        }
      }

      downloadBlob(blob, filename);
      playPiggyComplete();
      triggerSparkleBurst();
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: { text: "Đã lưu ảnh Story 9:16 vào máy!" },
        })
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Chưa tạo được ảnh Story lúc này."
      );
    } finally {
      setBusyAction(null);
    }
  }

  const pct = data?.percentChangeVsLastWeek ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Sparkles className="size-4" />
              </span>
              <span>Bản tin tuần TingVí</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-bold text-muted-foreground">
              {data ? `Kỳ ${data.weekRangeLabel}` : "Tổng kết 7 ngày gần nhất"}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-3 md:px-5">
          {error && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {error}
              </AlertDescription>
            </Alert>
          )}

          {loading || !data ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full rounded-3xl" />
              <Skeleton className="h-20 w-full rounded-2xl" />
              <Skeleton className="h-20 w-full rounded-2xl" />
            </div>
          ) : (
            <>
              {/* Hero Bé Ví + Câu nhận xét dí dỏm */}
              <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-[#E8FBF3] via-card to-[#FEF3C7]/75 p-4 text-center space-y-2 dark:border-emerald-900/70 dark:from-emerald-950/40 dark:via-card dark:to-amber-950/25">
                <div className="mx-auto flex size-20 items-center justify-center rounded-full border-2 border-white bg-card shadow-sm dark:border-border">
                  <TingViMascot
                    variant={data.discipline.mascotStage === 5 ? "king" : "happy"}
                    evolutionStage={data.discipline.mascotStage}
                    animated
                    className="size-18"
                  />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">
                  {data.discipline.mascotBadgeEmoji} Cấp {data.discipline.mascotStage} ·{" "}
                  {data.discipline.mascotTitle}
                </span>
                <p className="text-xs sm:text-sm font-black text-foreground">
                  &ldquo;{data.discipline.wittyQuote}&rdquo;
                </p>
              </div>

              {/* Thẻ 1: So với tuần trước */}
              <div className="rounded-2xl border-2 border-border bg-card p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-muted-foreground">
                    So với tuần trước
                  </span>
                  {pct !== null && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums",
                        pct <= 0
                          ? "bg-[#E8FBF3] text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : "bg-[#FFE4EC] text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                      )}
                    >
                      {pct <= 0 ? (
                        <TrendingDown className="size-3" />
                      ) : (
                        <TrendingUp className="size-3" />
                      )}
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </span>
                  )}
                </div>
                <p className="text-sm font-black text-foreground tabular-nums">
                  {hideAmounts
                    ? `${data.txCountThisWeek} khoản đã ghi chép tuần này`
                    : `Chi ${formatVND(data.totalSpent)} · Thu ${formatVND(data.totalIncome)}`}
                </p>
              </div>

              {/* Thẻ 2: Kẻ hút máu âm thầm */}
              {data.silentLeak && (
                <div className="rounded-2xl border-2 border-rose-200/80 bg-[#FFE4EC]/35 p-3 space-y-1 dark:border-rose-900/60 dark:bg-rose-950/20">
                  <p className="text-[11px] font-black text-rose-700 dark:text-rose-300">
                    {data.silentLeak.emoji} Kẻ hút máu âm thầm
                  </p>
                  <p className="text-xs font-extrabold text-foreground">
                    {hideAmounts
                      ? data.silentLeak.privateSummaryText
                      : data.silentLeak.summaryText}
                  </p>
                </div>
              )}

              {/* Thẻ 3: Ngày vung tay & Điểm sáng kỷ luật */}
              <div className="rounded-2xl border-2 border-amber-200/80 bg-[#FEF3C7]/40 p-3 space-y-1.5 dark:border-amber-900/60 dark:bg-amber-950/20">
                <div className="flex items-center justify-between gap-2 text-xs font-black">
                  <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-200">
                    <Flame className="size-3.5 text-rose-500" />
                    Chuỗi {data.discipline.streakCount} ngày ·{" "}
                    {data.discipline.safeDaysCount}/7 ngày an toàn
                  </span>
                </div>
                {data.peakDay && (
                  <p className="text-xs font-bold text-muted-foreground">
                    {hideAmounts
                      ? data.peakDay.privateSummaryText
                      : data.peakDay.summaryText}
                  </p>
                )}
              </div>

              {/* Công tắc Ẩn số tiền thật khi chia sẻ Story */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-muted/35 px-3 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <EyeOff className="size-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span className="text-xs font-extrabold text-foreground">
                    Ẩn số tiền thật khi chia sẻ
                  </span>
                </div>
                <Switch
                  checked={hideAmounts}
                  onCheckedChange={setHideAmounts}
                />
              </div>
            </>
          )}
        </div>

        {/* 2 nút đáy: Tải ảnh Story | Chia sẻ ngay */}
        <div className="shrink-0 grid grid-cols-2 gap-2 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5">
          <Button
            type="button"
            size="default"
            variant="outline"
            disabled={!data || Boolean(busyAction)}
            onClick={() => void handleExport("download")}
          >
            {busyAction === "download" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            <span>Tải ảnh Story</span>
          </Button>
          <Button
            type="button"
            size="default"
            disabled={!data || Boolean(busyAction)}
            onClick={() => void handleExport("share")}
          >
            {busyAction === "share" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Share2 className="size-4" />
            )}
            <span>Chia sẻ ngay</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
