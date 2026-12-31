"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Radar,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "cn";
import { formatVND, getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import type {
  HistoryExportRange,
  MonthlySpendingPoint,
  MonthlySpendingSeries,
  PaymentHistoryRecord,
} from "@/src/lib/spending-history";
import { TingViEmptyIllustration } from "@/components/brand/tingvi-illustrations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { RecapDialog } from "@/components/recap/recap-dialog";
import { ChartCardSkeleton } from "@/components/shared/tingvi-skeletons";

interface HistoryApiResponse {
  all_series: MonthlySpendingSeries;
  variable_series: MonthlySpendingSeries;
  total_logs_count: number;
  recent_payments: PaymentHistoryRecord[];
}

type ChartScope = "all" | "variable";

const EXPORT_RANGES: Array<{ value: HistoryExportRange; label: string }> = [
  { value: "this_month", label: "Tháng này" },
  { value: "6_months", label: "6 tháng gần nhất" },
  { value: "all", label: "Tất cả" },
];

function formatCompactVndAxis(value: number): string {
  if (value === 0) return "0đ";
  if (value >= 1_000_000) {
    const tr = value / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)}tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return `${value}đ`;
}

function formatVnPaidDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function CustomBarTooltip({
  active,
  payload,
  averageAmount,
}: {
  active?: boolean;
  payload?: Array<{ payload: MonthlySpendingPoint }>;
  averageAmount: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-2xl border-2 border-border bg-popover p-3 text-popover-foreground shadow-lg text-xs space-y-1 max-w-[230px]">
      <p className="font-black text-sm text-foreground">{point.fullLabel}</p>
      <p className="font-black text-base text-emerald-600 dark:text-emerald-400 tabular-nums">
        {formatVND(point.total_my_share)}
      </p>
      <p className="font-semibold text-muted-foreground tabular-nums">
        {point.count > 0
          ? `${point.count} khoản đã đóng (phần của bạn)`
          : "Chưa có khoản thanh toán nào"}
      </p>
      {point.count > 0 && averageAmount > 0 && point.diff_percent !== 0 && (
        <p
          className={cn(
            "font-extrabold pt-0.5 tabular-nums",
            point.is_anomaly
              ? "text-orange-600 dark:text-orange-400"
              : point.diff_percent > 0
                ? "text-amber-600 dark:text-amber-400"
                : "text-emerald-600 dark:text-emerald-400"
          )}
        >
          {point.diff_percent > 0
            ? `Tăng +${point.diff_percent}% so với trung bình`
            : `Thấp hơn ${point.diff_percent}% so với trung bình`}
        </p>
      )}
    </div>
  );
}

export function SpendingHistorySection() {
  const { isPro, openUpgradeModal } = usePro();
  const [data, setData] = React.useState<HistoryApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [scope, setScope] = React.useState<ChartScope>("all");
  const [exportRange, setExportRange] =
    React.useState<HistoryExportRange>("6_months");
  const [exporting, setExporting] = React.useState(false);
  const [exportNotice, setExportNotice] = React.useState<string | null>(null);
  const [recapOpen, setRecapOpen] = React.useState(false);

  const fetchHistory = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const res = await fetch("/api/analytics/history", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setErrorMessage(json.error || "Không thể tải lịch sử chi tiêu.");
        return;
      }
      setData(json);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải thống kê 6 tháng.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  React.useEffect(() => {
    const handleRefresh = () => {
      void fetchHistory();
    };
    window.addEventListener("tingvi:data-updated", handleRefresh);
    return () =>
      window.removeEventListener("tingvi:data-updated", handleRefresh);
  }, [fetchHistory]);

  async function handleExportCsv() {
    if (!isPro) {
      openUpgradeModal("recap_csv");
      return;
    }
    setExporting(true);
    setExportNotice(null);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/export/history?range=${exportRange}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        if (res.status === 403 && errJson.code === "PRO_REQUIRED") {
          openUpgradeModal("recap_csv");
          return;
        }
        setErrorMessage(errJson.error || "Không thể xuất file CSV.");
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const fallbackName = `tingvi-lich-su-chi-tieu-${getTodayInHoChiMinh()}.csv`;
      const fileName = match?.[1] || fallbackName;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      setExportNotice(`Đã tải xuống tệp ${fileName} (chuẩn UTF-8 tiếng Việt).`);
      setTimeout(() => setExportNotice(null), 4000);
    } catch {
      setErrorMessage("Lỗi kết nối khi tải tệp CSV.");
    } finally {
      setExporting(false);
    }
  }

  const activeSeries =
    scope === "variable" ? data?.variable_series : data?.all_series;

  const displayedPayments = React.useMemo(() => {
    const list = data?.recent_payments ?? [];
    if (scope === "variable") {
      return list.filter((p) => p.is_variable_amount);
    }
    return list;
  }, [data, scope]);

  const hasChartData = (activeSeries?.total_6m_count ?? 0) > 0;

  return (
    <div className="space-y-5">
      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {exportNotice && (
        <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
          <AlertDescription className="font-bold">
            {exportNotice}
          </AlertDescription>
        </Alert>
      )}

      {/* Banner nổi bật: Thẻ tổng kết tháng TingVí Recap */}
      <Card className="border-pink-200/90 bg-gradient-to-r from-emerald-50/80 via-card to-pink-50/80 dark:border-pink-900/60 dark:from-emerald-950/30 dark:via-card dark:to-pink-950/30">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5 min-w-0">
            <p className="flex items-center gap-1.5 text-sm sm:text-base font-black text-foreground">
              <Sparkles className="size-4.5 text-amber-500 shrink-0" />
              <span>Thẻ tổng kết cuối tháng — TingVí Recap</span>
            </p>
            <p className="text-xs font-semibold text-muted-foreground">
              Xem tổng chi tháng, khoản tốn nhất, tiền cứu từ gói Trial &amp; tải ảnh PNG tỷ lệ 9:16 siêu sắc nét.
            </p>
          </div>
          <Button
            type="button"
            variant="accent"
            size="default"
            onClick={() => {
              if (!isPro) {
                openUpgradeModal("recap_csv");
                return;
              }
              setRecapOpen(true);
            }}
            className="shrink-0 w-full sm:w-auto"
          >
            <Sparkles className="size-4" />
            Xem TingVí Recap
            {!isPro && <ProCrownBadge size="xs" />}
          </Button>
        </CardContent>
      </Card>

      {/* 1. BIỂU ĐỒ CỘT 6 THÁNG GẦN NHẤT */}
      <Card>
        <CardHeader className="pb-3 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg font-black">
                <BarChart3 className="size-5 text-primary" />
                <span>Lịch sử chi tiêu 6 tháng gần nhất</span>
              </CardTitle>
              <CardDescription className="text-xs font-semibold">
                So sánh tổng tiền phần của bạn đã đóng từng tháng và phát hiện tháng tăng bất thường (≥ 15%).
              </CardDescription>
            </div>

            {/* Bộ lọc nhanh trên biểu đồ */}
            <div
              role="tablist"
              aria-label="Lọc loại khoản chi trên biểu đồ"
              className="flex gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border-2 bg-muted/40 p-1 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={scope === "all"}
                onClick={() => setScope("all")}
                className={cn(
                  "min-h-10 shrink-0 rounded-xl border-2 border-b-4 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                  scope === "all"
                    ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                    : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                Tất cả khoản chi
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === "variable"}
                onClick={() => setScope("variable")}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border-2 border-b-4 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                  scope === "variable"
                    ? "border-amber-600 border-b-amber-700 bg-amber-500 text-white"
                    : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Zap className="size-3.5" />
                Chỉ khoản biến động (Điện, Nước...)
              </button>
            </div>
          </div>

          {/* Tóm tắt nhanh & Cảnh báo tăng bất thường */}
          {!loading && activeSeries && hasChartData && (
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-2xl border-2 bg-muted/30 px-3 py-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Tổng 6 tháng
                  </p>
                  <p className="text-base sm:text-lg font-black text-foreground tabular-nums whitespace-nowrap">
                    {formatVND(activeSeries.total_6m_amount)}
                  </p>
                </div>

                <div className="rounded-2xl border-2 bg-muted/30 px-3 py-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Trung bình / tháng có chi
                  </p>
                  <p className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                    {formatVND(activeSeries.average_amount)}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1 rounded-2xl border-2 bg-muted/30 px-3 py-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Số lượt đã đóng
                  </p>
                  <p className="text-base sm:text-lg font-black text-foreground tabular-nums">
                    {activeSeries.total_6m_count} khoản
                  </p>
                </div>
              </div>

              {activeSeries.anomaly_months.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-orange-200 bg-orange-50/80 px-3.5 py-2.5 text-xs font-extrabold text-orange-800 dark:border-orange-900/70 dark:bg-orange-950/35 dark:text-orange-200">
                  <AlertTriangle className="size-4 shrink-0 text-orange-500" />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeSeries.anomaly_months.map((m) => (
                      <Badge
                        key={m.monthKey}
                        className="rounded-full bg-orange-500 text-white hover:bg-orange-500 text-[11px] font-black"
                      >
                        {m.fullLabel}: Tăng +{m.diff_percent}% so với trung bình
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent>
          {loading ? (
            <ChartCardSkeleton />
          ) : !hasChartData ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed py-8 px-4 text-center">
              <TingViEmptyIllustration variant="all" className="h-28 w-40" />
              <div className="space-y-1 max-w-sm">
                <h3 className="text-base font-black text-foreground">
                  {scope === "variable" && (data?.total_logs_count ?? 0) > 0
                    ? "Chưa có lịch sử thanh toán khoản biến động"
                    : "Chưa có lịch sử thanh toán nào"}
                </h3>
                <p className="text-xs font-semibold text-muted-foreground leading-relaxed">
                  {scope === "variable" && (data?.total_logs_count ?? 0) > 0
                    ? "Bật cờ \"Hóa đơn biến động\" cho Điện, Nước... và bấm \"Đã đóng\" mỗi kỳ để soi tháng nào tăng vọt nhé!"
                    : "Hãy bấm nút \"Đã đóng\" trên màn hình Radar mỗi khi thanh toán hóa đơn để TingVí tự động vẽ biểu đồ chi tiêu 6 tháng cho bạn."}
                </p>
              </div>
              <Link
                href="/"
                className={buttonVariants({ size: "sm", className: "mt-1" })}
              >
                <Radar className="size-4" />
                Mở Radar bấm &ldquo;Đã đóng&rdquo;
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeSeries?.months ?? []}
                    margin={{ top: 14, right: 8, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: "var(--muted-foreground)",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      tickFormatter={formatCompactVndAxis}
                      tick={{
                        fill: "var(--muted-foreground)",
                        fontSize: 11,
                        fontWeight: 600,
                      }}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                      content={
                        <CustomBarTooltip
                          averageAmount={activeSeries?.average_amount ?? 0}
                        />
                      }
                    />
                    {(activeSeries?.average_amount ?? 0) > 0 && (
                      <ReferenceLine
                        y={activeSeries?.average_amount}
                        stroke="#f59e0b"
                        strokeDasharray="5 4"
                        strokeWidth={2}
                      />
                    )}
                    <Bar
                      dataKey="total_my_share"
                      radius={[10, 10, 4, 4]}
                      maxBarSize={46}
                    >
                      {(activeSeries?.months ?? []).map((entry) => {
                        const fill =
                          entry.total_my_share === 0
                            ? "var(--muted)"
                            : entry.is_anomaly
                              ? entry.diff_percent >= 30
                                ? "#f43f5e"
                                : "#f97316"
                              : "#10b981";
                        return <Cell key={entry.monthKey} fill={fill} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Chú thích màu sắc biểu đồ */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-emerald-500" />
                  Bình thường
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-orange-500" />
                  Cao hơn TB ≥ 15%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-500" />
                  Mức trung bình ({formatVND(activeSeries?.average_amount ?? 0)})
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. XUẤT FILE CSV CHUẨN UTF-8 BOM */}
      <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/50 via-card to-pink-50/30 dark:border-emerald-900/60 dark:from-emerald-950/25 dark:via-card dark:to-pink-950/15">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <FileSpreadsheet className="size-5 text-emerald-600 dark:text-emerald-400" />
            <span>Xuất file CSV lịch sử chi tiêu</span>
          </CardTitle>
          <CardDescription className="text-xs font-semibold">
            Tải bảng chi tiết đã thanh toán (đính kèm UTF-8 BOM chống lỗi font tiếng Việt khi mở bằng Excel hoặc Google Sheets).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5">
          <div className="flex flex-wrap gap-2">
            {EXPORT_RANGES.map((opt) => {
              const active = exportRange === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setExportRange(opt.value)}
                  className={cn(
                    "min-h-10 rounded-xl border-2 border-b-4 px-3.5 py-1.5 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                    active
                      ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                      : "border-border border-b-slate-300 bg-card text-muted-foreground hover:text-foreground dark:border-b-slate-700"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => void handleExportCsv()}
            disabled={exporting}
            className="w-full sm:w-auto"
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Xuất file CSV
            {!isPro && <ProCrownBadge size="xs" />}
          </Button>
        </CardContent>
      </Card>

      {/* 3. DANH SÁCH GIAO DỊCH ĐÃ ĐÓNG GẦN NHẤT */}
      {!loading && displayedPayments.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-black">
              <TrendingUp className="size-4.5 text-primary" />
              <span>Giao dịch đã đóng gần đây</span>
            </CardTitle>
            <CardDescription className="text-xs font-semibold">
              Hiển thị {displayedPayments.length} lần thanh toán mới nhất theo bộ lọc hiện tại.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {displayedPayments.map((rec) => {
              const visual = resolveServiceVisual({
                name: rec.item_name,
                category: rec.item_category,
                item_type: rec.item_type,
              });
              const Icon = visual.icon;

              return (
                <div
                  key={rec.id}
                  className="flex items-center gap-3 rounded-2xl border-2 bg-muted/20 p-3"
                >
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                      visual.bgClass
                    )}
                  >
                    <Icon className="size-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-extrabold text-foreground">
                        {rec.item_name}
                      </p>
                      {rec.split_count > 1 && (
                        <Badge
                          variant="secondary"
                          className="rounded-full text-[10px] font-extrabold gap-0.5"
                        >
                          <Users className="size-2.5" />
                          Chia {rec.split_count}
                        </Badge>
                      )}
                      {rec.is_variable_amount && (
                        <Badge
                          variant="outline"
                          className="rounded-full text-[10px] font-bold"
                        >
                          Biến động
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                      Đóng lúc {formatVnPaidDateTime(rec.paid_at)} •{" "}
                      {rec.item_category}
                    </p>
                    {rec.note && (
                      <p className="truncate text-[11px] text-muted-foreground italic">
                        {rec.note}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatVND(rec.my_share_amount)}
                    </p>
                    {rec.split_count > 1 && (
                      <p className="text-[10px] font-semibold text-muted-foreground tabular-nums whitespace-nowrap">
                        Tổng {formatVND(rec.paid_amount)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <RecapDialog open={recapOpen} onOpenChange={setRecapOpen} />
    </div>
  );
}
