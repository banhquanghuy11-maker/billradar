import { Skeleton } from "@/components/ui/skeleton";

export default function CalendarLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-7 w-36 rounded-xl" />
        <Skeleton className="h-9 w-28 rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-3xl" />
      <Skeleton className="h-44 w-full rounded-3xl" />
    </div>
  );
}
