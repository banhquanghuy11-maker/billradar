import * as React from "react";
import type { Metadata } from "next";
import { AuthLandingView } from "@/components/auth/auth-landing-view";

export const metadata: Metadata = {
  title: { absolute: "TingVí — Biết hôm nay được tiêu bao nhiêu" },
  description: "Đăng nhập hoặc tạo tài khoản TingVí — Biết hôm nay được tiêu bao nhiêu.",
};

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[100dvh] animate-pulse bg-[#fbfaf7] dark:bg-[#111713]" />
      }
    >
      <AuthLandingView />
    </React.Suspense>
  );
}
