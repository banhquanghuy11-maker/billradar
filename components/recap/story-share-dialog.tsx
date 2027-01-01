"use client";

import * as React from "react";
import {
  AlertCircle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  EyeOff,
  Loader2,
  Share2,
} from "lucide-react";
import { cn } from "cn";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { getVnMonthKey } from "@/src/lib/wallets";
import {
  renderStoryCanvas,
  renderStoryPngBlob,
  STORY_THEME_LIST,
  STORY_THEMES,
  type StoryShareData,
  type StoryThemeKey,
} from "@/lib/recap/render-story-canvas";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `Tháng ${m}/${y}`;
}

interface StoryShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMonthKey?: string;
}

export function StoryShareDialog({
  open,
  onOpenChange,
  initialMonthKey,
}: StoryShareDialogProps) {
  const { isPro, openUpsell } = usePro();
  const { equipped } = useMascot();
  const [monthKey, setMonthKey] = React.useState<string>(
    () => initialMonthKey || getVnMonthKey()
  );
  const [theme, setTheme] = React.useState<StoryThemeKey>("cream");
  const [hideAmounts, setHideAmounts] = React.useState(false);

  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState<"download" | "share" | null>(
    null
  );
  const [canShareApi, setCanShareApi] = React.useState(false);

  const [rawData, setRawData] = React.useState<Omit<
    StoryShareData,
    "equipped" | "hideAmounts"
  > | null>(null);

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    setCanShareApi(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, []);

  React.useEffect(() => {
    if (open && initialMonthKey) {
      setMonthKey(initialMonthKey);
    }
  }, [open, initialMonthKey]);

  const fetchStoryData = React.useCallback(async (targetMonth: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [txRes, piggyRes, profileRes] = await Promise.all([
        fetch(`/api/transactions?month=${encodeURIComponent(targetMonth)}`, {
          cache: "no-store",
        }),
        fetch("/api/piggy", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
      ]);

      const txJson = await txRes.json().catch(() => ({}));
      const piggyJson = piggyRes.ok
        ? await piggyRes.json().catch(() => ({}))
        : {};
      const profileJson = profileRes.ok
        ? await profileRes.json().catch(() => ({}))
        : {};

      if (!txRes.ok) {
        setErrorMessage(txJson.error || "Chưa tải được dữ liệu tổng kết tháng.");
        return;
      }

      const summary = txJson.summary ?? {};
      const breakdown = Array.isArray(summary.category_breakdown)
        ? summary.category_breakdown
        : [];
      const top = breakdown[0] ?? null;

      const piggies = Array.isArray(piggyJson.piggy_banks)
        ? (piggyJson.piggy_banks as Array<{ current_amount?: number }>)
        : [];
      const totalPiggySaved = piggies.reduce(
        (sum, p) => sum + Number(p.current_amount ?? 0),
        0
      );

      const displayName =
        profileJson.profile?.resolved_display_name ||
        profileJson.profile?.display_name ||
        profileJson.profile?.full_name ||
        "Bạn của TingVí";
      const streakCount = Number(
        profileJson.gamification?.currentStreak ?? 0
      );

      setRawData({
        monthKey: targetMonth,
        monthLabel: formatMonthLabel(targetMonth),
        displayName,
        streakCount,
        totalExpense: Number(summary.total_expense ?? 0),
        topCategory: top
          ? {
              category: String(top.category ?? "other"),
              label: String(top.label ?? "Khác"),
              emoji: String(top.emoji ?? "✨"),
              amount: Number(top.amount ?? 0),
              percentage: Number(top.percentage ?? 0),
            }
          : null,
        totalPiggySaved,
        piggyCount: piggies.length,
      });
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Thử lại sau nhé!");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open) {
      void fetchStoryData(monthKey);
    }
  }, [open, monthKey, fetchStoryData]);

  const storyData: StoryShareData | null = React.useMemo(() => {
    if (!rawData) return null;
    return {
      ...rawData,
      equipped,
      hideAmounts,
    };
  }, [rawData, equipped, hideAmounts]);

  // Vẽ lại khung xem trước ngay mỗi khi đổi màu nền, bật/tắt Ẩn số tiền hoặc đổi đồ Bé Ví
  React.useEffect(() => {
    if (!open || !storyData || !canvasRef.current) return;
    const targetCanvas = canvasRef.current;

    let cancelled = false;
    const drawNow = () => {
      if (!cancelled) {
        renderStoryCanvas(targetCanvas, storyData, theme);
      }
    };

    drawNow();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(drawNow).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [open, storyData, theme]);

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

  const isLockedVipTheme = Boolean(STORY_THEMES[theme]?.proOnly && !isPro);

  async function handleDownload() {
    if (!storyData) return;
    if (isLockedVipTheme) {
      openUpsell("vip_story");
      return;
    }
    setExporting("download");
    setErrorMessage(null);
    try {
      const blob = await renderStoryPngBlob(storyData, theme);
      downloadBlob(blob, `tingvi-story-${storyData.monthKey}.png`);
      playCoinTing();
      triggerSparkleBurst();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Chưa lưu được ảnh về máy."
      );
    } finally {
      setExporting(null);
    }
  }

  async function handleShare() {
    if (!storyData) return;
    if (isLockedVipTheme) {
      openUpsell("vip_story");
      return;
    }
    setExporting("share");
    setErrorMessage(null);
    try {
      const blob = await renderStoryPngBlob(storyData, theme);
      const filename = `tingvi-story-${storyData.monthKey}.png`;
      const file = new File([blob], filename, { type: "image/png" });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          files: [file],
          title: `Tổng kết ${storyData.monthLabel} — TingVí`,
          text: `Bé Ví tổng kết ${storyData.monthLabel.toLowerCase()} của mình nè ✨`,
        });
        playCoinTing();
      } else {
        downloadBlob(blob, filename);
        playCoinTing();
        triggerSparkleBurst();
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // Người dùng tự đóng hộp thoại chia sẻ
      } else {
        setErrorMessage("Chưa chia sẻ được, bạn bấm Lưu ảnh về máy nhé!");
      }
    } finally {
      setExporting(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        {/* Header + Bộ chọn tháng gọn */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#FFE4EC] text-rose-500 dark:bg-rose-950/60 dark:text-rose-300">
                <Camera className="size-4.5" />
              </span>
              <span>Ảnh khoe tháng này</span>
            </DialogTitle>
          </DialogHeader>

          <div className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-border bg-card px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
              aria-label="Tháng trước"
              className="inline-flex size-7 items-center justify-center rounded-full hover:bg-muted cursor-pointer"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="px-1 text-xs font-black tabular-nums whitespace-nowrap">
              {formatMonthLabel(monthKey)}
            </span>
            <button
              type="button"
              onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
              aria-label="Tháng sau"
              className="inline-flex size-7 items-center justify-center rounded-full hover:bg-muted cursor-pointer"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        {/* Nội dung cuộn mượt */}
        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-3 md:px-5">
          {errorMessage && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* Hàng tùy chọn 5 màu nền (3 miễn phí + 2 VIP Pro) + Công tắc Ẩn số tiền */}
          <div className="space-y-2 rounded-2xl border-2 border-border bg-muted/30 p-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {STORY_THEME_LIST.map((t) => {
                const active = theme === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTheme(t.key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer",
                      active
                        ? t.proOnly
                          ? "border-amber-500 bg-[#FEF3C7] text-amber-950 shadow-xs dark:bg-amber-950/70 dark:text-amber-100"
                          : "border-emerald-500 bg-card text-foreground shadow-xs"
                        : "border-transparent bg-card/60 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "size-4 rounded-full border border-black/10",
                        t.swatchClass
                      )}
                    />
                    <span>{t.label}</span>
                    {t.proOnly && (
                      <Crown className="size-3 text-amber-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-bold text-muted-foreground">
                {isLockedVipTheme
                  ? "👑 Đang xem trước khung VIP của TingVí Pro"
                  : "Chạm để đổi màu nền yêu thích"}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Label
                  htmlFor="story-hide-amounts"
                  className="inline-flex items-center gap-1 text-xs font-extrabold cursor-pointer"
                >
                  <EyeOff className="size-3.5 text-muted-foreground" />
                  <span>Ẩn số tiền</span>
                </Label>
                <Switch
                  id="story-hide-amounts"
                  checked={hideAmounts}
                  onCheckedChange={(checked) => setHideAmounts(checked)}
                />
              </div>
            </div>
          </div>

          {/* Khung xem trước tỷ lệ dọc 9:16 */}
          <div className="flex justify-center">
            {loading || !storyData ? (
              <Skeleton className="aspect-[9/16] h-[44vh] sm:h-[50vh] rounded-3xl" />
            ) : (
              <canvas
                ref={canvasRef}
                aria-label="Xem trước thẻ ảnh tổng kết tháng TingVí"
                className="aspect-[9/16] max-h-[46vh] sm:max-h-[52vh] w-auto rounded-3xl border-2 border-border shadow-md"
              />
            )}
          </div>
        </div>

        {/* Thanh nút hành động dính đáy */}
        <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
          <Button
            type="button"
            size="lg"
            disabled={loading || !storyData || exporting !== null}
            onClick={() => void handleDownload()}
            className={cn(
              "flex-1",
              isLockedVipTheme &&
                "border-amber-500 border-b-emerald-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 font-black"
            )}
          >
            {exporting === "download" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : isLockedVipTheme ? (
              <Crown className="size-4" />
            ) : (
              <Download className="size-4" />
            )}
            <span>
              {isLockedVipTheme
                ? "Mở khóa khung VIP để lưu"
                : "Lưu ảnh về máy"}
            </span>
          </Button>

          {canShareApi && (
            <Button
              type="button"
              size="lg"
              variant="accent"
              disabled={loading || !storyData || exporting !== null}
              onClick={() => void handleShare()}
              className="shrink-0"
            >
              {exporting === "share" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Share2 className="size-4" />
              )}
              <span>Chia sẻ</span>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
