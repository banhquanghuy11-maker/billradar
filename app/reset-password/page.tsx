"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (password.length < 6) {
      setErrorMessage("Mật khẩu mới cần có tối thiểu 6 ký tự.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Mật khẩu xác nhận chưa trùng khớp.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setErrorMessage(
          "Liên kết đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu gửi lại thư mới."
        );
        return;
      }

      setDone(true);
      window.setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1500);
    } catch {
      setErrorMessage("Không thể cập nhật mật khẩu lúc này. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-[100dvh] w-full max-w-full flex-col items-center justify-center overflow-x-hidden bg-[#FFFBF5] px-4 pt-[calc(1.75rem+env(safe-area-inset-top,0px))] pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] dark:bg-[#12161C]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -left-20 size-64 rounded-full bg-emerald-200/45 blur-3xl dark:bg-emerald-900/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 bottom-10 size-64 rounded-full bg-rose-200/45 blur-3xl dark:bg-rose-900/15"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex size-20 items-center justify-center rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-pink-50 p-2 shadow-[0_5px_0_0_rgba(16,185,129,0.16)] dark:border-emerald-800 dark:from-emerald-950/60 dark:to-pink-950/40">
            <TingViMascot className="size-16" animated />
          </div>
          <h1 className="text-2xl font-black text-foreground">
            Tạo mật khẩu mới
          </h1>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Chọn mật khẩu mới thật dễ nhớ với bạn nhé!
          </p>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-black">
              Cập nhật mật khẩu TingVí
            </CardTitle>
            <CardDescription>Tối thiểu 6 ký tự.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertTitle>Chưa cập nhật được</AlertTitle>
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            {done ? (
              <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100">
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                <AlertTitle className="font-black">
                  Đổi mật khẩu thành công!
                </AlertTitle>
                <AlertDescription className="text-xs font-semibold">
                  Đang đưa bạn vào Trang chủ TingVí...
                </AlertDescription>
              </Alert>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="new-password" className="font-bold">
                    Mật khẩu mới
                  </Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Tối thiểu 6 ký tự"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loading}
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirm-new-password" className="font-bold">
                    Nhập lại mật khẩu mới
                  </Label>
                  <Input
                    id="confirm-new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Nhập lại giống ô trên"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <KeyRound className="size-4" />
                  )}
                  Lưu mật khẩu mới
                </Button>
              </form>
            )}

            <div className="pt-1 text-center">
              <Link
                href="/login"
                className="text-xs font-extrabold text-muted-foreground hover:text-primary"
              >
                Về trang Đăng nhập
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
