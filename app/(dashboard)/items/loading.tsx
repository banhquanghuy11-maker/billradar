import { BillCardListSkeleton } from "@/components/shared/tingvi-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function ItemsLoadingPage() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Đang tải hóa đơn">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-40 rounded-xl" />
          <Skeleton className="h-4 w-52 rounded-lg" />
        </div>
        <Skeleton className="h-10 w-28 rounded-2xl" />
      </div>
      <BillCardListSkeleton count={4} />
    </div>
  );
}
