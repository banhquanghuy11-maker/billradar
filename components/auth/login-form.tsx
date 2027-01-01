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
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { loginSchema, registerSchema } from "@/lib/validations/auth";
import {
  normalizeReferralCode,
  readPendingReferralCode,
  savePendingReferralCode,
} from "@/src/lib/referral";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { HelpCenterDialog } from "@/components/help/help-center-dialog";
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
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function mapAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Tài khoản chưa xác nhận email. Vui lòng kiểm tra hộp thư đến của bạn.";
  }
  if (normalized.includes("user already registered")) {
    return "Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập.";
  }
  if (normalized.includes("password should be at least")) {
    return "Mật khẩu cần có tối thiểu 6 ký tự.";
  }
  if (normalized.includes("rate limit")) {
    return "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.";
  }
  return message;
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

const FEATURE_HIGHLIGHTS = [
  {
    title: "Báo trước ngày trừ tiền",
    description: "Nhắc tiền trọ, điện nước, 4G đúng lịch để ví luôn chủ động.",
    icon: BellRing,
    cardBg:
      "border-emerald-200 bg-emerald-50/80 dark:border-emerald-900 dark:bg-emerald-950/30",
    iconBg: "bg-emerald-500 text-white shadow-xs",
  },
  {
    title: "Chia bill VietQR 1 chạm",
    description: "Tự tính phần mỗi bạn, tạo mã QR miễn phí & copy dán Zalo.",
    icon: QrCode,
    cardBg:
      "border-pink-200 bg-pink-50/80 dark:border-pink-900 dark:bg-pink-950/30",
    iconBg: "bg-pink-500 text-white shadow-xs",
  },
  {
    title: "Chặn gói dùng thử quên hủy",
    description: "Đếm ngược gói dùng thử, mở ngay link hủy trước giờ bị trừ oan.",
    icon: ShieldAlert,
    cardBg:
      "border-amber-200 bg-amber-50/80 dark:border-amber-900 dark:bg-amber-950/30",
    iconBg: "bg-amber-500 text-white shadow-xs",
  },
];

export function LoginForm() {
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
  const [installGuideOpen, setInstallGuideOpen] = React.useState(false);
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

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
      router.push(safeNext);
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
        "Đăng ký thành công! Vui lòng kiểm tra hộp thư email để xác nhận tài khoản trước khi đăng nhập."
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

    try {
      const supabase = createClient();
      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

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
    <div className="relative z-10 w-full max-w-4xl space-y-6">
      <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Cột giới thiệu: Linh vật TingVí + Slogan + 3 thẻ minh họa */}
        <div className="space-y-5 lg:col-span-6">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              <Sparkles className="size-3.5 text-amber-500" />
              <span>Trợ lý tiền định kỳ siêu gọn</span>
            </div>

            <div className="flex flex-col items-center gap-3 sm:flex-row lg:items-center">
              <div className="flex size-24 items-center justify-center rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-pink-50 p-2 shadow-[0_6px_0_0_rgba(16,185,129,0.16)] dark:border-emerald-800 dark:from-emerald-950/60 dark:to-pink-950/40">
                <TingViMascot className="size-20" animated />
              </div>

              <div className="space-y-1">
                <h1 className="text-4xl font-black tracking-tight text-foreground">
                  Ting<span className="text-primary">Ví</span>
                </h1>
                <p className="text-base font-extrabold text-pink-600 dark:text-pink-400">
                  Nhắc kịp hạn, ví luôn an toàn
                </p>
              </div>
            </div>
          </div>

          {/* 3 thẻ minh họa sinh động */}
          <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
            {FEATURE_HIGHLIGHTS.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className={`flex items-start gap-3 rounded-2xl border-2 p-3 transition-transform hover:-translate-y-0.5 ${feature.cardBg}`}
                >
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${feature.iconBg}`}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-foreground">
                      {feature.title}
                    </p>
                    <p className="text-xs font-medium text-muted-foreground leading-snug">
                      {feature.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cột đăng nhập: Nút Google nổi khối ở trên, Email & Mật khẩu gọn gàng bên dưới */}
        <div className="lg:col-span-6">
          <Card className="border-2 border-border shadow-[0_8px_0_0_rgba(180,165,142,0.18)] dark:shadow-[0_8px_0_0_rgba(0,0,0,0.4)]">
            <CardHeader className="pb-2 text-center">
              <CardTitle className="text-xl font-black">
                Chào mừng đến TingVí! 👋
              </CardTitle>
              <CardDescription>
                Ghi chi tiêu 3 giây &amp; nhắc hóa đơn tự động — miễn phí.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {isJoinInviteRedirect && (
                <Alert className="rounded-2xl border-2 border-pink-200 bg-pink-50/90 text-pink-900 dark:border-pink-900 dark:bg-pink-950/40 dark:text-pink-200">
                  <Sparkles className="size-4 text-pink-600 dark:text-pink-400" />
                  <AlertTitle className="font-extrabold">
                    Lời mời tham gia Nhóm chung
                  </AlertTitle>
                  <AlertDescription className="text-xs font-semibold">
                    Đăng nhập (hoặc tạo tài khoản mới) để tự động quay lại trang gia nhập nhóm ngay nhé!
                  </AlertDescription>
                </Alert>
              )}

              {activeRefCode && !isJoinInviteRedirect && (
                <Alert className="rounded-2xl border-2 border-amber-200 bg-[#FEF3C7]/90 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                  <Sparkles className="size-4 text-amber-600 dark:text-amber-400" />
                  <AlertTitle className="font-black">
                    Quà mời bạn bè ({activeRefCode})
                  </AlertTitle>
                  <AlertDescription className="text-xs font-bold">
                    Đăng nhập để nhận +20 Điểm Ting quà chào mừng và thưởng điểm cho người mời nhé!
                  </AlertDescription>
                </Alert>
              )}

              {errorMessage && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Có lỗi xảy ra</AlertTitle>
                  <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
              )}

              {successMessage && (
                <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                  <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                  <AlertTitle>Thành công</AlertTitle>
                  <AlertDescription>{successMessage}</AlertDescription>
                </Alert>
              )}

              {/* Nút Google nổi khối lớn ưu tiên cho mobile */}
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-13 w-full rounded-2xl border-2 border-[#EAE4DA] border-b-4 border-b-[#DCD3C4] bg-white text-base font-extrabold text-foreground hover:bg-[#FFF8EE] active:border-b-0 active:translate-y-[3px] dark:border-[#2C3547] dark:border-b-[#151A24] dark:bg-[#222938] dark:text-[#F4F6FA] dark:hover:bg-[#2A3346]"
                onClick={handleGoogleLogin}
                disabled={isLoading || isGoogleLoading}
              >
                {isGoogleLoading ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <GoogleIcon />
                )}
                <span>Đăng nhập nhanh với Google</span>
              </Button>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <Separator />
                </div>
                <div className="relative flex justify-center text-xs font-bold uppercase">
                  <span className="bg-card px-2.5 text-muted-foreground">
                    Hoặc dùng Email
                  </span>
                </div>
              </div>

              <Tabs
                value={activeTab}
                onValueChange={(value) => {
                  setActiveTab(value === "register" ? "register" : "login");
                  setErrorMessage(null);
                }}
              >
                <TabsList className="grid h-10 w-full grid-cols-2 rounded-xl p-1">
                  <TabsTrigger value="login" className="rounded-lg font-bold">
                    Đăng nhập
                  </TabsTrigger>
                  <TabsTrigger value="register" className="rounded-lg font-bold">
                    Đăng ký
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="login" className="pt-3">
                  <form
                    onSubmit={handleLoginSubmit}
                    className="space-y-3"
                    noValidate
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="login-email" className="font-bold">
                        Email
                      </Label>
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
                        <Label htmlFor="login-password" className="font-bold">
                          Mật khẩu
                        </Label>
                        <Link
                          href="/forgot-password"
                          className="text-xs font-extrabold text-primary hover:underline"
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
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                          aria-label={
                            showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                          }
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
                      size="lg"
                      className="w-full"
                      disabled={isLoading || isGoogleLoading}
                    >
                      {isLoading && <Loader2 className="size-4 animate-spin" />}
                      Đăng nhập
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="register" className="pt-3">
                  <form
                    onSubmit={handleRegisterSubmit}
                    className="space-y-3"
                    noValidate
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="register-fullname" className="font-bold">
                        Họ và tên
                      </Label>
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
                      <Label htmlFor="register-email" className="font-bold">
                        Email
                      </Label>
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
                        <Label htmlFor="register-password" className="font-bold">
                          Mật khẩu
                        </Label>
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
                        <Label
                          htmlFor="register-confirm-password"
                          className="font-bold"
                        >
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

                    <Button
                      type="submit"
                      variant="accent"
                      size="lg"
                      className="w-full"
                      disabled={isLoading || isGoogleLoading}
                    >
                      {isLoading && <Loader2 className="size-4 animate-spin" />}
                      Tạo tài khoản TingVí
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Chân trang gọn với biểu tượng TingVí + liên kết Cách tải app */}
      <footer className="flex flex-col items-center gap-2 pt-2 text-xs font-semibold text-muted-foreground">
        <button
          type="button"
          onClick={() => setInstallGuideOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-200 bg-emerald-50/80 px-3.5 py-1.5 text-xs font-extrabold text-emerald-700 transition-colors hover:bg-emerald-100 cursor-pointer dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <Smartphone className="size-3.5" />
          Cách tải app về điện thoại
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <TingViMascot className="size-5" />
          <span>TingVí</span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3.5 text-primary" />
            Dữ liệu của bạn luôn được bảo vệ riêng tư
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold">
          <Link
            href="/privacy"
            className="text-muted-foreground hover:text-primary hover:underline"
          >
            Chính sách bảo mật
          </Link>
          <span aria-hidden="true">•</span>
          <Link
            href="/terms"
            className="text-muted-foreground hover:text-primary hover:underline"
          >
            Điều khoản sử dụng
          </Link>
        </div>
      </footer>

      <HelpCenterDialog
        open={installGuideOpen}
        onOpenChange={setInstallGuideOpen}
        initialTab="install"
      />
    </div>
  );
}
