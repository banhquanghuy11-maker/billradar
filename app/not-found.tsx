import Link from "next/link";
import { Home, ReceiptText } from "lucide-react";
import { TingViNotFoundMascot } from "@/components/brand/tingvi-illustrations";
import { TingViLogo } from "@/components/brand/tingvi-mascot";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-[100dvh] w-full max-w-full flex-col items-center justify-center overflow-x-hidden bg-background px-4 py-10 pt-[calc(2.5rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="flex justify-center">
          <Link href="/">
            <TingViLogo size="md" />
          </Link>
        </div>

        <Card className="border-2 border-emerald-200/80 bg-gradient-to-b from-emerald-50/50 via-card to-card dark:border-emerald-900/60 dark:from-emerald-950/20">
          <CardContent className="flex flex-col items-center gap-4 px-5 py-8">
            <TingViNotFoundMascot className="h-36 w-40" />

            <span className="inline-flex items-center rounded-full border-2 border-amber-300 bg-amber-100 px-3.5 py-0.5 text-xs font-black tracking-wider text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              LỖI 404
            </span>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-black tracking-tight text-foreground">
                Trang bạn tìm không tồn tại
              </h1>
              <p className="text-sm font-semibold leading-relaxed text-muted-foreground">
                Đường dẫn này có thể đã bị đổi chỗ hoặc không còn hoạt động nữa. Quay về màn hình chính để kiểm tra ví nhé!
              </p>
            </div>

            <div className="flex w-full flex-col gap-2.5 pt-2 sm:flex-row">
              <Link
                href="/"
                className={buttonVariants({
                  size: "lg",
                  className: "flex-1",
                })}
              >
                <Home className="size-4" />
                Về màn hình chính
              </Link>
              <Link
                href="/items"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "flex-1",
                })}
              >
                <ReceiptText className="size-4" />
                Xem khoản chi
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
