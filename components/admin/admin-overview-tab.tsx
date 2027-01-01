"use client";

import * as React from "react";
import {
  BarChart3,
  BellRing,
  CheckCircle2,
  Clock,
  Crown,
  Gift,
  Loader2,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import {
  FINANCIAL_GOAL_CONFIGS,
  PERSONA_CONFIGS,
  USER_PERSONA_LIST,
} from "@/src/lib/persona-config";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatAdminShortTime,
  formatPlanShortBadge,
  type AdminDailyPoint,
  type AdminOverviewDTO,
  type AdminProOrderRow,
} from "./admin-types";

interface AdminOverviewTabProps {
  data: AdminOverviewDTO;
  busyOrderId: string | null;
  onApproveOrder: (order: AdminProOrderRow) => Promise<void>;
  onRejectOrder: (order: AdminProOrderRow) => Promise<void>;
  onJumpToOrders: () => void;
}

export function AdminOverviewTab({
  data,
  busyOrderId,
  onApproveOrder,
  onRejectOrder,
  onJumpToOrders,
}: AdminOverviewTabProps) {
  const kpis = data.kpis;
  const series: AdminDailyPoint[] = React.useMemo(
    () => data.daily_7d_series ?? [],
    [data.daily_7d_series]
  );
  const [selectedDayIdx, setSelectedDayIdx] = React.useState<number>(() =>
    Math.max(0, series.length - 1)
  );
  const [chartMetric, setChartMetric] = React.useState<"users" | "revenue">(
    "users"
  );

  React.useEffect(() => {
    setSelectedDayIdx((prev) =>
      prev >= series.length ? Math.max(0, series.length - 1) : prev
    );
  }, [series.length]);

  // Các đơn người dùng đã bấm "Tôi đã chuyển khoản" cần duyệt gấp ngay trên Tổng quan
  const urgentOrders = React.useMemo(
    () =>
      data.pro_orders.filter(
        (o) =>
          (o.status === "pending" || o.status === "confirmed_by_user") &&
          (Boolean(o.user_marked_paid_at) || o.status === "confirmed_by_user")
      ),
    [data.pro_orders]
  );

  const maxMetricVal = React.useMemo(() => {
    let max = 0;
    for (const pt of series) {
      const v = chartMetric === "users" ? pt.new_users : pt.pro_revenue;
      if (v > max) max = v;
    }
    return max;
  }, [series, chartMetric]);

  const activeDay = series[selectedDayIdx] ?? series[series.length - 1] ?? null;
  const personaBreakdown = data.persona_breakdown ?? {
    student: 0,
    worker: 0,
    freelancer: 0,
    family: 0,
  };
  const personaTotal = Math.max(
    1,
    USER_PERSONA_LIST.reduce((s, key) => s + (personaBreakdown[key] ?? 0), 0)
  );
  const topGoalConfig = data.top_goal
    ? FINANCIAL_GOAL_CONFIGS[data.top_goal]
    : null;
  const groupsBreakdown = data.groups_breakdown ?? { split: 0, fund: 0 };
  const rewardsSummary = data.rewards_summary ?? {
    total_redemptions: 0,
    total_points_spent: 0,
  };

  return (
    <div className="space-y-4">
      {/* 6 THẺ KPI VỚI ANIMATED NUMBER */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
        {/* 1. Tổng người dùng */}
        <Card className="border-emerald-200/80 bg-gradient-to-br from-[#E8FBF3]/75 via-card to-card dark:border-emerald-900/60 dark:from-emerald-950/35">
          <CardContent className="p-3.5 sm:p-4 space-y-1">
            <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <span>Tổng người dùng</span>
              <Users className="size-4 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-foreground">
              <AnimatedNumber value={kpis.total_users} />
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              {kpis.active_items_total} hóa đơn đang bật
            </p>
          </CardContent>
        </Card>

        {/* 2. User mới hôm nay / 7 ngày */}
        <Card className="border-sky-200/80 bg-gradient-to-br from-[#E0F2FE]/75 via-card to-card dark:border-sky-900/60 dark:from-sky-950/35">
          <CardContent className="p-3.5 sm:p-4 space-y-1">
            <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-sky-700 dark:text-sky-300">
              <span>User mới</span>
              <UserPlus className="size-4 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-foreground">
              +<AnimatedNumber value={kpis.new_users_today ?? 0} />
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              Hôm nay · 7 ngày: +{kpis.new_users_7d}
            </p>
          </CardContent>
        </Card>

        {/* 3. Thành viên Pro */}
        <Card className="border-amber-200/80 bg-gradient-to-br from-[#FEF3C7]/80 via-card to-card dark:border-amber-900/60 dark:from-amber-950/35">
          <CardContent className="p-3.5 sm:p-4 space-y-1">
            <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-amber-700 dark:text-amber-300">
              <span>Thành viên Pro</span>
              <Crown className="size-4 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
              <AnimatedNumber value={kpis.pro_members_count} />
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              Đang hoạt động
            </p>
          </CardContent>
        </Card>

        {/* 4. Đơn chờ duyệt (nháy đỏ nếu > 0) */}
        <button
          type="button"
          onClick={onJumpToOrders}
          className="text-left cursor-pointer"
        >
          <Card
            className={cn(
              "h-full transition-transform active:scale-[0.98]",
              kpis.pro_pending_orders_count > 0
                ? "border-rose-300 bg-gradient-to-br from-[#FFE4EC] via-card to-card dark:border-rose-800 dark:from-rose-950/45"
                : "border-border bg-card"
            )}
          >
            <CardContent className="p-3.5 sm:p-4 space-y-1">
              <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-rose-600 dark:text-rose-300">
                <span className="flex items-center gap-1.5">
                  Đơn chờ duyệt
                  {kpis.pro_pending_orders_count > 0 && (
                    <span className="size-2 rounded-full bg-rose-500 animate-ping" />
                  )}
                </span>
                <Clock className="size-4 shrink-0" />
              </div>
              <p
                className={cn(
                  "text-2xl sm:text-3xl font-black",
                  kpis.pro_pending_orders_count > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-foreground"
                )}
              >
                <AnimatedNumber value={kpis.pro_pending_orders_count} />
              </p>
              <p className="text-[11px] font-bold text-muted-foreground">
                {kpis.pro_confirmed_waiting_count} đã báo chuyển khoản
              </p>
            </CardContent>
          </Card>
        </button>

        {/* 5. Doanh thu tháng này */}
        <Card className="border-emerald-200/80 bg-gradient-to-br from-[#E8FBF3]/60 via-card to-card dark:border-emerald-900/60 dark:from-emerald-950/25">
          <CardContent className="p-3.5 sm:p-4 space-y-1">
            <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <span>Doanh thu tháng</span>
              <TrendingUp className="size-4 shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
              <AnimatedNumber
                value={kpis.pro_revenue_this_month ?? 0}
                formatter={formatVND}
              />
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              Đơn Pro đã duyệt tháng này
            </p>
          </CardContent>
        </Card>

        {/* 6. Tổng doanh thu */}
        <Card className="border-violet-200/80 bg-gradient-to-br from-[#F3E8FF]/65 via-card to-card dark:border-violet-900/60 dark:from-violet-950/25">
          <CardContent className="p-3.5 sm:p-4 space-y-1">
            <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-violet-700 dark:text-violet-300">
              <span>Tổng doanh thu</span>
              <Wallet className="size-4 shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-foreground whitespace-nowrap">
              <AnimatedNumber
                value={kpis.pro_revenue_total}
                formatter={formatVND}
              />
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              Tích lũy toàn thời gian
            </p>
          </CardContent>
        </Card>
      </div>

      {/* KHỐI CẦN XỬ LÝ NGAY — DUYỆT 1 CHẠM TỪ TRANG TỔNG QUAN */}
      {urgentOrders.length > 0 && (
        <Card className="border-rose-300 bg-gradient-to-r from-[#FFE4EC]/75 via-card to-[#FEF3C7]/45 dark:border-rose-800 dark:from-rose-950/40 dark:via-card dark:to-amber-950/20">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-2xl bg-rose-500 text-white shadow-xs animate-pulse">
                  <BellRing className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-foreground">
                    Cần xử lý ngay ({urgentOrders.length})
                  </h2>
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Khách đã bấm &ldquo;Tôi đã chuyển khoản&rdquo;
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={onJumpToOrders}
              >
                Xem tất cả
              </Button>
            </div>

            <div className="space-y-2">
              {urgentOrders.slice(0, 5).map((order) => {
                const busy = busyOrderId === order.id;
                return (
                  <div
                    key={order.id}
                    className="flex flex-col gap-2.5 rounded-2xl border-2 border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-black text-foreground">
                          {order.user_name || order.user_email}
                        </span>
                        <Badge className="rounded-full bg-[#FEF3C7] text-amber-900 hover:bg-[#FEF3C7] text-[10px] font-black dark:bg-amber-950/70 dark:text-amber-200">
                          {formatPlanShortBadge(order)}
                        </Badge>
                        {order.voucher_code && (
                          <Badge variant="outline" className="rounded-full text-[10px] font-black">
                            🏷️ {order.voucher_code}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs font-bold text-muted-foreground tabular-nums">
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {formatVND(order.amount)}
                        </strong>{" "}
                        · Mã CK:{" "}
                        <code className="font-mono font-black text-foreground">
                          {order.transfer_code}
                        </code>{" "}
                        · {formatAdminShortTime(order.user_marked_paid_at || order.created_at)}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => void onApproveOrder(order)}
                      >
                        {busy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="size-3.5" />
                        )}
                        Duyệt ngay
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void onRejectOrder(order)}
                      >
                        <XCircle className="size-3.5 text-rose-500" />
                        Từ chối
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 2 THẺ THỐNG KÊ MỚI: PHÂN BỔ ĐỐI TƯỢNG & CỬA HÀNG ĐIỂM TING + NHÓM */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Card 1: Phân bổ Đối tượng & Mục tiêu phổ biến nhất */}
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/60 dark:text-sky-300">
                  <Target className="size-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-black text-foreground">
                    Phân bổ đối tượng
                  </h2>
                  <p className="truncate text-[11px] font-bold text-muted-foreground">
                    {topGoalConfig
                      ? `Mục tiêu top: ${topGoalConfig.emoji} ${topGoalConfig.shortLabel}`
                      : "Chưa có dữ liệu mục tiêu"}
                  </p>
                </div>
              </div>
              {topGoalConfig && (
                <Badge className="shrink-0 rounded-full bg-[#E8FBF3] text-emerald-800 hover:bg-[#E8FBF3] text-[10px] font-black dark:bg-emerald-950/70 dark:text-emerald-200">
                  {data.goal_breakdown?.[data.top_goal!] ?? 0} user
                </Badge>
              )}
            </div>

            <div className="space-y-2">
              {USER_PERSONA_LIST.map((key) => {
                const cfg = PERSONA_CONFIGS[key];
                const count = personaBreakdown[key] ?? 0;
                const pct =
                  kpis.total_users > 0
                    ? Math.round((count / personaTotal) * 100)
                    : 0;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="truncate text-foreground">
                        {cfg.emoji} {cfg.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        <strong className="text-foreground">{count}</strong> ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-500 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Tổng lượt đổi thưởng Điểm Ting & Nhóm đang hoạt động */}
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                <Gift className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-black text-foreground">
                  Điểm Ting &amp; Nhóm hoạt động
                </h2>
                <p className="text-[11px] font-bold text-muted-foreground">
                  Tương tác Cửa hàng Điểm Ting và không gian nhóm
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border-2 border-amber-200/80 bg-[#FEF3C7]/40 p-3 dark:border-amber-900/60 dark:bg-amber-950/20">
                <p className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                  Lượt đổi thưởng
                </p>
                <p className="mt-0.5 text-2xl font-black text-foreground tabular-nums">
                  <AnimatedNumber value={rewardsSummary.total_redemptions} />
                </p>
                <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                  {rewardsSummary.total_points_spent.toLocaleString("vi-VN")} điểm đã đổi
                </p>
              </div>

              <div className="rounded-2xl border-2 border-pink-200/80 bg-[#FFE4EC]/40 p-3 dark:border-pink-900/60 dark:bg-pink-950/20">
                <p className="text-[11px] font-extrabold text-pink-800 dark:text-pink-300">
                  Nhóm hoạt động
                </p>
                <p className="mt-0.5 text-2xl font-black text-foreground tabular-nums">
                  <AnimatedNumber value={kpis.active_groups_total ?? 0} />
                </p>
                <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                  {groupsBreakdown.split} chia tiền · {groupsBreakdown.fund} quỹ chung
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border-2 border-border bg-muted/30 px-3 py-2 text-xs font-bold text-muted-foreground">
              <span>Tổng thành viên trong nhóm</span>
              <span className="font-black text-foreground tabular-nums">
                {kpis.group_members_total ?? 0} thành viên
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* BIỂU ĐỒ CỘT SVG 7 NGÀY GẦN NHẤT */}
      {series.length > 0 && (
        <Card>
          <CardContent className="space-y-3.5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-2xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <BarChart3 className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-foreground">
                    Biểu đồ 7 ngày gần nhất
                  </h2>
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Chạm cột để xem số liệu từng ngày
                  </p>
                </div>
              </div>

              <div className="flex rounded-2xl border-2 border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setChartMetric("users")}
                  className={cn(
                    "min-h-8 rounded-xl px-2.5 text-xs font-black transition-all cursor-pointer",
                    chartMetric === "users"
                      ? "bg-emerald-500 text-white shadow-xs"
                      : "text-muted-foreground"
                  )}
                >
                  Đăng ký mới
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("revenue")}
                  className={cn(
                    "min-h-8 rounded-xl px-2.5 text-xs font-black transition-all cursor-pointer",
                    chartMetric === "revenue"
                      ? "bg-amber-500 text-white shadow-xs"
                      : "text-muted-foreground"
                  )}
                >
                  Doanh thu Pro
                </button>
              </div>
            </div>

            {activeDay && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-border bg-muted/40 px-3 py-2 text-xs">
                <span className="font-black text-foreground">
                  Ngày {activeDay.label}
                </span>
                <div className="flex flex-wrap items-center gap-3 font-extrabold tabular-nums">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    +{activeDay.new_users} user mới
                  </span>
                  <span className="text-amber-600 dark:text-amber-400">
                    {formatVND(activeDay.pro_revenue)} ({activeDay.approved_orders} đơn)
                  </span>
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${series.length * 56} 170`}
              className="h-44 w-full overflow-visible select-none"
              role="img"
              aria-label="Biểu đồ 7 ngày gần nhất"
            >
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 18 + 122 * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={4}
                    x2={series.length * 56 - 4}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.1}
                    strokeDasharray="3 4"
                  />
                );
              })}

              {series.map((pt, idx) => {
                const val =
                  chartMetric === "users" ? pt.new_users : pt.pro_revenue;
                const isSelected = idx === selectedDayIdx;
                const barH =
                  maxMetricVal > 0
                    ? Math.max(val > 0 ? 8 : 3, (val / maxMetricVal) * 122)
                    : 4;
                const x = idx * 56 + 13;
                const y = 18 + (122 - barH);

                return (
                  <g
                    key={pt.date}
                    onClick={() => setSelectedDayIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={idx * 56 + 3}
                      y={2}
                      width={50}
                      height={164}
                      rx={12}
                      fill="currentColor"
                      fillOpacity={isSelected ? 0.08 : 0}
                    />
                    <rect
                      x={x}
                      y={y}
                      width={30}
                      height={barH}
                      rx={8}
                      className={cn(
                        "transition-all duration-300",
                        chartMetric === "users"
                          ? isSelected
                            ? "fill-emerald-500 dark:fill-emerald-400"
                            : "fill-emerald-400/75 dark:fill-emerald-500/60"
                          : isSelected
                            ? "fill-amber-500 dark:fill-amber-400"
                            : "fill-amber-400/75 dark:fill-amber-500/60"
                      )}
                    />
                    {val > 0 && (
                      <text
                        x={x + 15}
                        y={y - 5}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="900"
                        className="fill-foreground"
                      >
                        {chartMetric === "users"
                          ? val
                          : formatShortCompactVnd(val)}
                      </text>
                    )}
                    <text
                      x={x + 15}
                      y={158}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isSelected ? "900" : "700"}
                      className={
                        isSelected ? "fill-foreground" : "fill-muted-foreground"
                      }
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
