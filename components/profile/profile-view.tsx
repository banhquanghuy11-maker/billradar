"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarSync,
  Camera,
  ChevronRight,
  Compass,
  Crown,
  Flame,
  Gift,
  Loader2,
  LogOut,
  Pencil,
  RotateCw,
  Settings,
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
import { computePro3dProgress } from "@/src/lib/reward-shop";
import { ChibiAvatar } from "@/components/avatar/chibi-avatar";
import { TingPointBadge } from "@/components/rewards/ting-coin-badge";
import { WeeklyWrappedDialog } from "@/components/insights/weekly-wrapped-dialog";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { useMascot } from "@/components/mascot/mascot-context";
import { MascotEvolutionCard } from "@/components/mascot/mascot-evolution-card";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { ReferralCard } from "@/components/referral/referral-card";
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
import { AvatarPickerDialog } from "./avatar-picker-dialog";
import { ProfileEditDialog } from "./profile-edit-dialog";
import { UserAvatar } from "./user-avatar";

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
  const {
    tingCoins,
    streakFreezes,
    openRewardShop,
    openLuckyWheel,
    openWardrobe,
    avatarConfig,
  } = useMascot();

  const [data, setData] = React.useState<ProfilePageResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [avatarPickerOpen, setAvatarPickerOpen] = React.useState(false);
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
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-3xl" />
        <Skeleton className="h-36 w-full rounded-3xl" />
        <Skeleton className="h-56 w-full rounded-3xl" />
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <Alert variant="destructive" className="rounded-2xl border-2">
        <AlertCircle className="size-4" />
        <AlertDescription className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="min-w-0 flex-1">
            {errorMessage || "Chưa tải được Trang cá nhân, bạn thử lại nhé."}
          </span>
          <button
            type="button"
            onClick={() => void fetchProfile()}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-black text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
          >
            <RotateCw className="size-3" />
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
  const pro3d = computePro3dProgress(tingCoins);

  return (
    <div className="space-y-4 max-w-2xl">
      {/* 1. THẺ HỒ SƠ GỌN ĐẦU TRANG */}
      <section className="rounded-3xl border-2 border-border bg-card p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)] space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAvatarPickerOpen(true)}
            aria-label="Đổi ảnh đại diện"
            className="relative shrink-0 cursor-pointer"
          >
            <UserAvatar
              avatarUrl={profile.avatar_url}
              fallbackGoogleAvatar={google_avatar_url}
              displayName={displayName}
              seed={profile.id}
              size="lg"
              streakCount={gamification.currentStreak}
            />
            <span className="absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full border-2 border-card bg-emerald-500 text-white">
              <Camera className="size-3" />
            </span>
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-lg sm:text-xl font-black text-foreground">
                {displayName}
              </h1>
              <button
                type="button"
                onClick={() => setEditMode("profile")}
                aria-label="Sửa tên"
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <Pencil className="size-3.5" />
              </button>
            </div>

            <div>
              {effectiveIsPro ? (
                <Link href="/pro" className="inline-flex items-center">
                  <ProCrownBadge size="sm" />
                </Link>
              ) : (
                <Link
                  href="/pro"
                  className="inline-flex items-center gap-1 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-amber-900 hover:brightness-95 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                >
                  <Crown className="size-3 text-amber-500" />
                  <span>Nâng cấp từ {getLowestProPriceShortLabel()}</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* 1 dòng tóm tắt Đối tượng & Mục tiêu + nút Đổi 1 chạm */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-border bg-muted/35 px-3 py-2">
          <p className="truncate text-xs font-extrabold text-foreground">
            {personaCfg.emoji} {personaCfg.shortLabel} ·{" "}
            <span className="font-bold text-muted-foreground">
              {goalCfg.label}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setEditMode("persona")}
            className="shrink-0 rounded-full bg-card border border-border px-2.5 py-1 text-[11px] font-black text-emerald-600 hover:bg-muted dark:text-emerald-400 cursor-pointer"
          >
            Đổi
          </button>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border-2 border-emerald-100 bg-gradient-to-r from-emerald-50/80 to-amber-50/70 px-3 py-2 dark:border-emerald-900/60 dark:from-emerald-950/30 dark:to-amber-950/20">
          <div className="size-[72px] shrink-0">
            <ChibiAvatar config={avatarConfig} isPro={effectiveIsPro} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black text-foreground">Tủ đồ</p>
            <p className="mb-1.5 text-[10px] font-semibold text-muted-foreground">
              Chọn tóc, đồ và phụ kiện yêu thích
            </p>
            <Button
              type="button"
              size="sm"
              onClick={openWardrobe}
              className="h-8 px-3 text-[11px]"
            >
              👕 Mở Tủ đồ
            </Button>
          </div>
        </div>
      </section>

      {/* 2. KHU VỰC ĐIỂM & QUÀ GỌN SẠCH (Bé Ví · Vòng quay · Bản tin Chủ Nhật · Mời bạn) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
            Điểm &amp; Quà
          </h2>
          <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
            <TingPointBadge points={tingCoins} size="sm" /> · 🛡️ {streakFreezes} Khiên giữ chuỗi
          </span>
        </div>

        <MascotEvolutionCard
          onOpenWheel={openLuckyWheel}
          onOpenReferral={() => setReferralOpen(true)}
        />

        <section
          data-tour-id="pro-profile-streak"
          className="rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-[#FEF3C7]/85 via-card to-[#E8FBF3]/60 p-4 shadow-[0_4px_0_0_rgba(245,158,11,0.08)] space-y-3 dark:border-amber-900/70 dark:from-amber-950/35 dark:via-card dark:to-emerald-950/20"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-extrabold text-muted-foreground">
                Điểm Ting tích lũy
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <TingPointBadge
                  points={tingCoins}
                  label="Điểm Ting"
                  size="lg"
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-black text-rose-700 tabular-nums dark:bg-rose-950/70 dark:text-rose-300">
                  <Flame className="size-3.5 text-rose-500" />
                  Chuỗi ngày: {gamification.currentStreak}
                </span>
                <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
                  🛡️ {streakFreezes}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={openRewardShop}
              aria-label="Mở Cửa hàng Điểm Ting"
              className="flex size-13 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-card/90 shadow-xs active:scale-95 cursor-pointer dark:border-border"
            >
              <ChibiAvatar
                config={avatarConfig}
                isPro={effectiveIsPro}
                className="size-11"
              />
            </button>
          </div>

          {/* Thanh tiến độ tới mốc Pro 3 ngày */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="inline-flex items-center gap-1 text-foreground">
                {pro3d.canRedeem ? (
                  "Đủ xu đổi Thẻ Pro 3 ngày miễn phí!"
                ) : (
                  <>
                    Còn thiếu <TingPointBadge points={pro3d.remaining} size="sm" /> để đổi Pro
                  </>
                )}
              </span>
              <span className="inline-flex items-center gap-1">
                <TingPointBadge points={pro3d.current} size="sm" />
                <span className="text-muted-foreground">/</span>
                <TingPointBadge points={pro3d.target} size="sm" />
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-500"
                style={{ width: `${pro3d.percent}%` }}
              />
            </div>
          </div>

          {/* 4 Lối tắt gọn trong Điểm & Quà */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              size="sm"
              onClick={openLuckyWheel}
              className="w-full"
            >
              <Gift className="size-4" />
              <span>Vòng quay &amp; Đổi quà</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setWeeklyOpen(true)}
              className="w-full"
            >
              <Sparkles className="size-4 text-violet-500" />
              <span>Bản tin Chủ Nhật</span>
            </Button>
          </div>

          <button
            type="button"
            onClick={() => setReferralOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl border border-border bg-card/85 px-3 py-2 text-xs font-extrabold text-foreground hover:bg-muted/60 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <UserPlus className="size-3.5 text-rose-500" />
              <span>Mời bạn bè nhận Điểm Ting</span>
            </span>
            <ChevronRight className="size-3.5 text-muted-foreground" />
          </button>
        </section>
      </div>

      {/* 3. DANH SÁCH LỐI TẮT SẠCH KIỂU APP NGÂN HÀNG */}
      <nav
        aria-label="Lối tắt cá nhân"
        className="overflow-hidden rounded-3xl border-2 border-border bg-card divide-y divide-border/70"
      >
        <Link
          href="/settings"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-foreground hover:bg-muted/45 active:bg-muted/70"
        >
          <span className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Settings className="size-4.5" />
            </span>
            <span>Cài đặt &amp; Nhắc nhở</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>

        <Link
          href="/calendar"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-foreground hover:bg-muted/45 active:bg-muted/70"
        >
          <span className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/60 dark:text-sky-300">
              <CalendarSync className="size-4.5" />
            </span>
            <span>Đồng bộ Lịch</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>

        <Link
          href="/pro"
          prefetch
          className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-foreground hover:bg-muted/45 active:bg-muted/70"
        >
          <span className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
              <Crown className="size-4.5" />
            </span>
            <span>Gói TingVí Pro</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>

        {effectiveIsPro && (
          <button
            type="button"
            onClick={() => startTour("full_pro")}
            className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-extrabold text-emerald-700 hover:bg-emerald-50/50 active:bg-emerald-50/80 dark:text-emerald-300 dark:hover:bg-emerald-950/30 cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Compass className="size-4.5" />
              </span>
              <span>Xem lại hướng dẫn dùng Pro (A–Z)</span>
            </span>
            <ChevronRight className="size-4 text-emerald-500" />
          </button>
        )}

        {isAdmin && (
          <Link
            href="/admin"
            prefetch
            className="flex min-h-13 items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-pink-600 hover:bg-pink-50/60 dark:text-pink-400 dark:hover:bg-pink-950/30"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-pink-100 text-pink-600 dark:bg-pink-950/60 dark:text-pink-300">
                <ShieldCheck className="size-4.5" />
              </span>
              <span>Bảng điều khiển Admin</span>
            </span>
            <ChevronRight className="size-4" />
          </Link>
        )}

        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-extrabold text-rose-600 hover:bg-rose-50/60 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/30 cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
              {signingOut ? (
                <Loader2 className="size-4.5 animate-spin" />
              ) : (
                <LogOut className="size-4.5" />
              )}
            </span>
            <span>Đăng xuất</span>
          </span>
          <ChevronRight className="size-4 opacity-50" />
        </button>
      </nav>

      {/* Dialog Đổi ảnh đại diện */}
      <AvatarPickerDialog
        open={avatarPickerOpen}
        onOpenChange={setAvatarPickerOpen}
        currentAvatarUrl={profile.avatar_url}
        googleAvatarUrl={google_avatar_url}
        displayName={displayName}
        userId={profile.id}
        onAvatarChanged={(nextUrl, message) => {
          setData((prev) =>
            prev
              ? { ...prev, profile: { ...prev.profile, avatar_url: nextUrl } }
              : prev
          );
          window.dispatchEvent(
            new CustomEvent("tingvi:profile-updated", {
              detail: { avatarUrl: nextUrl },
            })
          );
          window.dispatchEvent(
            new CustomEvent("tingvi:toast", { detail: { text: message } })
          );
        }}
      />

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
        <DialogContent className="p-4 md:max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <Sparkles className="size-4.5 text-rose-500" />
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
