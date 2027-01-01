"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  QrCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { InAppBrowserBanner } from "@/components/pwa/in-app-browser-banner";
import { loginSchema, registerSchema } from "@/lib/validations/auth";
import {
  normalizeReferralCode,
  readPendingReferralCode,
  savePendingReferralCode,
} from "@/src/lib/referral";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function mapAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "Email hoặc mật khẩu chưa đúng.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Tài khoản chưa xác nhận email. Vui lòng kiểm tra hộp thư đến.";
  }
  if (normalized.includes("user already registered")) {
    return "Email này đã có tài khoản, bạn chuyển sang Đăng nhập nhé.";
  }
  if (normalized.includes("password should be at least")) {
    return "Mật khẩu cần có tối thiểu 6 ký tự.";
  }
  if (normalized.includes("rate limit")) {
    return "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.";
  }
  if (normalized.includes("user not found")) {
    return "Không tìm thấy tài khoản với email này.";
  }
  if (normalized.includes("signup is disabled")) {
    return "Hiện chưa thể tạo tài khoản mới. Vui lòng thử lại sau.";
  }
  if (normalized.includes("weak password")) {
    return "Mật khẩu chưa đủ an toàn. Vui lòng chọn mật khẩu khác.";
  }
  return "Không thể hoàn tất yêu cầu. Vui lòng kiểm tra thông tin và thử lại.";
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

const VALUE_POINTS = [
  { label: "Ghi chi tiêu trong 3 giây", icon: Sparkles },
  { label: "Nhắc hóa đơn, không quên hạn", icon: BellRing },
  { label: "Chia bill nhóm thật rõ ràng", icon: QrCode },
];

export function AuthLandingView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const safeNextPath =
    nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
  const isJoinInviteRedirect = safeNextPath.startsWith("/join/");
  const callbackError = searchParams.get("error");
  const accountDeleted = searchParams.get("account_deleted") === "1";
  const urlRefCode = normalizeReferralCode(searchParams.get("ref"));
  const [activeRefCode, setActiveRefCode] = React.useState<string | null>(
    urlRefCode
  );

  React.useEffect(() => {
    if (urlRefCode) {
      savePendingReferralCode(urlRefCode);
      setActiveRefCode(urlRefCode);
    } else {
      const saved = readPendingReferralCode();
      if (saved) setActiveRefCode(saved);
    }
  }, [urlRefCode]);

  const [activeTab, setActiveTab] = React.useState<"login" | "register">("login");
  const [emailOpen, setEmailOpen] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(
    callbackError === "auth_callback_failed"
      ? "Đăng nhập Google không thành công hoặc phiên đã hết hạn. Vui lòng thử lại."
      : null
  );
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    accountDeleted
      ? "Tài khoản và toàn bộ dữ liệu TingVí của bạn đã được xóa vĩnh viễn."
      : null
  );
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [registerEmail, setRegisterEmail] = React.useState("");
  const [registerPassword, setRegisterPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  async function handleLoginSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const parsed = loginSchema.safeParse({
      email: loginEmail,
      password: loginPassword,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setErrorMessage(mapAuthError(error.message));
        return;
      }

      router.push(safeNextPath);
      router.refresh();
    } catch {
      setErrorMessage("Không thể kết nối máy chủ. Vui lòng thử lại sau.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const parsed = registerSchema.safeParse({
      fullName,
      email: registerEmail,
      password: registerPassword,
      confirmPassword,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNextPath)}`;
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            full_name: parsed.data.fullName,
          },
        },
      });

      if (error) {
        setErrorMessage(mapAuthError(error.message));
        return;
      }

      if (data.session) {
        router.push(safeNextPath);
        router.refresh();
        return;
      }

      setSuccessMessage(
        "Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản trước khi đăng nhập."
      );
      setActiveTab("login");
      setLoginEmail(parsed.data.email);
      setLoginPassword("");
    } catch {
      setErrorMessage("Không thể tạo tài khoản lúc này. Vui lòng thử lại sau.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsGoogleLoading(true);

    const referralCode = urlRefCode || activeRefCode;
    if (referralCode) {
      savePendingReferralCode(referralCode);
    }

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNextPath)}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });

      if (error) {
        setErrorMessage(mapAuthError(error.message));
        setIsGoogleLoading(false);
      }
    } catch {
      setErrorMessage("Không thể mở đăng nhập Google. Vui lòng thử lại.");
      setIsGoogleLoading(false);
    }
  }

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-[#fbfaf7] px-4 pb-[env(safe-area-inset-bottom,0px)] pt-[calc(0.75rem+env(safe-area-inset-top,0px))] text-slate-900 dark:bg-[#111713] dark:text-slate-100 sm:px-6 sm:py-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 -right-24 size-80 rounded-full bg-emerald-100/45 blur-3xl dark:bg-emerald-950/35"
      />
      <div className="relative mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-6xl flex-col">
        <InAppBrowserBanner className="mt-4 mb-0" />
        <header className="flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-slate-800 dark:ring-white/10">
              <TingViMascot className="size-9" />
            </span>
            <span className="text-xl font-black tracking-tight">
              Ting<span className="text-emerald-600 dark:text-emerald-400">Ví</span>
            </span>
          </Link>
          <ThemeQuickToggle className="size-9 rounded-full border border-slate-200 bg-white shadow-none dark:border-slate-700 dark:bg-slate-800" />
        </header>

        <div className="my-auto grid gap-4 py-1 sm:gap-6 sm:py-5 lg:grid-cols-2 lg:items-center lg:gap-16 lg:py-12">
          <section className="mx-auto w-full max-w-xl lg:mx-0">
            <h1 className="max-w-lg text-[2rem] font-black leading-[1.12] tracking-tight sm:text-5xl">
              Biết hôm nay được tiêu bao nhiêu.
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">
              Ghi chi 3 giây · Hóa đơn tạm tính · Chia tiền nhóm không lệch một đồng.
            </p>

            <div className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_14px_40px_-28px_rgba(15,23,42,0.28)] dark:border-slate-700/80 dark:bg-slate-900 sm:p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Hôm nay được tiêu
                  </p>
                  <p className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
                    145.000<span className="ml-1 text-base">đ</span>
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  Còn trong kế hoạch
                </span>
              </div>
              <div
                className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                role="progressbar"
                aria-label="Ngân sách đã sử dụng"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={62}
              >
                <div className="h-full w-[62%] rounded-full bg-emerald-500" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Cơm 35k
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Điện nước ~500k
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Chia bill Zalo
                </span>
              </div>
            </div>

            <ul className="mt-5 hidden gap-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 lg:grid">
              {VALUE_POINTS.map(({ label, icon: Icon }) => (
                <li key={label} className="flex items-center gap-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <Icon className="size-3.5" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </section>

          <section className="mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_20px_60px_-34px_rgba(15,23,42,0.32)] dark:border-slate-700/80 dark:bg-slate-900 sm:p-7">
              <div className="mb-5 text-center">
                <h2 className="text-xl font-extrabold tracking-tight">
                  Bắt đầu với TingVí
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Chi tiêu rõ ràng, nhẹ đầu mỗi ngày.
                </p>
              </div>

              {isJoinInviteRedirect && !activeRefCode && (
                <div className="mb-3 rounded-xl bg-violet-50 px-3 py-2 text-xs font-semibold leading-5 text-violet-800 dark:bg-violet-950/50 dark:text-violet-200">
                  Đăng nhập để tiếp tục tham gia nhóm chung.
                </div>
              )}
              {activeRefCode && (
                <div className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold leading-5 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                  <Sparkles className="size-4 shrink-0" />
                  <span>
                    Đã áp dụng mã mời <strong>{activeRefCode}</strong> — nhận ngay Điểm Ting khi hoàn tất
                  </span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="mb-3 flex gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
              {successMessage && (
                <div
                  role="status"
                  className="mb-3 flex gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <Button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading || isGoogleLoading}
                className="h-12 w-full rounded-xl bg-slate-900 text-sm font-bold text-white shadow-sm hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
              >
                {isGoogleLoading ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <GoogleIcon />
                )}
                Tiếp tục với Google
              </Button>
              <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                Tự động đăng nhập hoặc tạo tài khoản mới
              </p>

              <div className="my-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                <button
                  type="button"
                  aria-expanded={emailOpen}
                  onClick={() => setEmailOpen((open) => !open)}
                  className="text-xs font-semibold text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  {emailOpen ? "Ẩn đăng nhập Email" : "Hoặc dùng Email"}
                </button>
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              </div>

              {emailOpen && (
                <Tabs
                  value={activeTab}
                  onValueChange={(value) => {
                    setActiveTab(value === "register" ? "register" : "login");
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                >
                  <TabsList className="grid h-10 w-full grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                    <TabsTrigger value="login" className="rounded-lg text-sm">
                      Đăng nhập
                    </TabsTrigger>
                    <TabsTrigger value="register" className="rounded-lg text-sm">
                      Đăng ký
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="login" className="pt-4">
                    <form onSubmit={handleLoginSubmit} className="space-y-3" noValidate>
                      <div className="space-y-1.5">
                        <Label htmlFor="login-email">Email</Label>
                        <Input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          placeholder="ban@example.com"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          disabled={isLoading || isGoogleLoading}
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="login-password">Mật khẩu</Label>
                          <Link
                            href="/forgot-password"
                            className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            Quên mật khẩu?
                          </Link>
                        </div>
                        <div className="relative">
                          <Input
                            id="login-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="Nhập mật khẩu"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            disabled={isLoading || isGoogleLoading}
                            className="pr-10"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((show) => !show)}
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-900 dark:hover:text-white"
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
                      <Button
                        type="submit"
                        className="w-full rounded-xl"
                        disabled={isLoading || isGoogleLoading}
                      >
                        {isLoading && <Loader2 className="size-4 animate-spin" />}
                        Đăng nhập
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="register" className="pt-4">
                    <form onSubmit={handleRegisterSubmit} className="space-y-3" noValidate>
                      <div className="space-y-1.5">
                        <Label htmlFor="register-fullname">Họ và tên</Label>
                        <Input
                          id="register-fullname"
                          type="text"
                          autoComplete="name"
                          placeholder="Nguyễn Minh Anh"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          disabled={isLoading || isGoogleLoading}
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="register-email">Email</Label>
                        <Input
                          id="register-email"
                          type="email"
                          autoComplete="email"
                          placeholder="ban@example.com"
                          value={registerEmail}
                          onChange={(e) => setRegisterEmail(e.target.value)}
                          disabled={isLoading || isGoogleLoading}
                          required
                        />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="register-password">Mật khẩu</Label>
                          <Input
                            id="register-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            placeholder="Tối thiểu 6 ký tự"
                            value={registerPassword}
                            onChange={(e) => setRegisterPassword(e.target.value)}
                            disabled={isLoading || isGoogleLoading}
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="register-confirm-password">
                            Xác nhận mật khẩu
                          </Label>
                          <Input
                            id="register-confirm-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            placeholder="Nhập lại mật khẩu"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            disabled={isLoading || isGoogleLoading}
                            required
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setShowPassword((show) => !show)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                          {showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        </button>
                      </div>
                      <Button
                        type="submit"
                        className="w-full rounded-xl"
                        disabled={isLoading || isGoogleLoading}
                      >
                        {isLoading && <Loader2 className="size-4 animate-spin" />}
                        Tạo tài khoản TingVí
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              )}
            </div>
          </section>
        </div>

        <footer className="mt-auto flex items-center justify-center gap-1 whitespace-nowrap pb-1 text-center text-[10px] tracking-tight text-slate-500 dark:text-slate-400 sm:gap-2 sm:text-xs">
          <LockKeyhole className="size-3.5 shrink-0" />
          <span>Miễn phí sử dụng · Không yêu cầu liên kết tài khoản ngân hàng.</span>
          <ShieldCheck className="hidden size-3.5 shrink-0 sm:block" />
        </footer>
      </div>
    </main>
  );
}
