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
import { Button } from "@/components/ui/button";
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
      {/* 1. THẺ HỒ SƠ GỌN SẠCH */}
      <section className="rounded-2xl border border-border/80 bg-card p-4 dark:bg-slate-900/90">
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
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-700 transition-colors hover:bg-amber-500/15 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-300"
                >
                  <Crown className="size-2.5" strokeWidth={2.2} />
                  <span>PRO</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => setEditMode("profile")}
                aria-label="Sửa tên hiển thị"
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer"
              >
                <Pencil className="size-3.5" strokeWidth={1.9} />
              </button>
            </div>

            {!effectiveIsPro && (
              <Link
                href="/pro"
                className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                <span>Nâng cấp Pro từ {getLowestProPriceShortLabel()}</span>
                <ChevronRight className="size-3" strokeWidth={2} />
              </Link>
            )}
          </div>
        </div>

        {/* Dòng mục tiêu mảnh ngăn cách bằng border-t + nút chữ Đổi */}
        <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
          <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">
            <span className="font-semibold text-foreground/90">
              {personaCfg.shortLabel}
            </span>
            <span className="mx-1.5 text-muted-foreground/60">·</span>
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

      {/* 2. THẺ ĐIỂM & QUÀ TỐI GIẢN (KHÔNG LẶP SỐ, KHÔNG VỠ CHỮ) */}
      <section className="space-y-2">
        <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Điểm &amp; Quà
        </h2>

        <div
          data-tour-id="pro-profile-streak"
          className="overflow-hidden rounded-2xl border border-border/80 bg-card dark:bg-slate-900/90"
        >
          {/* Dải nhấn xanh lục bảo tinh tế đồng bộ với Cửa hàng Điểm Ting */}
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600"
          />

          <div className="space-y-3.5 p-4">
            {/* Hàng trên: Trái = Điểm Ting (duy nhất 1 icon đồng xu), Phải = Chuỗi ngày & Khiên */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="inline-flex items-center gap-2">
                <TingCoinIcon size={22} />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-extrabold tracking-tight text-foreground tabular-nums">
                    {tingCoins.toLocaleString("vi-VN")}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    Điểm Ting
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Flame
                    className="size-3.5 shrink-0 text-muted-foreground"
                    strokeWidth={1.9}
                  />
                  <span>Chuỗi {gamification.currentStreak} ngày</span>
                </span>
                <span
                  aria-hidden="true"
                  className="h-3 w-px bg-border"
                />
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Shield
                    className="size-3.5 shrink-0 text-muted-foreground"
                    strokeWidth={1.9}
                  />
                  <span>{streakFreezes} khiên</span>
                </span>
              </div>
            </div>

            {/* Hàng dưới: 1 nút hành động chính duy nhất, rộng thoáng */}
            <Button
              type="button"
              size="lg"
              onClick={openLuckyWheel}
              className="h-10.5 w-full rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-xs hover:bg-emerald-700"
            >
              <Gift className="size-4" strokeWidth={1.9} />
              <span>Vòng quay &amp; Đổi quà</span>
            </Button>
          </div>
        </div>
      </section>

      {/* 3. DANH SÁCH TIỆN ÍCH & CÀI ĐẶT PHẲNG THỐNG NHẤT */}
      <nav
        aria-label="Tiện ích và cài đặt cá nhân"
        className="overflow-hidden rounded-2xl border border-border/80 bg-card divide-y divide-border/60 dark:bg-slate-900/90"
      >
        <button
          type="button"
          onClick={() => setReferralOpen(true)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 active:bg-muted/65 cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-400">
              <UserPlus className="size-4.5" strokeWidth={1.85} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">
                Mời bạn bè nhận Điểm Ting
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                Nhận thưởng điểm khi bạn mới tham gia
              </span>
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground/75"
            strokeWidth={1.9}
          />
        </button>

        <button
          type="button"
          onClick={() => setWeeklyOpen(true)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 active:bg-muted/65 cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300">
              <Sparkles className="size-4.5" strokeWidth={1.85} />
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
            className="size-4 shrink-0 text-muted-foreground/75"
            strokeWidth={1.9}
          />
        </button>

        <Link
          href="/settings"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40 active:bg-muted/65"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-500/10 text-slate-600 dark:bg-slate-400/10 dark:text-slate-300">
              <Settings className="size-4.5" strokeWidth={1.85} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Cài đặt &amp; Nhắc nhở
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground/75"
            strokeWidth={1.9}
          />
        </Link>

        <Link
          href="/calendar"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40 active:bg-muted/65"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300">
              <CalendarSync className="size-4.5" strokeWidth={1.85} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Đồng bộ Lịch
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground/75"
            strokeWidth={1.9}
          />
        </Link>

        <Link
          href="/pro"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40 active:bg-muted/65"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300">
              <Crown className="size-4.5" strokeWidth={1.85} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Gói TingVí Pro
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground/75"
            strokeWidth={1.9}
          />
        </Link>

        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("tingvi:start-quick-tour"))
          }
          className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 active:bg-muted/65 cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-400">
              <HelpCircle className="size-4.5" strokeWidth={1.85} />
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              Xem hướng dẫn nhanh
            </span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground/75"
            strokeWidth={1.9}
          />
        </button>

        {effectiveIsPro && (
          <button
            type="button"
            onClick={() => startTour("full_pro")}
            className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 active:bg-muted/65 cursor-pointer"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-400">
                <Compass className="size-4.5" strokeWidth={1.85} />
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                Hướng dẫn dùng Pro (A–Z)
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground/75"
              strokeWidth={1.9}
            />
          </button>
        )}

        {isAdmin && (
          <Link
            href="/admin"
            prefetch
            className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40 active:bg-muted/65"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:bg-rose-400/10 dark:text-rose-400">
                <ShieldCheck className="size-4.5" strokeWidth={1.85} />
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                Bảng điều khiển Admin
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground/75"
              strokeWidth={1.9}
            />
          </Link>
        )}
      </nav>

      {/* Đăng xuất tách gọn thành 1 hàng độc lập tránh bấm nhầm */}
      <div className="overflow-hidden rounded-2xl border border-border/80 bg-card dark:bg-slate-900/90">
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left text-rose-600 transition-colors hover:bg-rose-50/50 active:bg-rose-50/80 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/25 cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:bg-rose-400/10 dark:text-rose-400">
              {signingOut ? (
                <Loader2 className="size-4.5 animate-spin" />
              ) : (
                <LogOut className="size-4.5" strokeWidth={1.85} />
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
