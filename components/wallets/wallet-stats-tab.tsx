"use client";

import * as React from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Crown,
  FileSpreadsheet,
  Loader2,
  Sparkles,
} from "lucide-react";
import { formatVND } from "@/src/lib/billing-date";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  SixMonthTrendChart,
  type SixMonthTrendPoint,
} from "./six-month-trend-chart";
import { SpendingDonutSvg, type DonutSliceItem } from "./spending-donut-svg";

export interface MonthlyTxSummary {
  month: string;
  total_expense: number;
  total_income: number;
  net: number;
  count: number;
  category_breakdown: DonutSliceItem[];
}

interface WalletStatsTabProps {
  monthKey: string;
  loadingMonth: boolean;
  hideNumbers: boolean;
  summary: MonthlyTxSummary | null;
  sixMonthTrend: SixMonthTrendPoint[];
  onChangeMonth: (deltaMonths: number) => void;
  onOpenStory: () => void;
  onOpenWeekly?: () => void;
}

function formatMonthTitle(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `Tháng ${m}/${y}`;
}

export function WalletStatsTab({
  monthKey,
  loadingMonth,
  hideNumbers,
  summary,
  sixMonthTrend,
  onChangeMonth,
  onOpenStory,
  onOpenWeekly,
}: WalletStatsTabProps) {
  const { isPro, openUpsell } = usePro();
  const { excelExportCredits, syncRewardBalances, openRewardShop } =
    useMascot();
  const [selectedCategory, setSelectedCategory] = React.useState<string | null>(
    null
  );
  const [exporting, setExporting] = React.useState(false);

  const slices = summary?.category_breakdown ?? [];
  const totalExpense = summary?.total_expense ?? 0;
  const totalIncome = summary?.total_income ?? 0;
  const canExportFree = !isPro && excelExportCredits > 0;

  async function handleExportExcel() {
    if (!isPro && excelExportCredits <= 0) {
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: {
            text: "Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k!",
          },
        })
      );
      openRewardShop();
      return;
    }

    setExporting(true);
    try {
      const res = await fetch(
        `/api/transactions/export?month=${encodeURIComponent(monthKey)}`
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        if (res.status === 403) {
          window.dispatchEvent(
            new CustomEvent("tingvi:toast", {
              detail: {
                text:
                  json.error ||
                  "Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k!",
              },
            })
          );
          if (json.can_redeem_points) openRewardShop();
          else openUpsell("excel_export");
          return;
        }
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: { text: json.error || "Chưa xuất được bảng Excel." },
          })
        );
        return;
      }

      const remainingHeader = res.headers.get(
        "X-TingVi-Excel-Credits-Remaining"
      );
      if (remainingHeader !== null) {
        const nextCredits = Number(remainingHeader);
        if (Number.isFinite(nextCredits)) {
          syncRewardBalances({ excelExportCredits: nextCredits });
        }
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tingvi-chi-tieu-${monthKey}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      triggerSparkleBurst();
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: { text: "Đã tải bảng chi tiêu Excel thành công!" },
        })
      );
    } catch {
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: { text: "Lỗi kết nối khi tải bảng Excel." },
        })
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Thanh chọn tháng + Xuất Excel + Tạo ảnh khoe */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-2xl border-2 border-border bg-card p-1">
          <button
            type="button"
            onClick={() => onChangeMonth(-1)}
            aria-label="Tháng trước"
            className="flex size-8 items-center justify-center rounded-xl hover:bg-muted cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="min-w-[92px] text-center text-xs font-black tabular-nums">
            {loadingMonth ? "..." : formatMonthTitle(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(1)}
            aria-label="Tháng sau"
            className="flex size-8 items-center justify-center rounded-xl hover:bg-muted cursor-pointer"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenWeekly && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onOpenWeekly}
            >
              <Sparkles className="size-3.5 text-emerald-500" />
              Bản tin tuần
            </Button>
          )}
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onOpenStory}
          >
            <Camera className="size-3.5 text-rose-500" />
            Ảnh khoe
          </Button>

          <Button
            type="button"
            size="xs"
            data-tour-id="pro-stats-export"
            variant={isPro || canExportFree ? "default" : "secondary"}
            disabled={exporting}
            onClick={() => void handleExportExcel()}
          >
            {exporting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-3.5" />
            )}
            <span>
              {isPro
                ? "Xuất Excel"
                : canExportFree
                  ? `Xuất Excel (Còn ${excelExportCredits} lượt)`
                  : "Xuất Excel"}
            </span>
            {!isPro && !canExportFree && (
              <Crown className="size-3 text-amber-500" />
            )}
          </Button>
        </div>
      </div>

      {/* Gợi ý 1 dòng nếu Free còn lượt miễn phí hoặc chưa có lượt */}
      {!isPro && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-amber-200/80 bg-[#FEF3C7]/45 px-3 py-2 text-[11px] font-bold text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <span>
            {canExportFree
              ? `📊 Bạn đang có ${excelExportCredits} lượt Xuất Excel miễn phí đã đổi từ Điểm Ting.`
              : "💡 Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k để xuất Excel."}
          </span>
          {!canExportFree && (
            <button
              type="button"
              onClick={openRewardShop}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-amber-950 cursor-pointer"
            >
              <Sparkles className="size-3" />
              Đổi điểm
            </button>
          )}
        </div>
      )}

      {/* Tóm tắt Thu / Chi tháng */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border-2 border-rose-200/80 bg-[#FFE4EC]/40 p-3 dark:border-rose-900/60 dark:bg-rose-950/25">
          <p className="text-[11px] font-extrabold text-muted-foreground">
            Đã chi tháng này
          </p>
          <p className="mt-0.5 text-lg font-black text-rose-600 dark:text-rose-400 tabular-nums">
            {hideNumbers ? "••••••" : formatVND(totalExpense)}
          </p>
        </div>
        <div className="rounded-2xl border-2 border-emerald-200/80 bg-[#E8FBF3]/45 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <p className="text-[11px] font-extrabold text-muted-foreground">
            Đã thu tháng này
          </p>
          <p className="mt-0.5 text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {hideNumbers ? "••••••" : formatVND(totalIncome)}
          </p>
        </div>
      </div>

      {/* Biểu đồ tròn danh mục */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <p className="text-sm font-black text-foreground">
            Cơ cấu chi tiêu theo danh mục
          </p>
          <SpendingDonutSvg
            slices={slices}
            totalExpense={totalExpense}
            activeCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            hideNumbers={hideNumbers}
          />
          {slices.length > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {slices.slice(0, 6).map((s) => (
                <button
                  key={s.category}
                  type="button"
                  onClick={() =>
                    setSelectedCategory((prev) =>
                      prev === s.category ? null : s.category
                    )
                  }
                  className="flex items-center justify-between gap-1.5 rounded-xl border border-border bg-muted/30 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <span className="truncate">
                    {s.emoji} {s.label}
                  </span>
                  <span className="shrink-0 font-black tabular-nums">
                    {hideNumbers ? "•••" : formatShortCompactVnd(s.amount)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Xu hướng 6 tháng */}
      {sixMonthTrend.length > 0 && (
        <SixMonthTrendChart data={sixMonthTrend} hideNumbers={hideNumbers} />
      )}
    </div>
  );
}
