"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarSync,
  ChevronRight,
  Compass,
  Crown,
  Flame,
  Gift,
  HelpCircle,
  Loader2,
  LogOut,
  Pencil,
  RotateCw,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GamificationSummary } from "@/src/lib/gamification";
import {
  getFinancialGoalConfig,
  getPersonaConfig,
} from "@/src/lib/persona-config";
import { getLowestProPriceShortLabel } from "@/src/lib/pro-plans";
import { WeeklyWrappedDialog } from "@/components/insights/weekly-wrapped-dialog";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { ReferralCard } from "@/components/referral/referral-card";
import { TingCoinIcon } from "@/components/rewards/ting-coin-badge";
import { useProTour } from "@/components/tour/pro-tour-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ProfileEditDialog } from "./profile-edit-dialog";

interface ProfilePageResponse {
  profile: {
    id: string;
    full_name: string | null;
    display_name: string | null;
    resolved_display_name: string;
    avatar_url: string | null;
    plan?: string;
    pro_expires_at?: string | null;
    is_pro?: boolean;
  };
  google_avatar_url: string | null;
  gamification: GamificationSummary;
}

export function ProfileView() {
  const router = useRouter();
  const { isPro, isAdmin } = usePro();
  const { startTour } = useProTour();
  const { userPersona, financialGoal } = useUserPrefs();
  const { tingCoins, streakFreezes, openLuckyWheel } = useMascot();

  const [data, setData] = React.useState<ProfilePageResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [editMode, setEditMode] = React.useState<"profile" | "persona" | null>(
    null
  );
  const [referralOpen, setReferralOpen] = React.useState(false);
  const [weeklyOpen, setWeeklyOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const fetchProfile = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.profile) {
        console.error("[ProfileView] fetchProfile error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa tải được Trang cá nhân, bạn thử lại nhé."
          )
        );
        return;
      }
      setData(json as ProfilePageResponse);
    } catch (err) {
      console.error("[ProfileView] fetchProfile network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(
          err,
          "Chưa tải được Trang cá nhân, bạn thử lại nhé."
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchProfile();
    const onRefresh = () => void fetchProfile();
    window.addEventListener("tingvi:data-updated", onRefresh);
    return () => window.removeEventListener("tingvi:data-updated", onRefresh);
  }, [fetchProfile]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl space-y-4">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <Alert variant="destructive" className="max-w-2xl rounded-2xl border">
        <AlertCircle className="size-4" strokeWidth={1.9} />
        <AlertDescription className="flex items-center justify-between gap-2 text-xs font-semibold">
          <span className="min-w-0 flex-1">
            {errorMessage || "Chưa tải được Trang cá nhân, bạn thử lại nhé."}
          </span>
          <button
            type="button"
            onClick={() => void fetchProfile()}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-bold text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
          >
            <RotateCw className="size-3" strokeWidth={2} />
            <span>Thử lại</span>
          </button>
        </AlertDescription>
      </Alert>
    );
  }

  const { profile, gamification, google_avatar_url } = data;
  const effectiveIsPro = isPro || Boolean(profile.is_pro);
  const displayName = profile.resolved_display_name;
  const personaCfg = getPersonaConfig(userPersona);
  const goalCfg = getFinancialGoalConfig(financialGoal);

  return (
    <div className="max-w-2xl space-y-4">
      {/* 1. THẺ HỒ SƠ GỌN SANG */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
        <div className="flex items-center gap-3.5">
          <UserAvatar
            name={displayName}
            avatarUrl={profile.avatar_url}
            fallbackUrl={google_avatar_url}
            size="lg"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-[17px] font-bold tracking-tight text-foreground">
                {displayName}
              </h1>

              {effectiveIsPro && (
                <Link
                  href="/pro"
                  aria-label="Gói TingVí Pro"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/45 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-700 transition-colors hover:bg-amber-100/80 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300"
                >
                  <Crown className="size-2.5" strokeWidth={2.2} />
                  <span>PRO</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => setEditMode("profile")}
                aria-label="Sửa tên hiển thị"
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 active:scale-95 dark:hover:bg-white/10 dark:hover:text-slate-200 cursor-pointer"
              >
                <Pencil className="size-3.5" strokeWidth={1.9} />
              </button>
            </div>

            {!effectiveIsPro && (
              <Link
                href="/pro"
                className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                <span>Nâng cấp Pro từ {getLowestProPriceShortLabel()}</span>
                <ChevronRight className="size-3" strokeWidth={2} />
              </Link>
            )}
          </div>
        </div>

        {/* Dòng mục tiêu mảnh bên dưới + nút chữ Đổi */}
        <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-white/8">
          <p className="min-w-0 truncate text-xs text-muted-foreground">
            <span className="font-semibold text-foreground/90">
              {personaCfg.shortLabel}
            </span>
            <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
            <span>{goalCfg.label}</span>
          </p>
          <button
            type="button"
            onClick={() => setEditMode("persona")}
            className="shrink-0 text-xs font-semibold text-emerald-600 transition-colors hover:text-emerald-700 active:opacity-75 dark:text-emerald-400 dark:hover:text-emerald-300 cursor-pointer"
          >
            Đổi
          </button>
        </div>
      </section>

      {/* 2. THẺ THÀNH VIÊN ĐIỂM TING CAO CẤP (GRADIENT ĐỒNG BỘ THẺ SỐ DƯ) */}
      <section
        data-tour-id="pro-profile-streak"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 p-5 text-white shadow-[0_14px_32px_-12px_rgba(6,78,59,0.5)] ring-1 ring-inset ring-white/15"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-teal-300/20 blur-3xl"
        />
        <div className="relative space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-emerald-100/80">
                Thẻ thành viên TingVí
              </p>
              <div className="flex items-center gap-2">
                <TingCoinIcon size={24} />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
                    {tingCoins.toLocaleString("vi-VN")}
                  </span>
                  <span className="text-xs font-medium text-emerald-100/85">
                    Điểm Ting
                  </span>
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white/95 ring-1 ring-inset ring-white/15 backdrop-blur-sm tabular-nums">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Flame className="size-3.5 text-amber-300" strokeWidth={2} />
                <span>{gamification.currentStreak} ngày</span>
              </span>
              <span aria-hidden="true" className="h-3 w-px bg-white/25" />
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Shield className="size-3.5 text-teal-200" strokeWidth={2} />
                <span>{streakFreezes} khiên</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={openLuckyWheel}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-emerald-950 shadow-sm transition-all hover:bg-emerald-50 active:scale-[0.98] cursor-pointer"
          >
            <Gift className="size-4 text-emerald-700" strokeWidth={2} />
            <span>Mở Vòng quay &amp; Đổi quà</span>
          </button>
        </div>
      </section>

      {/* 3. DANH SÁCH TIỆN ÍCH KIỂU iOS SETTINGS */}
      <nav
        aria-label="Tiện ích và cài đặt cá nhân"
        className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] divide-y divide-slate-100 dark:border-white/8 dark:bg-[#131A26] dark:divide-white/6 dark:shadow-none"
      >
        <button
          type="button"
          onClick={() => setReferralOpen(true)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <UserPlus className="size-4.5" strokeWidth={1.9} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">
                Mời bạn bè
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                Nhận Điểm Ting khi bạn mới tham gia
              </span>
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
            strokeWidth={1.9}
          />
        </button>

        <button
          type="button"
          onClick={() => setWeeklyOpen(true)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
              <Sparkles className="size-4.5" strokeWidth={1.9} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">
                Bản tin Chủ Nhật
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                Tổng kết chi tiêu tuần qua của bạn
              </span>
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
            strokeWidth={1.9}
          />
        </button>

        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("tingvi:start-quick-tour"))
          }
          className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <HelpCircle className="size-4.5" strokeWidth={1.9} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Xem hướng dẫn nhanh
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
            strokeWidth={1.9}
          />
        </button>

        <Link
          href="/settings"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Settings className="size-4.5" strokeWidth={1.9} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Cài đặt &amp; Nhắc nhở
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
            strokeWidth={1.9}
          />
        </Link>

        <Link
          href="/calendar"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
              <CalendarSync className="size-4.5" strokeWidth={1.9} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Đồng bộ Lịch
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
            strokeWidth={1.9}
          />
        </Link>

        <Link
          href="/pro"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <Crown className="size-4.5" strokeWidth={1.9} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Gói TingVí Pro
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
            strokeWidth={1.9}
          />
        </Link>

        {effectiveIsPro && (
          <button
            type="button"
            onClick={() => startTour("full_pro")}
            className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03] cursor-pointer"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <Compass className="size-4.5" strokeWidth={1.9} />
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                Hướng dẫn dùng Pro (A–Z)
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
              strokeWidth={1.9}
            />
          </button>
        )}

        {isAdmin && (
          <Link
            href="/admin"
            prefetch
            className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-white/[0.03]"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                <ShieldCheck className="size-4.5" strokeWidth={1.9} />
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                Quản trị
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
              strokeWidth={1.9}
            />
          </Link>
        )}
      </nav>

      {/* Đăng xuất tách gọn thành 1 thẻ độc lập */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left text-rose-600 transition-colors hover:bg-rose-50/50 active:bg-rose-50/80 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10 cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              {signingOut ? (
                <Loader2 className="size-4.5 animate-spin" />
              ) : (
                <LogOut className="size-4.5" strokeWidth={1.9} />
              )}
            </span>
            <span className="truncate text-sm font-semibold">Đăng xuất</span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 opacity-60"
            strokeWidth={1.9}
          />
        </button>
      </div>

      {/* Dialog Đổi tên hoặc Đổi Đối tượng & Mục tiêu */}
      <ProfileEditDialog
        open={editMode !== null}
        mode={editMode ?? "profile"}
        initialDisplayName={displayName}
        onOpenChange={(open) => {
          if (!open) setEditMode(null);
        }}
        onUpdated={(nextName) => {
          if (nextName) {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    profile: {
                      ...prev.profile,
                      display_name: nextName,
                      resolved_display_name: nextName,
                    },
                  }
                : prev
            );
          }
          window.dispatchEvent(
            new CustomEvent("tingvi:toast", {
              detail: { text: "Đã cập nhật hồ sơ thành công!" },
            })
          );
        }}
      />

      {/* Dialog Mời bạn bè nhận Điểm */}
      <Dialog open={referralOpen} onOpenChange={setReferralOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 md:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <UserPlus className="size-4.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.9} />
              Mời bạn bè nhận Điểm Ting
            </DialogTitle>
          </DialogHeader>
          <ReferralCard />
        </DialogContent>
      </Dialog>

      <WeeklyWrappedDialog open={weeklyOpen} onOpenChange={setWeeklyOpen} />
    </div>
  );
}
