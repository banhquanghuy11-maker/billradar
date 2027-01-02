"use client";

import * as React from "react";
import { BarChart3 } from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { Card, CardContent } from "@/components/ui/card";

export interface SixMonthTrendPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
  count: number;
}

interface SixMonthTrendChartProps {
  data: SixMonthTrendPoint[];
  hideNumbers?: boolean;
}

/**
 * Biểu đồ cột nhóm SVG siêu nhẹ so sánh Thu (xanh ngọc) vs Chi (hồng san hô) 6 tháng gần nhất.
 * Chạm vào bất kỳ tháng nào để xem số liệu chính xác, hỗ trợ mượt cả Light & Dark Mode.
 */
export function SixMonthTrendChart({
  data,
  hideNumbers = false,
}: SixMonthTrendChartProps) {
  const [selectedIndex, setSelectedIndex] = React.useState<number>(() =>
    Math.max(0, data.length - 1)
  );

  React.useEffect(() => {
    setSelectedIndex((prev) =>
      prev >= data.length ? Math.max(0, data.length - 1) : prev
    );
  }, [data.length]);

  const maxVal = React.useMemo(() => {
    let max = 0;
    for (const pt of data) {
      if (pt.income > max) max = pt.income;
      if (pt.expense > max) max = pt.expense;
    }
    return max;
  }, [data]);

  const activePoint = data[selectedIndex] ?? data[data.length - 1] ?? null;

  if (!data || data.length === 0) return null;

  const chartHeight = 148;
  const topPad = 14;
  const barAreaHeight = chartHeight - topPad;

  return (
    <Card>
      <CardContent className="space-y-3.5 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <BarChart3 className="size-4.5" strokeWidth={1.9} />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-foreground">
                Xu hướng 6 tháng
              </h3>
              <p className="text-[11px] font-medium text-muted-foreground">
                Chạm vào từng tháng để xem chi tiết
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <span className="size-2.5 rounded-full bg-emerald-500" />
              Thu
            </span>
            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <span className="size-2.5 rounded-full bg-rose-500" />
              Chi
            </span>
          </div>
        </div>

        {/* Hộp chi tiết tháng đang chạm */}
        {activePoint && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60">
            <span className="font-semibold text-foreground">
              Tháng {Number(activePoint.month.split("-")[1])}/
              {activePoint.month.split("-")[0]}
            </span>
            <div className="flex flex-wrap items-center gap-3 font-semibold tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                Thu:{" "}
                {hideNumbers ? "••••" : `+${formatVND(activePoint.income)}`}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                Chi:{" "}
                {hideNumbers ? "••••" : `-${formatVND(activePoint.expense)}`}
              </span>
            </div>
          </div>
        )}

        {maxVal === 0 ? (
          <div className="rounded-2xl bg-slate-50 py-8 text-center text-xs font-medium text-muted-foreground dark:bg-slate-800/50">
            Ghi thêm giao dịch Thu/Chi để xem xu hướng 6 tháng tại đây.
          </div>
        ) : (
          <div className="space-y-1">
            <div className="relative">
              <svg
                viewBox={`0 0 ${data.length * 60} ${chartHeight + 28}`}
                className="h-44 w-full overflow-visible select-none"
                role="img"
                aria-label="Biểu đồ xu hướng Thu và Chi 6 tháng"
              >
                {/* 3 đường kẻ ngang mờ */}
                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = topPad + barAreaHeight * (1 - ratio);
                  return (
                    <line
                      key={ratio}
                      x1={4}
                      x2={data.length * 60 - 4}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.1}
                      strokeDasharray="3 4"
                    />
                  );
                })}

                {data.map((pt, idx) => {
                  const groupX = idx * 60;
                  const isSelected = idx === selectedIndex;
                  const incHeight =
                    maxVal > 0
                      ? Math.max(pt.income > 0 ? 6 : 0, (pt.income / maxVal) * barAreaHeight)
                      : 0;
                  const expHeight =
                    maxVal > 0
                      ? Math.max(pt.expense > 0 ? 6 : 0, (pt.expense / maxVal) * barAreaHeight)
                      : 0;

                  const incY = topPad + (barAreaHeight - incHeight);
                  const expY = topPad + (barAreaHeight - expHeight);

                  return (
                    <g
                      key={pt.month}
                      onClick={() => setSelectedIndex(idx)}
                      className="cursor-pointer"
                    >
                      {/* Vùng chạm rộng rãi */}
                      <rect
                        x={groupX + 4}
                        y={2}
                        width={52}
                        height={chartHeight + 24}
                        rx={12}
                        fill="currentColor"
                        fillOpacity={isSelected ? 0.08 : 0}
                      />

                      {/* Cột Thu (xanh ngọc) */}
                      <rect
                        x={groupX + 12}
                        y={incY}
                        width={15}
                        height={incHeight}
                        rx={6}
                        className={cn(
                          "transition-all duration-300",
                          isSelected
                            ? "fill-emerald-500 dark:fill-emerald-400"
                            : "fill-emerald-400/75 dark:fill-emerald-500/65"
                        )}
                      />

                      {/* Cột Chi (hồng san hô) */}
                      <rect
                        x={groupX + 31}
                        y={expY}
                        width={15}
                        height={expHeight}
                        rx={6}
                        className={cn(
                          "transition-all duration-300",
                          isSelected
                            ? "fill-rose-500 dark:fill-rose-400"
                            : "fill-rose-400/75 dark:fill-rose-500/65"
                        )}
                      />

                      {/* Giá trị rút gọn phía trên cột đang chọn */}
                      {isSelected && !hideNumbers && (
                        <text
                          x={groupX + 30}
                          y={Math.min(incY, expY) - 4}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="800"
                          className="fill-foreground"
                        >
                          {formatShortCompactVnd(Math.max(pt.income, pt.expense))}
                        </text>
                      )}

                      {/* Nhãn tháng */}
                      <text
                        x={groupX + 30}
                        y={chartHeight + 18}
                        textAnchor="middle"
                        fontSize="11"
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
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
