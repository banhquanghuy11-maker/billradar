"use client";

import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Crown,
  FileSpreadsheet,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { formatVND } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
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
        console.error("[WalletStatsTab] export excel error:", json);
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: {
              text: toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chưa xuất được bảng Excel, bạn thử lại nhé."
              ),
            },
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
    } catch (err) {
      console.error("[WalletStatsTab] export excel network error:", err);
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: {
            text: toFriendlyErrorMessage(
              err,
              "Chưa tải được bảng Excel, bạn thử lại nhé."
            ),
          },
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
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-2xs dark:border-white/10 dark:bg-[#131A26]">
          <button
            type="button"
            onClick={() => onChangeMonth(-1)}
            aria-label="Tháng trước"
            className="flex size-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="min-w-[92px] text-center text-xs font-semibold tabular-nums">
            {loadingMonth ? "..." : formatMonthTitle(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(1)}
            aria-label="Tháng sau"
            className="flex size-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 cursor-pointer"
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
              <Sparkles className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              Bản tin tuần
            </Button>
          )}
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onOpenStory}
          >
            <Camera className="size-3.5 text-slate-600 dark:text-slate-300" />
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

      {/* Tóm tắt Thu / Chi tháng */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-muted-foreground">
              Đã chi tháng này
            </p>
            <span className="flex size-6 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <ArrowUpRight className="size-3.5" />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            {hideNumbers ? "••••••" : formatVND(totalExpense)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-muted-foreground">
              Đã thu tháng này
            </p>
            <span className="flex size-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <ArrowDownLeft className="size-3.5" />
            </span>
          </div>
          <p className="mt-1.5 text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {hideNumbers ? "••••••" : formatVND(totalIncome)}
          </p>
        </div>
      </div>

      {/* Biểu đồ tròn danh mục */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-3">
          <p className="text-sm font-semibold text-foreground">
            Cơ cấu chi tiêu theo danh mục
          </p>
          <SpendingDonutSvg
            slices={slices}
            totalExpense={totalExpense}
            activeCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            hideNumbers={hideNumbers}
          />
          {!loadingMonth && slices.length === 0 && (
            <div className="space-y-2.5 pt-1 text-center">
              <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
                Ghi thử vài khoản chi tiêu để xem tiền tháng này đang đi về đâu theo từng danh mục.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"))
                }
                className="rounded-xl font-semibold"
              >
                <Plus className="size-4" />
                <span>Ghi khoản đầu tiên</span>
              </Button>
            </div>
          )}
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
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/70 px-3 py-2 text-xs transition-colors hover:bg-slate-100/80 cursor-pointer dark:border-white/8 dark:bg-slate-800/40 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: s.colorHex }}
                    />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-foreground tabular-nums">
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
