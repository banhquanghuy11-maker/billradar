"use client";

import * as React from "react";
import Link from "next/link";
import { Home, RotateCcw } from "lucide-react";
import { TingViErrorMascot } from "@/components/brand/tingvi-illustrations";
import { TingViLogo } from "@/components/brand/tingvi-mascot";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[TingVí ErrorBoundary]", error);
  }, [error]);

  return (
    <main className="flex min-h-[100dvh] w-full max-w-full flex-col items-center justify-center overflow-x-hidden bg-background px-4 py-10 pt-[calc(2.5rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="flex justify-center">
          <Link href="/">
            <TingViLogo size="md" />
          </Link>
        </div>

        <Card className="border-2 border-orange-200/90 bg-gradient-to-b from-orange-50/60 via-card to-card dark:border-orange-900/60 dark:from-orange-950/25">
          <CardContent className="flex flex-col items-center gap-4 px-5 py-8">
            <TingViErrorMascot className="h-36 w-40" />

            <div className="space-y-1.5">
              <h1 className="text-2xl font-black tracking-tight text-foreground">
                Ối! Có chút sự cố ngoài ý muốn
              </h1>
              <p className="text-sm font-semibold leading-relaxed text-muted-foreground">
                Đừng lo lắng, toàn bộ hóa đơn và dữ liệu của bạn vẫn an toàn. Hãy bấm thử lại hoặc quay về trang chủ nhé!
              </p>
            </div>

            <div className="flex w-full flex-col gap-2.5 pt-2 sm:flex-row">
              <Button
                type="button"
                size="lg"
                onClick={() => reset()}
                className="flex-1"
              >
                <RotateCcw className="size-4" />
                Thử lại
              </Button>
              <Link
                href="/"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "flex-1",
                })}
              >
                <Home className="size-4" />
                Về trang chủ
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
