import * as React from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { InAppBrowserBanner } from "@/components/pwa/in-app-browser-banner";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description:
    "Đăng nhập hoặc tạo tài khoản TingVí — Nhắc kịp hạn, ví luôn an toàn.",
};

export default function LoginPage() {
  return (
    <main className="relative flex min-h-[100dvh] w-full max-w-full flex-col items-center justify-center overflow-x-hidden bg-[#FFFDF9] px-4 pt-[calc(1.75rem+env(safe-area-inset-top,0px))] pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] dark:bg-background">
      {/* Vòng sáng pastel sinh động */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-emerald-200/45 blur-3xl dark:bg-emerald-900/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-10 size-72 rounded-full bg-pink-200/45 blur-3xl dark:bg-pink-900/20"
      />

      <div className="relative z-10 w-full max-w-4xl">
        <InAppBrowserBanner />
      </div>

      <React.Suspense
        fallback={
          <div className="h-[520px] w-full max-w-4xl animate-pulse rounded-3xl border-2 bg-card" />
        }
      >
        <LoginForm />
      </React.Suspense>
    </main>
  );
}
