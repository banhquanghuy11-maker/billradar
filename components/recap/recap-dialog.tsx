"use client";

import * as React from "react";
import {
  AlertCircle,
  Download,
  Flame,
  Loader2,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import {
  renderRecapPngBlob,
  type RecapCanvasData,
} from "@/lib/recap/render-recap-canvas";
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

interface RecapApiResponse extends RecapCanvasData {
  selectedMonth: string;
  availableMonths: Array<{
    monthKey: string;
    label: string;
    shortLabel: string;
    hasData: boolean;
  }>;
  coverTheme: string;
}

interface RecapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecapDialog({ open, onOpenChange }: RecapDialogProps) {
  const [data, setData] = React.useState<RecapApiResponse | null>(null);
  const [selectedMonth, setSelectedMonth] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState<"download" | "share" | null>(
    null
  );
  const [canShareApi, setCanShareApi] = React.useState(false);

  React.useEffect(() => {
    setCanShareApi(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, []);

  const fetchRecap = React.useCallback(async (monthKey?: string | null) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const url = monthKey
        ? `/api/analytics/recap?month=${encodeURIComponent(monthKey)}`
        : "/api/analytics/recap";
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Không thể tải Tổng kết tháng.");
        return;
      }
      const typed = json as RecapApiResponse;
      setData(typed);
      setSelectedMonth(typed.selectedMonth);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải Tổng kết tháng.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open) {
      void fetchRecap(null);
    }
  }, [open, fetchRecap]);

  function triggerPngDownload(blob: Blob, monthKey: string) {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `tingvi-recap-${monthKey}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }

  async function handleDownloadPng() {
    if (!data) return;
    setExporting("download");
    setErrorMessage(null);
    try {
      const blob = await renderRecapPngBlob(data);
      triggerPngDownload(blob, data.selectedMonth);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể xuất ảnh PNG."
      );
    } finally {
      setExporting(null);
    }
  }

  async function handleSharePng() {
    if (!data) return;
    setExporting("share");
    setErrorMessage(null);
    try {
      const blob = await renderRecapPngBlob(data);
      const file = new File([blob], `tingvi-recap-${data.selectedMonth}.png`, {
        type: "image/png",
      });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function"
      ) {
        if (
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: `Tổng kết tháng ${data.monthLabel} — TingVí`,
            text: `Tổng kết ví ${data.monthLabel} cùng TingVí!`,
            files: [file],
          });
          return;
        }
      }

      // Fallback tải thẳng về máy nếu trình duyệt không hỗ trợ chia sẻ tệp ảnh
      triggerPngDownload(blob, data.selectedMonth);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể chia sẻ ảnh Recap."
      );
    } finally {
      setExporting(null);
    }
  }

  const hasSavedTrials = (data?.savedFromTrials ?? 0) > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-5 md:pt-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Sparkles className="size-5 text-amber-500" />
              <span>Tổng kết tháng</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Thẻ tổng kết cuối tháng tỷ lệ 9:16 sẵn sàng tải ảnh PNG sắc nét (1080×1920) để khoe Story hoặc lưu kỷ niệm!
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Bộ chọn tháng vuốt ngang */}
        {data && data.availableMonths.length > 0 && (
          <div className="shrink-0 px-4 pb-2 md:px-5">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {data.availableMonths.map((m) => {
                const active = selectedMonth === m.monthKey;
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    disabled={loading}
                    onClick={() => void fetchRecap(m.monthKey)}
                    className={cn(
                      "inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer",
                      active
                        ? "border-emerald-600 bg-emerald-500 text-white"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span>{m.label}</span>
                    {m.hasData && (
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          active ? "bg-yellow-200" : "bg-emerald-500"
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-y-contain px-4 pb-4 md:px-5">
          {errorMessage && (
            <Alert variant="destructive" className="mb-3 rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {loading || !data ? (
            <Skeleton className="mx-auto aspect-[9/16] w-full max-w-[330px] rounded-3xl" />
          ) : (
            /* Tấm thẻ dọc tỷ lệ 9:16 sinh động kiểu Duolingo / Wrapped */
            <div className="mx-auto flex aspect-[9/16] w-full max-w-[340px] flex-col justify-between overflow-hidden rounded-3xl border-2 border-emerald-400/50 bg-gradient-to-b from-emerald-600 via-teal-700 to-slate-900 p-4 text-white shadow-xl">
              {/* Đầu thẻ: Badge + Linh vật + Tên */}
              <div className="flex flex-col items-center text-center space-y-1.5">
                <span className="rounded-full border border-white/30 bg-white/15 px-3 py-0.5 text-[10px] font-black tracking-wider uppercase">
                  Tổng kết tháng • {data.monthLabel}
                </span>

                <TingViMascot className="size-16" animated />

                <h3 className="text-xl font-black leading-tight">
                  Tổng kết ví tháng
                </h3>
                <p className="truncate max-w-full text-xs font-extrabold text-amber-200">
                  Dành riêng cho {data.displayName}
                </p>
              </div>

              {/* 4 thẻ chỉ số nổi bật */}
              <div className="space-y-2">
                {/* 1. Tổng chi thực tế */}
                <div className="rounded-2xl border-2 border-emerald-400 border-b-4 border-b-emerald-600 bg-[#FFFDF9] p-2.5 text-slate-900">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-black text-emerald-700">
                    <span className="inline-flex items-center gap-1">
                      <Wallet className="size-3" />
                      01 · TỔNG CHI THỰC TẾ
                    </span>
                    <span className="text-slate-500">
                      {data.paidCountInMonth} khoản
                    </span>
                  </div>
                  <p className="mt-0.5 text-lg font-black tabular-nums leading-tight">
                    {formatVND(data.totalSpentMyShare)}
                  </p>
                </div>

                {/* 2. Khoản tốn nhất */}
                <div className="rounded-2xl border-2 border-pink-400 border-b-4 border-b-pink-600 bg-[#FFFDF9] p-2.5 text-slate-900">
                  <p className="text-[10px] font-black text-pink-600">
                    02 · KHOẢN TỐN NHẤT THÁNG
                  </p>
                  <p className="mt-0.5 truncate text-base font-black leading-tight">
                    {data.topExpense ? data.topExpense.name : "Chưa có dữ liệu"}
                  </p>
                  {data.topExpense && (
                    <p className="text-[11px] font-bold text-slate-600 tabular-nums">
                      Phần của bạn: {formatVND(data.topExpense.amount)}
                    </p>
                  )}
                </div>

                {/* 3. Tiền cứu được từ Trial / Đóng đúng hạn */}
                <div className="rounded-2xl border-2 border-amber-400 border-b-4 border-b-amber-600 bg-[#FFFDF9] p-2.5 text-slate-900">
                  <p className="inline-flex items-center gap-1 text-[10px] font-black text-amber-700">
                    <ShieldCheck className="size-3" />
                    {hasSavedTrials
                      ? "03 · TIỀN CỨU NHỜ HỦY DÙNG THỬ"
                      : "03 · KỶ LUẬT ĐÚNG HẠN"}
                  </p>
                  <p className="mt-0.5 text-base font-black tabular-nums leading-tight">
                    {hasSavedTrials
                      ? formatVND(data.savedFromTrials)
                      : `${data.onTimeCount} kỳ đóng đúng hạn`}
                  </p>
                  <p className="text-[10px] font-bold text-slate-600">
                    {hasSavedTrials
                      ? `Đã chặn kịp ${data.cancelledTrialsInMonthCount} gói Dùng thử`
                      : "Giữ ví chủ động mỗi tháng!"}
                  </p>
                </div>

                {/* 4. Chuỗi Streak & Huy hiệu */}
                <div className="rounded-2xl border-2 border-violet-400 border-b-4 border-b-violet-600 bg-[#FFFDF9] p-2.5 text-slate-900">
                  <p className="inline-flex items-center gap-1 text-[10px] font-black text-violet-700">
                    <Flame className="size-3 fill-amber-500 text-amber-500" />
                    04 · CHUỖI LỬA &amp; HUY HIỆU
                  </p>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2">
                    <span className="text-base font-black tabular-nums">
                      {data.streak.current} kỳ liên tiếp
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-700">
                      <Trophy className="size-3" />
                      {data.badges.unlocked}/{data.badges.total} huy hiệu
                    </span>
                  </div>
                </div>
              </div>

              {/* Chân thẻ thương hiệu */}
              <p className="text-center text-[11px] font-extrabold text-white/90">
                TingVí — Nhắc kịp hạn, ví luôn an toàn
              </p>
            </div>
          )}
        </div>

        {/* Cụm nút tải ảnh PNG & Chia sẻ cố định ở đáy */}
        <div className="sticky bottom-0 z-10 flex gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5 md:py-4">
          <Button
            type="button"
            size="lg"
            disabled={!data || loading || exporting !== null}
            onClick={() => void handleDownloadPng()}
            className="flex-1"
          >
            {exporting === "download" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Tải ảnh về máy
          </Button>

          {canShareApi && (
            <Button
              type="button"
              variant="accent"
              size="lg"
              disabled={!data || loading || exporting !== null}
              onClick={() => void handleSharePng()}
              className="shrink-0"
            >
              {exporting === "share" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Share2 className="size-4" />
              )}
              Chia sẻ
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
