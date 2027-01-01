import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoadingPage() {
  return (
    <div
      className="min-h-[100dvh] bg-background px-3.5 py-5 sm:px-6"
      aria-busy="true"
      aria-label="Đang tải Trung tâm Quản trị"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-52 rounded-xl" />
            <Skeleton className="h-4 w-40 rounded-lg" />
          </div>
          <Skeleton className="h-10 w-28 rounded-2xl" />
        </div>

        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-28 shrink-0 rounded-2xl" />
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-2.5 p-4">
                <Skeleton className="h-4 w-28 rounded-lg" />
                <Skeleton className="h-8 w-24 rounded-xl" />
                <Skeleton className="h-3.5 w-32 rounded-lg" />
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="space-y-3 p-4">
            <Skeleton className="h-5 w-44 rounded-lg" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
