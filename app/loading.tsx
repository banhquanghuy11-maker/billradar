import { DashboardPageSkeleton } from "@/components/shared/tingvi-skeletons";

export default function RootLoading() {
  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-5xl px-3.5 py-6 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] sm:px-6 md:py-8">
      <DashboardPageSkeleton />
    </div>
  );
}
