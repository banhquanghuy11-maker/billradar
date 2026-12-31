"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Crown,
  HelpCircle,
  Loader2,
  LogOut,
  Moon,
  Radar,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCircle2,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { useThemeMode } from "@/hooks/use-theme";
import { createClient } from "@/lib/supabase/client";
import { TingViLogo, TingViMascot } from "@/components/brand/tingvi-mascot";
import { FeedbackDialog } from "@/components/feedback/feedback-dialog";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { ProProvider, usePro } from "@/components/pro/pro-context";
import { UserAvatar } from "@/components/profile/user-avatar";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { formatProExpiryDateVn } from "@/src/lib/subscription";
import {
  HelpCenterDialog,
  type HelpCenterTab,
} from "@/components/help/help-center-dialog";
import {
  getOnboardingStorageKey,
  OnboardingWizard,
} from "@/components/onboarding/onboarding-wizard";
import { InAppBrowserBanner } from "@/components/pwa/in-app-browser-banner";
import { PwaInstallBanner } from "@/components/pwa/pwa-install-banner";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Radar", icon: Radar },
  { href: "/items", label: "Khoản chi", icon: ReceiptText },
  { href: "/groups", label: "Nhóm", icon: Users },
  { href: "/calendar", label: "Lịch", icon: CalendarDays },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

function getShortGreetingName(fullName: string | null, email: string): string {
  if (fullName && fullName.trim().length > 0) {
    const parts = fullName.trim().split(/\s+/);
    return parts[parts.length - 1] || fullName.trim();
  }
  const emailPrefix = email.split("@")[0];
  return emailPrefix || "bạn";
}

interface AppShellProps {
  user: {
    id: string;
    email: string;
    fullName: string | null;
    avatarUrl: string | null;
    googleAvatarUrl?: string | null;
    streakCount?: number;
    isAdmin?: boolean;
    isPro?: boolean;
    plan?: "free" | "pro";
    proExpiresAt?: string | null;
  };
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  return (
    <ProProvider
      initialIsPro={Boolean(user.isPro)}
      initialIsAdmin={Boolean(user.isAdmin)}
      initialPlan={user.plan ?? (user.isPro ? "pro" : "free")}
      initialProExpiresAt={user.proExpiresAt ?? null}
    >
      <AppShellInner user={user}>{children}</AppShellInner>
    </ProProvider>
  );
}

function AppShellInner({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isPro, openUpgradeModal } = usePro();
  const [signingOut, setSigningOut] = React.useState(false);
  const [signOutError, setSignOutError] = React.useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = React.useState(false);
  const accountMenuRef = React.useRef<HTMLDivElement>(null);
  const accountMenuTriggerRef = React.useRef<HTMLButtonElement>(null);
  const { mounted: themeMounted, resolvedDark, toggleLightDark } =
    useThemeMode();

  const [onboardingOpen, setOnboardingOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [helpTab, setHelpTab] = React.useState<HelpCenterTab>("guide");
  const [feedbackOpen, setFeedbackOpen] = React.useState(false);

  const [liveFullName, setLiveFullName] = React.useState<string | null>(
    user.fullName
  );
  const [liveAvatarUrl, setLiveAvatarUrl] = React.useState<string | null>(
    user.avatarUrl
  );

  React.useEffect(() => {
    setLiveFullName(user.fullName);
  }, [user.fullName]);

  React.useEffect(() => {
    setLiveAvatarUrl(user.avatarUrl);
  }, [user.avatarUrl]);

  // Đồng bộ tức thì Avatar & Tên hiển thị trên Header khi người dùng đổi trên /profile
  React.useEffect(() => {
    const handleProfileUpdated = (event: Event) => {
      const custom = event as CustomEvent<{
        avatarUrl?: string | null;
        displayName?: string | null;
      }>;
      if (custom.detail && "avatarUrl" in custom.detail) {
        setLiveAvatarUrl(custom.detail.avatarUrl ?? null);
      }
      if (custom.detail && "displayName" in custom.detail) {
        setLiveFullName(custom.detail.displayName ?? null);
      }
    };
    window.addEventListener("tingvi:profile-updated", handleProfileUpdated);
    return () =>
      window.removeEventListener(
        "tingvi:profile-updated",
        handleProfileUpdated
      );
  }, []);

  const displayName =
    (typeof liveFullName === "string" ? liveFullName.trim() : "") ||
    (typeof user.email === "string" ? user.email.split("@")[0] : "") ||
    "Bạn";
  const safeEmail =
    typeof user.email === "string" && user.email.trim()
      ? user.email.trim()
      : "Tài khoản TingVí";
  const shortName = getShortGreetingName(
    typeof liveFullName === "string" ? liveFullName : null,
    safeEmail
  );
  const safeStreakCount =
    typeof user.streakCount === "number" && Number.isFinite(user.streakCount)
      ? Math.max(0, user.streakCount)
      : 0;
  const safeProExpiresAt =
    typeof user.proExpiresAt === "string" ? user.proExpiresAt : null;

  // Tự động bật Onboarding Wizard cho người mới đăng nhập lần đầu
  React.useEffect(() => {
    try {
      const done = window.localStorage.getItem(
        getOnboardingStorageKey(user.id)
      );
      if (done !== "true") {
        setOnboardingOpen(true);
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [user.id]);

  // Cho phép trang Cài đặt hoặc các thành phần con mở Trung tâm Hướng dẫn / Onboarding
  React.useEffect(() => {
    const handleOpenHelp = (event: Event) => {
      const custom = event as CustomEvent<{ tab?: HelpCenterTab }>;
      const tab = custom.detail?.tab;
      setHelpTab(tab === "install" || tab === "sync" ? tab : "guide");
      setHelpOpen(true);
    };

    const handleOpenOnboarding = () => {
      setHelpOpen(false);
      setOnboardingOpen(true);
    };

    const handleOpenFeedback = () => {
      setHelpOpen(false);
      setFeedbackOpen(true);
    };

    window.addEventListener("tingvi:open-help", handleOpenHelp);
    window.addEventListener("tingvi:open-onboarding", handleOpenOnboarding);
    window.addEventListener("tingvi:open-feedback", handleOpenFeedback);

    return () => {
      window.removeEventListener("tingvi:open-help", handleOpenHelp);
      window.removeEventListener(
        "tingvi:open-onboarding",
        handleOpenOnboarding
      );
      window.removeEventListener("tingvi:open-feedback", handleOpenFeedback);
    };
  }, []);

  React.useEffect(() => {
    if (!accountMenuOpen) return;

    function handleOutsidePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !accountMenuRef.current?.contains(event.target)
      ) {
        setAccountMenuOpen(false);
      }
    }

    function handleMenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
        accountMenuTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    document.addEventListener("keydown", handleMenuKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
      document.removeEventListener("keydown", handleMenuKeyDown);
    };
  }, [accountMenuOpen]);

  function openHelpCenter(tab: HelpCenterTab = "guide") {
    setHelpTab(tab);
    setHelpOpen(true);
  }

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("[AppShell] Sign out failed:", error);
      setSignOutError("Không thể đăng xuất lúc này. Vui lòng thử lại.");
      setAccountMenuOpen(true);
    } finally {
      setSigningOut(false);
    }
  }

  const proCrownButton = (
    <button
      type="button"
      onClick={() => openUpgradeModal(null)}
      aria-label={isPro ? "Xem gói TingVí Pro của bạn" : "Nâng cấp TingVí Pro"}
      className={cn(
        "inline-flex min-h-9 items-center justify-center gap-1 rounded-full border-2 border-b-4 px-2.5 py-1 text-xs font-black transition-all active:scale-[0.98] active:translate-y-0.5 active:border-b-2 sm:min-h-11 sm:px-3",
        isPro
          ? "border-amber-400 border-b-amber-500 bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-300 text-amber-950"
          : "border-amber-400 border-b-amber-600 bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 text-white shadow-xs hover:brightness-105"
      )}
    >
      <Crown
        className={cn(
          "size-3.5 shrink-0 sm:size-4",
          isPro ? "fill-amber-950/20" : "fill-yellow-200/40"
        )}
      />
      <span className="whitespace-nowrap">
        {isPro ? "PRO" : <><span className="sm:hidden">PRO</span><span className="hidden sm:inline">Lên Pro</span></>}
      </span>
    </button>
  );

  const helpTriggerButton = (
    <button
      type="button"
      onClick={() => openHelpCenter("guide")}
      aria-label="Mở trung tâm hướng dẫn sử dụng"
      className="inline-flex size-9 min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-0 sm:size-auto sm:min-h-11 sm:min-w-11 sm:px-3 text-xs font-extrabold text-slate-700 transition-all hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700 active:scale-[0.98] active:translate-y-0.5 active:border-b-2 cursor-pointer dark:border-slate-700 dark:border-b-slate-800 dark:bg-card dark:text-slate-200"
    >
      <HelpCircle className="size-4.5 text-primary shrink-0" />
      <span className="hidden sm:inline whitespace-nowrap">Hướng dẫn</span>
    </button>
  );

  const accountMenuItemClass =
    "flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-bold text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none active:scale-[0.99]";

  const userAccountDropdown = (
    <div ref={accountMenuRef} className="relative shrink-0">
      <button
        ref={accountMenuTriggerRef}
        type="button"
        aria-label="Mở menu tài khoản"
        aria-haspopup="menu"
        aria-expanded={accountMenuOpen}
        aria-controls="tingvi-account-menu"
        onClick={() => {
          setSignOutError(null);
          setAccountMenuOpen((open) => !open);
        }}
        className="inline-flex min-h-11 max-w-[220px] items-center gap-1.5 rounded-full border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white py-1 pl-1 pr-2 text-left transition-all hover:bg-slate-50 active:scale-[0.98] active:translate-y-0.5 active:border-b-2 dark:border-slate-700 dark:border-b-slate-800 dark:bg-card max-sm:size-11 max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center max-sm:p-0 sm:gap-2 sm:pr-2.5"
      >
        <UserAvatar
          avatarUrl={liveAvatarUrl ?? null}
          fallbackGoogleAvatar={user.googleAvatarUrl ?? null}
          displayName={displayName || "Bạn"}
          seed={user.id ?? ""}
          size="md"
          streakCount={safeStreakCount}
        />
        <span className="hidden min-w-0 leading-tight sm:block">
          <span className="block truncate text-xs font-extrabold text-foreground">
            Chào {shortName} 👋
          </span>
          <span className="block truncate text-[10px] font-semibold text-muted-foreground">
            {safeEmail}
          </span>
        </span>
        <ChevronDown className="hidden size-3.5 shrink-0 text-muted-foreground sm:block" />
      </button>

      {accountMenuOpen && (
        <div
          id="tingvi-account-menu"
          role="menu"
          aria-label="Menu tài khoản"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-[60] max-h-[70dvh] w-60 overflow-y-auto rounded-2xl border-2 border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
        >
          <div className="flex items-center gap-2.5 px-2.5 py-2">
            <UserAvatar
              avatarUrl={liveAvatarUrl ?? null}
              fallbackGoogleAvatar={user.googleAvatarUrl ?? null}
              displayName={displayName || "Bạn"}
              seed={user.id ?? ""}
              size="md"
              streakCount={safeStreakCount}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-extrabold text-foreground">
                  {displayName || "Bạn"}
                </p>
                {isPro && <ProCrownBadge size="xs" />}
              </div>
              <p className="truncate text-xs font-medium text-muted-foreground">
                {safeEmail}
              </p>
              <p className="truncate text-[10px] font-semibold text-muted-foreground">
                {isPro
                  ? `TingVí Pro${safeProExpiresAt ? ` · đến ${formatProExpiryDateVn(safeProExpiresAt)}` : ""}`
                  : user.plan === "pro"
                    ? "TingVí Pro"
                    : "Gói miễn phí"}
              </p>
            </div>
          </div>

          <div role="separator" className="my-1 h-px bg-border" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              openUpgradeModal(null);
            }}
            className={`${accountMenuItemClass} text-amber-700 dark:text-amber-300`}
          >
            <Crown className="size-4 text-amber-500" />
            {isPro ? "TingVí Pro của bạn" : "TingVí Pro"}
          </button>
          <Link
            href="/profile"
            role="menuitem"
            onClick={() => setAccountMenuOpen(false)}
            className={accountMenuItemClass}
          >
            <Sparkles className="size-4 text-emerald-500" />
            Trang cá nhân
          </Link>
          <Link
            href="/settings"
            role="menuitem"
            onClick={() => setAccountMenuOpen(false)}
            className={accountMenuItemClass}
          >
            <UserCircle2 className="size-4 text-primary" />
            Cài đặt ví &amp; Thông báo
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              openHelpCenter("guide");
            }}
            className={accountMenuItemClass}
          >
            <HelpCircle className="size-4 text-amber-500" />
            Hướng dẫn &amp; Tải App
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              toggleLightDark();
            }}
            className={accountMenuItemClass}
          >
            {themeMounted && resolvedDark ? (
              <Sun className="size-4 text-amber-400" />
            ) : (
              <Moon className="size-4 text-indigo-500" />
            )}
            {themeMounted && resolvedDark
              ? "Chuyển sang Chế độ Sáng"
              : "Chuyển sang Chế độ Tối"}
          </button>
          {user.isAdmin && (
            <Link
              href="/admin"
              role="menuitem"
              onClick={() => setAccountMenuOpen(false)}
              className={`${accountMenuItemClass} text-pink-600 dark:text-pink-400`}
            >
              <ShieldCheck className="size-4 text-pink-500" />
              Quản trị
            </Link>
          )}

          <div role="separator" className="my-1 h-px bg-border" />

          {signOutError && (
            <p role="alert" className="px-2.5 py-1.5 text-xs font-semibold text-destructive">
              {signOutError}
            </p>
          )}
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={() => {
              setAccountMenuOpen(false);
              void handleSignOut();
            }}
            className={`${accountMenuItemClass} text-destructive disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {signingOut ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogOut className="size-4" />
            )}
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-background md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r-2 md:bg-sidebar md:sticky md:top-0 md:h-[100dvh]">
        <div className="flex h-20 items-center border-b-2 px-5">
          <Link href="/" className="focus:outline-none">
            <TingViLogo size="md" showTagline />
          </Link>
        </div>

        <nav className="flex-1 space-y-1.5 p-3.5" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-sm font-extrabold transition-all",
                  active
                    ? "border-emerald-200 border-b-4 border-b-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "size-5",
                    active ? "text-emerald-600 dark:text-emerald-400" : ""
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t-2 p-3.5">
          <Link
            href="/profile"
            className={cn(
              "flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-pink-50 px-3 py-2.5 border-2 transition-colors hover:border-emerald-300 dark:from-emerald-950/30 dark:to-pink-950/20 dark:border-emerald-900/50",
              pathname === "/profile"
                ? "border-emerald-400 dark:border-emerald-600"
                : "border-emerald-100"
            )}
          >
            <TingViMascot className="size-8 shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-black text-foreground truncate">
                Trang cá nhân
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground truncate">
                Avatar, chuỗi lửa &amp; huy hiệu
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar (Cả Mobile & Desktop, hỗ trợ safe-area-inset-top) */}
        <header className="sticky top-0 z-30 flex h-14 min-h-14 items-center justify-between gap-2 border-b-2 bg-background/95 px-3 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md sm:h-16 sm:min-h-16 sm:px-4 md:px-8">
          {/* Mobile: Logo TingVí gọn 1 hàng */}
          <Link href="/" className="flex shrink-0 items-center gap-1.5 md:hidden">
            <TingViMascot className="size-8" />
            <span className="text-[17px] font-black tracking-tight text-foreground">TingVí</span>
          </Link>

          {/* Desktop: Lời chào cá nhân hóa */}
          <div className="hidden md:flex items-center gap-2.5 min-w-0">
            <div className="leading-tight">
              <p className="text-sm font-black text-foreground truncate">
                Chào {displayName} 👋
              </p>
              <p className="text-xs font-semibold text-muted-foreground">
                Kiểm tra nhanh lịch đến hạn &amp; an toàn ví hôm nay nhé!
              </p>
            </div>
          </div>

          {/* Nút Vương miện Pro + Đổi Sáng/Tối + Hướng dẫn (?) cạnh thẻ tài khoản */}
          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            {proCrownButton}
            <ThemeQuickToggle />
            {helpTriggerButton}
            {userAccountDropdown}
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 py-4 pb-[calc(8rem+env(safe-area-inset-bottom,0px))] sm:px-4 sm:py-5 md:px-8 md:py-7 md:pb-8">
          {/* Cảnh báo nếu mở từ trình duyệt nội bộ Zalo / Messenger / Facebook */}
          <InAppBrowserBanner />
          {/* Banner gọn nhẹ gợi ý cài App (tự ẩn khi đã chạy standalone) */}
          <PwaInstallBanner
            onOpenInstallGuide={() => openHelpCenter("install")}
          />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (44px+ vùng chạm & safe-area-inset-bottom) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 bg-white/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md dark:bg-card/95 md:hidden"
      >
        <div className="grid min-h-[62px] grid-cols-5 items-center px-1 py-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-extrabold transition-colors",
                  active
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-12 items-center justify-center rounded-2xl transition-all",
                    active &&
                      "bg-emerald-100 border-2 border-emerald-200 dark:bg-emerald-950/60 dark:border-emerald-800"
                  )}
                >
                  <Icon className="size-4.5" />
                </span>
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Trung tâm Hướng dẫn sử dụng & Tải App */}
      <HelpCenterDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        initialTab={helpTab}
        onRestartOnboarding={() => setOnboardingOpen(true)}
        onOpenFeedback={() => setFeedbackOpen(true)}
      />

      {/* Hộp thoại Góp ý / Báo lỗi */}
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />

      {/* Onboarding Wizard 3 bước cho người mới */}
      <OnboardingWizard
        userId={user.id}
        open={onboardingOpen}
        onOpenChange={setOnboardingOpen}
      />
    </div>
  );
}
