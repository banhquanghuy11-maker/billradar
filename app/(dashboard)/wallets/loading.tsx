import { Skeleton } from "@/components/ui/skeleton";

export default function WalletsLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-11 rounded-2xl" />
        <Skeleton className="h-7 w-40 rounded-xl" />
      </div>

      {/* Thẻ tổng tài sản */}
      <Skeleton className="h-36 w-full rounded-3xl" />

      {/* Dải ví cuộn ngang */}
      <div className="flex gap-2.5 overflow-hidden">
        <Skeleton className="h-28 w-44 shrink-0 rounded-3xl" />
        <Skeleton className="h-28 w-44 shrink-0 rounded-3xl" />
        <Skeleton className="h-28 w-44 shrink-0 rounded-3xl" />
      </div>

      {/* Biểu đồ tháng */}
      <Skeleton className="h-80 w-full rounded-3xl" />
    </div>
  );
}
