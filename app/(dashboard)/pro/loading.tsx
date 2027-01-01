import { Skeleton } from "@/components/ui/skeleton";

export default function ProLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Skeleton className="h-56 w-full rounded-3xl" />
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Skeleton className="h-32 rounded-3xl" />
        <Skeleton className="h-32 rounded-3xl" />
        <Skeleton className="h-32 rounded-3xl" />
      </div>
      <Skeleton className="h-60 w-full rounded-3xl" />
    </div>
  );
}
