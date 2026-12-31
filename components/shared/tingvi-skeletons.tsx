import * as React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Khung xương mô phỏng chính xác Thẻ "Sức khỏe ví tháng này".
 */
export function WalletHealthSkeleton() {
  return (
    <Card className="overflow-hidden border-2">
      <CardContent className="p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <div className="flex items-baseline gap-2">
              <Skeleton className="h-9 w-40 rounded-xl" />
              <Skeleton className="h-5 w-24 rounded-lg" />
            </div>
          </div>
          <Skeleton className="size-20 sm:size-24 shrink-0 rounded-3xl" />
        </div>

        <div className="space-y-2">
          <Skeleton className="h-4 w-full rounded-full" />
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-52 rounded-lg" />
            <Skeleton className="h-4 w-20 rounded-lg" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Khung xương mô phỏng danh sách Thẻ khoản chi 3 lớp (Icon | Nội dung | Số tiền & Nút).
 */
export function BillCardListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-3 rounded-2xl border-2 bg-card p-3 sm:p-3.5"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton className="size-11 sm:size-12 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-36 sm:w-48 rounded-lg" />
              <div className="flex items-center gap-1.5">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-4 w-16 rounded-full" />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <Skeleton className="h-5 w-20 rounded-lg" />
            <Skeleton className="h-8 w-20 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Khung xương mô phỏng Biểu đồ cột thống kê 6 tháng.
 */
export function ChartCardSkeleton() {
  const barHeights = ["h-24", "h-36", "h-28", "h-44", "h-32", "h-40"];
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="col-span-2 sm:col-span-1 h-16 rounded-2xl" />
      </div>
      <div className="flex h-56 items-end justify-around gap-3 rounded-2xl border-2 bg-muted/20 px-4 pt-6 pb-4">
        {barHeights.map((hClass, idx) => (
          <div key={idx} className="flex flex-1 flex-col items-center gap-2">
            <Skeleton className={`w-full max-w-[44px] rounded-t-xl ${hClass}`} />
            <Skeleton className="h-3 w-7 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Khung xương tổng thể cho màn hình Dashboard (Header + SpaceTabs + Sức khỏe ví + Danh sách).
 */
export function DashboardPageSkeleton() {
  return (
    <div
      className="space-y-5"
      aria-busy="true"
      aria-label="Đang tải dữ liệu TingVí"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-36 rounded-xl" />
          <Skeleton className="h-4 w-56 rounded-lg" />
        </div>
        <Skeleton className="h-11 w-24 sm:w-32 rounded-2xl" />
      </div>

      {/* Space Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 bg-card p-1.5">
        <Skeleton className="h-11 rounded-xl" />
        <Skeleton className="h-11 rounded-xl" />
        <Skeleton className="h-11 rounded-xl" />
      </div>

      {/* Thẻ Sức khỏe ví */}
      <WalletHealthSkeleton />

      {/* Nhóm Cần xử lý ngay */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40 rounded-lg" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <BillCardListSkeleton count={3} />
      </div>

      {/* Khối biểu đồ nhỏ */}
      <Card className="hidden sm:block">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48 rounded-lg" />
        </CardHeader>
        <CardContent>
          <ChartCardSkeleton />
        </CardContent>
      </Card>
    </div>
  );
}
