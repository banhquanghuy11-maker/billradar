import * as React from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description: "Đăng nhập hoặc tạo tài khoản BillRadar.",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-emerald-50/60 via-background to-background px-4 py-10 dark:from-emerald-950/20">
      <React.Suspense
        fallback={
          <div className="h-[460px] w-full max-w-md animate-pulse rounded-2xl border bg-card" />
        }
      >
        <LoginForm />
      </React.Suspense>
    </main>
  );
}
