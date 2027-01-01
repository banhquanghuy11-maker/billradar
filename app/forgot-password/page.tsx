"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setErrorMessage("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo,
      });

      if (error) {
        setErrorMessage(
          error.message.toLowerCase().includes("rate")
            ? "Bạn thao tác hơi nhanh, vui lòng đợi 1 phút rồi thử lại nhé."
            : "Chưa gửi được thư đặt lại mật khẩu. Vui lòng thử lại sau."
        );
        return;
      }

      setSent(true);
    } catch {
      setErrorMessage("Không thể kết nối máy chủ. Vui lòng thử lại.");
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
        className="pointer-events-none absolute -right-20 bottom-10 size-64 rounded-full bg-amber-200/45 blur-3xl dark:bg-amber-900/15"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex size-20 items-center justify-center rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-2 shadow-[0_5px_0_0_rgba(16,185,129,0.16)] dark:border-emerald-800 dark:from-emerald-950/60 dark:to-amber-950/40">
            <TingViMascot className="size-16" animated />
          </div>
          <h1 className="text-2xl font-black text-foreground">
            Quên mật khẩu?
          </h1>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Bé Ví sẽ gửi thư kèm nút tạo mật khẩu mới cho bạn ngay!
          </p>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-black">
              Nhận liên kết khôi phục
            </CardTitle>
            <CardDescription>
              Nhập email bạn đã dùng để đăng ký TingVí.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertTitle>Chưa gửi được</AlertTitle>
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            {sent ? (
              <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100">
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                <AlertTitle className="font-black">Đã gửi thư rồi!</AlertTitle>
                <AlertDescription className="text-xs font-semibold leading-relaxed">
                  Hãy kiểm tra hộp thư đến (hoặc mục Thư rác) của{" "}
                  <strong>{email.trim()}</strong> và bấm vào liên kết để đặt mật
                  khẩu mới nhé.
                </AlertDescription>
              </Alert>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="forgot-email" className="font-bold">
                    Email tài khoản
                  </Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    placeholder="ban@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                    <Mail className="size-4" />
                  )}
                  Gửi thư đặt lại mật khẩu
                </Button>
              </form>
            )}

            <div className="pt-1 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-sm font-extrabold text-muted-foreground hover:text-primary"
              >
                <ArrowLeft className="size-4" />
                Quay lại đăng nhập
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
