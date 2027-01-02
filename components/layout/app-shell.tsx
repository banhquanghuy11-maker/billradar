"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Crown,
  Gift,
  HelpCircle,
  Home,
  Loader2,
  LogOut,
  MessageSquareHeart,
  Plus,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/client";
import { invalidateClientCache } from "@/src/lib/client-cache";
import { formatProExpiryDateVn } from "@/src/lib/subscription";
import { SparkleBurstOverlay } from "@/components/brand/sparkle-burst";
import { TingViLogo } from "@/components/brand/tingvi-logo";
import { FeedbackDialog } from "@/components/feedback/feedback-dialog";
import {
  HelpCenterDialog,
  type HelpCenterTab,
} from "@/components/help/help-center-dialog";
import {
  UserPrefsProvider,
  type UserPrefsState,
} from "@/components/layout/user-prefs-context";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import { TingCoinIcon } from "@/components/rewards/ting-coin-badge";
import {
  OnboardingWizard,
} from "@/components/onboarding/onboarding-wizard";
import { PrivacyProvider } from "@/components/privacy/privacy-context";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { ProProvider, usePro } from "@/components/pro/pro-context";
import { UserAvatar } from "@/components/ui/user-avatar";
import { InAppBrowserBanner } from "@/components/pwa/in-app-browser-banner";
import { ReferralAutoClaim } from "@/components/referral/referral-auto-claim";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { DailyQuestsDialog } from "@/components/mascot/daily-quests-dialog";
import {
  MascotProvider,
  useMascot,
} from "@/components/mascot/mascot-context";
import { RewardShopDialog } from "@/components/rewards/reward-shop-dialog";
import { ProTourProvider } from "@/components/tour/pro-tour-context";
import { QuickSpotlightTour } from "@/components/tour/quick-spotlight-tour";
import { QuickAddSheet } from "@/components/transactions/quick-add-sheet";
import {
  hasCompletedOnboardingLocal,
  hasCompletedQuickTourLocal,
  shouldAutoShowWelcomeOnboarding,
} from "@/src/lib/quick-onboarding";
import type { MascotEquipped } from "@/src/lib/mascot-items";
import type { TransactionDTO } from "@/src/lib/wallets";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

// Desktop sidebar nav (5 mục)
const DESKTOP_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Trang chủ", icon: Home },
  { href: "/wallets", label: "Ví", icon: Wallet },
  { href: "/groups", label: "Nhóm", icon: Users },
  { href: "/calendar", label: "Lịch", icon: CalendarDays },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

// Mobile Bottom Nav: 4 tab 2 bên + nút [+] tròn nổi ở chính giữa
const MOBILE_LEFT_TABS: NavItem[] = [
  { href: "/", label: "Trang chủ", icon: Home },
  { href: "/wallets", label: "Ví", icon: Wallet },
];

const MOBILE_RIGHT_TABS: NavItem[] = [
  { href: "/groups", label: "Nhóm", icon: Users },
  { href: "/profile", label: "Cá nhân", icon: UserCircle2 },
];

function getShortGreetingName(
  fullName: string | null | undefined,
  email: string | null | undefined
): string {
  const safeName = fullName?.trim();
  if (safeName && safeName.length > 0) {
    const parts = safeName.split(/\s+/);
    return parts[parts.length - 1] || safeName;
  }
  const emailPrefix = email?.split("@")?.[0]?.trim();
  return emailPrefix || "bạn";
}

interface AppShellProps {
  user: {
    id: string;
    email?: string | null;
    fullName?: string | null;
    avatarUrl?: string | null;
    googleAvatarUrl?: string | null;
    streakCount?: number | null;
    isAdmin?: boolean;
    isPro?: boolean;
    plan?: "free" | "pro";
    proExpiresAt?: string | null;
    tingCoins?: number;
    streakFreezes?: number;
    excelExportCredits?: number;
    mascotAffection?: number;
    mascotXp?: number;
    mascotStage?: number;
    equipped?: MascotEquipped;
    mascotInventory?: string[];
    soundEnabled?: boolean;
    onboardingCompleted?: boolean;
    hasTransactions?: boolean;
    prefs?: Partial<UserPrefsState>;
  };
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  return (
    <ProProvider
      initialIsPro={Boolean(user?.isPro)}
      initialIsAdmin={Boolean(user?.isAdmin)}
      initialPlan={user?.plan ?? (user?.isPro ? "pro" : "free")}
      initialProExpiresAt={user?.proExpiresAt ?? null}
    >
      <UserPrefsProvider initialPrefs={user?.prefs}>
        <MascotProvider
          userId={user?.id ?? ""}
          initialCoins={user?.tingCoins ?? 50}
          initialStreakFreezes={user?.streakFreezes ?? 1}
          initialExcelExportCredits={user?.excelExportCredits ?? 0}
          initialAffection={user?.mascotAffection ?? 10}
          initialMascotXp={user?.mascotXp ?? 0}
          initialMascotStage={user?.mascotStage}
          initialEquipped={user?.equipped}
          initialInventory={user?.mascotInventory ?? []}
          initialSoundEnabled={user?.soundEnabled ?? true}
        >
          <PrivacyProvider userId={user?.id ?? ""}>
            <AppShellInner user={user}>{children}</AppShellInner>
          </PrivacyProvider>
        </MascotProvider>
      </UserPrefsProvider>
    </ProProvider>
  );
}

function AppShellInner({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isPro, isAdmin: proIsAdmin, proExpiresAt } = usePro();
  const { tingCoins, openRewardShop, openLuckyWheel, openDirectRewards } =
    useMascot();

  const [signingOut, setSigningOut] = React.useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = React.useState(false);
  const accountMenuRef = React.useRef<HTMLDivElement>(null);

  const [onboardingOpen, setOnboardingOpen] = React.useState(false);
  const [quickTourOpen, setQuickTourOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [helpTab, setHelpTab] = React.useState<HelpCenterTab>("guide");
  const [feedbackOpen, setFeedbackOpen] = React.useState(false);
  const [quickAddOpen, setQuickAddOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<TransactionDTO | null>(null);
  const [quickAddDate, setQuickAddDate] = React.useState<string | null>(null);
  const [globalToast, setGlobalToast] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  // Prefetch các tab chính để chuyển tab tức thì trên Mobile
  React.useEffect(() => {
    const routes = ["/", "/wallets", "/groups", "/profile", "/calendar", "/settings"];
    for (const r of routes) {
      try {
        router.prefetch(r);
      } catch {
        // Bỏ qua
      }
    }
  }, [router]);

  // Xóa cache client mỗi khi dữ liệu thay đổi để chuyển tab không bị giữ số cũ
  React.useEffect(() => {
    const clearCache = () => invalidateClientCache("tingvi:");
    const events = [
      "tingvi:tx-changed",
      "tingvi:tx-confirmed",
      "tingvi:tx-rollback",
      "tingvi:recurring-changed",
      "tingvi:data-updated",
      "tingvi:prefs-updated",
      "tingvi:profile-updated",
    ];
    for (const evt of events) {
      window.addEventListener(evt, clearCache);
    }
    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, clearCache);
      }
    };
  }, []);

  // Mở thẳng Vòng quay / Đổi thẳng khi đi từ thông báo Push / Chuông (?open=wheel hoặc ?shop=wheel|direct)
  React.useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const openParam = params.get("open");
      const shopParam = params.get("shop");
      if (openParam === "wheel" || shopParam === "wheel") {
        openLuckyWheel();
        params.delete("open");
        params.delete("shop");
        const nextUrl = params.toString()
          ? `${window.location.pathname}?${params.toString()}`
          : window.location.pathname;
        window.history.replaceState({}, "", nextUrl);
      } else if (shopParam === "direct") {
        openDirectRewards();
        params.delete("shop");
        const nextUrl = params.toString()
          ? `${window.location.pathname}?${params.toString()}`
          : window.location.pathname;
        window.history.replaceState({}, "", nextUrl);
      }
    } catch {
      // Bỏ qua
    }
  }, [pathname, openLuckyWheel, openDirectRewards]);

  // Toast toàn app cho chốt hóa đơn biến động và thao tác nhanh.
  React.useEffect(() => {
    const handleToast = (event: Event) => {
      const custom = event as CustomEvent<{ text?: string }>;
      const text = custom.detail?.text?.trim();
      if (!text) return;
      setGlobalToast(text);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setGlobalToast(null);
      }, 3600);
    };
    window.addEventListener("tingvi:toast", handleToast);
    return () => {
      window.removeEventListener("tingvi:toast", handleToast);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [liveFullName, setLiveFullName] = React.useState<string | null>(
    user?.fullName ?? null
  );
  const [liveAvatarUrl, setLiveAvatarUrl] = React.useState<string | null>(
    user?.avatarUrl ?? null
  );

  React.useEffect(() => {
    setLiveFullName(user?.fullName ?? null);
  }, [user?.fullName]);

  React.useEffect(() => {
    setLiveAvatarUrl(user?.avatarUrl ?? null);
  }, [user?.avatarUrl]);

  // Đóng menu tài khoản khi click bên ngoài hoặc nhấn Escape
  React.useEffect(() => {
    if (!accountMenuOpen) return;

    function handleOutsideClick(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (
        accountMenuRef.current &&
        target &&
        !accountMenuRef.current.contains(target)
      ) {
        setAccountMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick, {
      passive: true,
    });
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  // Tự đóng menu tài khoản khi chuyển trang
  React.useEffect(() => {
    setAccountMenuOpen(false);
  }, [pathname]);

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

  const safeUserId = user?.id ?? "";
  const safeEmail = user?.email?.trim() || "";
  const displayName =
    liveFullName?.trim() || safeEmail.split("@")[0] || "Bạn";
  const shortName = getShortGreetingName(liveFullName, safeEmail);
  const isAdmin = Boolean(user?.isAdmin || proIsAdmin);
  const onboardingCompleted = user?.onboardingCompleted !== false;
  const hasTransactions = Boolean(user?.hasTransactions);

  // Chỉ tự bật màn hình Khởi động 1 bước khi tài khoản mới chưa có giao dịch & chưa hoàn thành onboarding
  React.useEffect(() => {
    if (!safeUserId) return;
    const shouldShow = shouldAutoShowWelcomeOnboarding({
      userId: safeUserId,
      dbOnboardingCompleted: onboardingCompleted,
      localOnboardingDone: hasCompletedOnboardingLocal(safeUserId),
      hasTransactions,
    });
    if (shouldShow) {
      setOnboardingOpen(true);
    }
  }, [safeUserId, onboardingCompleted, hasTransactions]);

  // Cho phép trang Cá nhân / Cài đặt mở Hướng dẫn nhanh 3 bước, Onboarding, Trung tâm Hướng dẫn, Góp ý
  React.useEffect(() => {
    const handleOpenHelp = (event: Event) => {
      const custom = event as CustomEvent<{ tab?: HelpCenterTab }>;
      const tab = custom.detail?.tab;
      setHelpTab(tab === "install" || tab === "sync" ? tab : "guide");
      setHelpOpen(true);
    };

    const handleOpenOnboarding = () => {
      setHelpOpen(false);
      setQuickTourOpen(false);
      setOnboardingOpen(true);
    };

    const handleStartQuickTour = () => {
      setHelpOpen(false);
      setOnboardingOpen(false);
      setQuickTourOpen(true);
    };

    const handleOpenFeedback = () => {
      setHelpOpen(false);
      setFeedbackOpen(true);
    };

    const handleOpenQuickAdd = (event: Event) => {
      const custom = event as CustomEvent<{
        tx?: TransactionDTO | null;
        date?: string | null;
      }>;
      setEditingTx(custom.detail?.tx ?? null);
      setQuickAddDate(custom.detail?.date ?? null);
      setQuickAddOpen(true);
    };

    window.addEventListener("tingvi:open-help", handleOpenHelp);
    window.addEventListener("tingvi:open-onboarding", handleOpenOnboarding);
    window.addEventListener("tingvi:start-quick-tour", handleStartQuickTour);
    window.addEventListener("tingvi:open-feedback", handleOpenFeedback);
    window.addEventListener("tingvi:open-quick-add", handleOpenQuickAdd);

    return () => {
      window.removeEventListener("tingvi:open-help", handleOpenHelp);
      window.removeEventListener(
        "tingvi:open-onboarding",
        handleOpenOnboarding
      );
      window.removeEventListener("tingvi:start-quick-tour", handleStartQuickTour);
      window.removeEventListener("tingvi:open-feedback", handleOpenFeedback);
      window.removeEventListener("tingvi:open-quick-add", handleOpenQuickAdd);
    };
  }, []);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleSignOut() {
    setAccountMenuOpen(false);
    setSigningOut(true);
    try {
      invalidateClientCache("tingvi:");
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const tingCoinsChip = (
    <button
      type="button"
      onClick={openRewardShop}
      aria-label={`Điểm Ting: ${tingCoins}. Chạm để mở Cửa hàng Điểm Ting`}
      title="Cửa hàng Điểm Ting"
      className="tactile-chip inline-flex h-9 shrink-0 items-center gap-1.5 border-[#D99B00] bg-[#FFC800] px-2.5 text-xs font-black text-amber-950 hover:brightness-105 cursor-pointer tabular-nums"
    >
      <TingCoinIcon size={16} />
      <span>{tingCoins.toLocaleString("vi-VN")}</span>
    </button>
  );

  const proCrownButton = (
    <Link
      href="/pro"
      aria-label={isPro ? "Gói TingVí Pro của bạn" : "Nâng cấp TingVí Pro"}
      className={cn(
        "tactile-chip inline-flex h-9 shrink-0 items-center justify-center gap-1 px-2.5 text-[11px] font-black cursor-pointer",
        isPro
          ? "border-[#6D28D9] bg-[#8B5CF6] text-white hover:brightness-105"
          : "border-slate-200 bg-card text-foreground hover:bg-slate-50 dark:border-[#2A3E48] dark:hover:bg-[#22333D]"
      )}
    >
      <Crown
        className={cn(
          "size-3.5 shrink-0",
          isPro ? "text-[#FFC800] fill-[#FFC800]/30" : "text-[#8B5CF6]"
        )}
      />
      <span className="whitespace-nowrap">{isPro ? "PRO" : "Pro"}</span>
    </Link>
  );

  // Menu tài khoản (chỉ hiển thị ở Desktop Header để tránh lặp Avatar trên Mobile)
  const userAccountMenu = (
    <div ref={accountMenuRef} className="relative hidden shrink-0 md:block">
      <button
        type="button"
        onClick={() => setAccountMenuOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={accountMenuOpen}
        aria-label="Mở menu tài khoản"
        className="tactile-chip inline-flex h-9 items-center justify-center gap-2 border-slate-200 bg-card py-0.5 pr-2.5 pl-1 hover:bg-slate-50 cursor-pointer focus:outline-none dark:border-[#2A3E48] dark:hover:bg-[#22333D]"
      >
        <UserAvatar
          name={displayName}
          avatarUrl={liveAvatarUrl}
          fallbackUrl={user?.googleAvatarUrl ?? null}
          size="sm"
          className="size-7"
        />
        <span className="max-w-[110px] truncate text-xs font-extrabold text-foreground">
          {shortName}
        </span>
        <ChevronDown
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            accountMenuOpen && "rotate-180"
          )}
        />
      </button>

      {accountMenuOpen && (
        <div
          role="menu"
          aria-label="Tùy chọn tài khoản"
          className="tactile-card absolute right-0 mt-2 z-50 w-64 max-w-[calc(100vw-1.5rem)] origin-top-right rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-xl animate-in fade-in-0 zoom-in-95 duration-100"
        >
          {/* Đầu menu: Avatar + Tên + Email + Trạng thái gói */}
          <div className="flex items-center gap-2.5 rounded-xl px-2.5 py-2">
            <UserAvatar
              name={displayName}
              avatarUrl={liveAvatarUrl}
              fallbackUrl={user?.googleAvatarUrl ?? null}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-semibold text-foreground">
                  {displayName}
                </p>
                {isPro && <ProCrownBadge size="xs" />}
              </div>
              {safeEmail && (
                <p className="truncate text-[11px] font-medium text-muted-foreground">
                  {safeEmail}
                </p>
              )}
              {isPro && (
                <p className="truncate text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  {isAdmin
                    ? "Quản trị viên"
                    : `Hạn Pro: ${formatProExpiryDateVn(proExpiresAt)}`}
                </p>
              )}
            </div>
          </div>

          <div className="my-1 h-px bg-border" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              router.push("/profile");
            }}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted active:scale-[0.98] cursor-pointer"
          >
            <UserCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Trang cá nhân</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              openRewardShop();
            }}
            className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted active:scale-[0.98] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Gift className="size-4 shrink-0 text-amber-500" />
              <span>Cửa hàng Điểm Ting</span>
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:bg-emerald-500/15 dark:text-emerald-300">
              {tingCoins}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              router.push("/pro");
            }}
            className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-50 active:scale-[0.98] cursor-pointer dark:text-amber-300 dark:hover:bg-amber-500/10"
          >
            <span className="flex items-center gap-2.5">
              <Crown className="size-4 shrink-0 text-amber-500" />
              <span>TingVí Pro</span>
            </span>
            {!isPro && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                Nâng cấp
              </span>
            )}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              setQuickTourOpen(true);
            }}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted active:scale-[0.98] cursor-pointer"
          >
            <HelpCircle className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Xem hướng dẫn nhanh</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              setFeedbackOpen(true);
            }}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted active:scale-[0.98] cursor-pointer"
          >
            <MessageSquareHeart className="size-4 shrink-0 text-slate-500 dark:text-slate-400" />
            <span>Góp ý / Báo lỗi</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                router.push("/admin");
              }}
              className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 active:scale-[0.98] cursor-pointer dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <ShieldCheck className="size-4 shrink-0" />
              <span>Quản trị</span>
            </button>
          )}

          <div className="my-1 h-px bg-border" />

          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50 cursor-pointer dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            {signingOut ? (
              <Loader2 className="size-4 shrink-0 animate-spin" />
            ) : (
              <LogOut className="size-4 shrink-0" />
            )}
            <span>Đăng xuất</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <ProTourProvider userId={safeUserId} isOnboardingOpen={onboardingOpen}>
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-background md:flex">
      {/* Desktop Sidebar w-64 Tactile 3D Cute */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r-2 md:border-slate-200 md:bg-sidebar md:sticky md:top-0 md:h-[100dvh] md:dark:border-[#2A3E48]">
        <div className="flex h-16 items-center border-b-2 border-slate-200 px-5 dark:border-[#2A3E48]">
          <Link href="/" className="focus:outline-none">
            <TingViLogo size="sm" />
          </Link>
        </div>

        <nav
          data-tour="desktop-nav"
          className="flex-1 space-y-1.5 p-3.5"
          aria-label="Điều hướng chính"
        >
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setQuickAddOpen(true);
            }}
            className="tactile-btn mb-4 flex h-11 w-full items-center justify-center gap-2 border-[#047857] bg-[#10B981] px-3.5 text-sm font-black text-white hover:bg-[#059669] cursor-pointer"
          >
            <Plus className="size-4.5 stroke-[2.8]" />
            <span>Ghi chi tiêu</span>
          </button>

          {DESKTOP_NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={cn(
                  "flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-sm transition-all duration-100 active:translate-y-[1px]",
                  active
                    ? "border-emerald-500 border-b-[3px] bg-emerald-50 font-black text-emerald-700 dark:border-emerald-500/75 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "border-transparent font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#22333D] dark:hover:text-slate-100"
                )}
              >
                <Icon
                  className={cn(
                    "size-[19px] shrink-0",
                    active
                      ? "text-[#10B981] dark:text-emerald-400"
                      : "text-slate-400 dark:text-slate-500"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t-2 border-slate-200 p-3.5 dark:border-[#2A3E48]">
          <Link
            href="/profile"
            className={cn(
              "tactile-chip flex items-center gap-2.5 px-3 py-2.5",
              pathname === "/profile"
                ? "border-emerald-500 bg-emerald-50 dark:border-emerald-500/70 dark:bg-emerald-500/15"
                : "border-slate-200 bg-card hover:bg-slate-50 dark:border-[#2A3E48] dark:hover:bg-[#22333D]"
            )}
          >
            <UserAvatar
              name={displayName}
              avatarUrl={liveAvatarUrl}
              fallbackUrl={user?.googleAvatarUrl ?? null}
              size="sm"
              className="size-8 shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-extrabold text-foreground">
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-bold text-muted-foreground">
                Hồ sơ &amp; Điểm Ting
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar gọn 1 hàng: Mobile = Logo + Điểm Ting 3D + Sáng/Tối + Thông báo (không lặp Avatar/PRO) */}
        <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b-2 border-slate-200 bg-white/95 px-3.5 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md sm:px-4 md:bg-background/95 md:px-8 dark:border-[#2A3E48] dark:bg-[#131F24]/95">
          {/* Mobile: Logo khối 3D xanh lá + chữ TingVí */}
          <Link
            href="/"
            className="inline-flex shrink-0 items-center md:hidden focus:outline-none"
          >
            <TingViLogo size="xs" />
          </Link>

          {/* Desktop: Lời chào gọn */}
          <div className="hidden md:flex items-center gap-2 min-w-0">
            <p className="truncate text-sm font-extrabold text-foreground">
              Chào {displayName}
            </p>
          </div>

          {/* Mobile: Điểm Ting vàng 3D + Dark/Light + Thông báo | Desktop thêm Pro + Tài khoản */}
          <div className="flex items-center gap-1.5 shrink-0">
            {tingCoinsChip}
            <div className="hidden md:block">{proCrownButton}</div>
            <ThemeQuickToggle />
            <NotificationsPopover />
            {userAccountMenu}
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 py-4 pb-[calc(6.75rem+env(safe-area-inset-bottom,0px))] sm:px-4 sm:py-5 md:px-8 md:py-6 md:pb-8">
          {/* Cảnh báo nếu mở từ trình duyệt nội bộ Zalo / Messenger / Facebook */}
          <InAppBrowserBanner />
          {children}
        </main>
      </div>

      {/* Thanh đáy Mobile Tactile 3D: 4 tab + nút [+] squircle 3D xanh lá ở chính giữa */}
      <nav
        data-tour="bottom-nav"
        aria-label="Thanh điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-slate-200 bg-white pb-[env(safe-area-inset-bottom,0px)] dark:border-[#2A3E48] dark:bg-[#1C2B33] md:hidden"
      >
        <div className="grid min-h-[66px] grid-cols-5 items-center px-1.5 py-1.5">
          {MOBILE_LEFT_TABS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={cn(
                  "group flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-1 text-[10px] transition-all duration-100 active:scale-95",
                  active
                    ? "border-emerald-400 bg-emerald-50 font-black text-emerald-700 dark:border-emerald-500/70 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "border-transparent font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                <Icon
                  className={cn(
                    "size-[19px]",
                    active && "text-[#10B981] dark:text-emerald-400"
                  )}
                />
                <span className="whitespace-nowrap leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* Nút [+] squircle Tactile 3D nổi bật ở chính giữa */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              data-tour="quick-add-fab"
              onClick={() => {
                setEditingTx(null);
                setQuickAddOpen(true);
              }}
              aria-label="Ghi chi tiêu"
              className="tactile-btn -mt-4 flex size-13 items-center justify-center rounded-2xl border-[#047857] bg-[#10B981] text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.55)] hover:bg-[#059669] cursor-pointer"
            >
              <Plus className="size-6 stroke-[3]" />
            </button>
          </div>

          {MOBILE_RIGHT_TABS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={cn(
                  "group flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-1 text-[10px] transition-all duration-100 active:scale-95",
                  active
                    ? "border-emerald-400 bg-emerald-50 font-black text-emerald-700 dark:border-emerald-500/70 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "border-transparent font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                <Icon
                  className={cn(
                    "size-[19px]",
                    active && "text-[#10B981] dark:text-emerald-400"
                  )}
                />
                <span className="whitespace-nowrap leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Toast ngắn toàn app */}
      {globalToast && (
        <div
          role="status"
          className="fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top,0px))] z-[86] mx-auto max-w-sm rounded-2xl border-2 border-[#047857] border-b-4 bg-[#1C2B33] px-4 py-2.5 text-center text-xs font-extrabold text-white shadow-xl animate-in fade-in-0 slide-in-from-top-2 duration-150"
        >
          {globalToast}
        </div>
      )}

      {/* Bottom Sheet Ghi nhanh 3 giây tích hợp đầy đủ 3 tab (Ghi nhanh | Thủ công | Định kỳ) */}
      <QuickAddSheet
        open={quickAddOpen}
        onOpenChange={(open) => {
          setQuickAddOpen(open);
          if (!open) {
            setEditingTx(null);
            setQuickAddDate(null);
          }
        }}
        editingTx={editingTx}
        initialDate={quickAddDate}
        onRecurringSaved={() => {
          window.dispatchEvent(new CustomEvent("tingvi:recurring-changed"));
        }}
      />

      {/* Cửa hàng Điểm Ting (Đổi quyền lợi Pro + Phụ kiện Bé Ví) & Nhiệm vụ hôm nay */}
      <RewardShopDialog />
      <DailyQuestsDialog />

      {/* Hiệu ứng lấp lánh / confetti pastel nhẹ khi bấm Đã đóng hoặc Lưu */}
      <SparkleBurstOverlay />

      {/* Trung tâm Hướng dẫn sử dụng & Tải App (mở từ trang Cài đặt) */}
      <HelpCenterDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        initialTab={helpTab}
        onRestartOnboarding={() => setQuickTourOpen(true)}
        onOpenFeedback={() => setFeedbackOpen(true)}
      />

      {/* Hộp thoại Góp ý / Báo lỗi */}
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />

      {/* Tự động lưu mã mời ?ref=... và nhận thưởng giới thiệu */}
      {safeUserId && (
        <ReferralAutoClaim
          userId={safeUserId}
          onboardingCompleted={onboardingCompleted}
        />
      )}

      {/* Màn hình Khởi động 1 bước (tài khoản mới chưa có giao dịch) */}
      {safeUserId && (
        <OnboardingWizard
          userId={safeUserId}
          initialDisplayName={liveFullName || displayName}
          open={onboardingOpen}
          onOpenChange={setOnboardingOpen}
          onCompleted={() => {
            if (!hasCompletedQuickTourLocal(safeUserId)) {
              window.setTimeout(() => {
                setQuickTourOpen(true);
              }, 220);
            }
          }}
        />
      )}

      {/* Tour đèn rọi 3 bước ngay trên màn hình chính */}
      {safeUserId && (
        <QuickSpotlightTour
          userId={safeUserId}
          open={quickTourOpen}
          onClose={() => setQuickTourOpen(false)}
        />
      )}
    </div>
    </ProTourProvider>
  );
}
