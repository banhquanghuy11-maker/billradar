"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Crown,
  Flame,
  Landmark,
  Loader2,
  Pencil,
  QrCode,
  Shield,
  ShieldCheck,
  Shirt,
  Sparkles,
  Users,
} from "lucide-react";
import { cn } from "cn";
import {
  COVER_THEMES,
  getCoverThemeMeta,
  type CoverThemeKey,
} from "@/src/lib/avatar-presets";
import type { GamificationSummary } from "@/src/lib/gamification";
import { getLowestProPriceShortLabel } from "@/src/lib/pro-plans";
import { formatProExpiryDateVn } from "@/src/lib/subscription";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { GroupIconBadge } from "@/components/groups/group-icon";
import { useMascot } from "@/components/mascot/mascot-context";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { ProMemberCard } from "@/components/pro/pro-member-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { RecapDialog } from "@/components/recap/recap-dialog";
import { StoryShareDialog } from "@/components/recap/story-share-dialog";
import { ReferralCard } from "@/components/referral/referral-card";
import { AvatarPickerDialog } from "./avatar-picker-dialog";
import { TrophyCabinet } from "./trophy-cabinet";
import { UserAvatar } from "./user-avatar";

interface ProfilePageResponse {
  profile: {
    id: string;
    full_name: string | null;
    display_name: string | null;
    resolved_display_name: string;
    bio: string | null;
    avatar_url: string | null;
    cover_theme: string;
    share_bank_in_groups: boolean;
    bank_bin: string | null;
    bank_account_no: string | null;
    bank_account_name: string | null;
    plan?: string;
    pro_expires_at?: string | null;
    is_pro?: boolean;
    streak_freezes?: number;
    created_at: string;
  };
  google_avatar_url: string | null;
  joined_at: string;
  gamification: GamificationSummary;
  groups: Array<{
    id: string;
    name: string;
    icon: string;
    role: "owner" | "member";
    member_count: number;
  }>;
}

function formatJoinedMonthYear(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "gần đây";
    const parts = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      month: "numeric",
      year: "numeric",
    }).formatToParts(d);
    const month = parts.find((p) => p.type === "month")?.value ?? "1";
    const year = parts.find((p) => p.type === "year")?.value ?? "2026";
    return `tháng ${month}/${year}`;
  } catch {
    return "gần đây";
  }
}

export function ProfileView() {
  const { isPro, isAdmin, proExpiresAt, openUpgradeModal } = usePro();
  const { tingCoins, streakFreezes, mascotAffection, openWardrobe, openQuests } =
    useMascot();
  const [data, setData] = React.useState<ProfilePageResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const [avatarPickerOpen, setAvatarPickerOpen] = React.useState(false);
  const [editOpen, setEditOpen] = React.useState(false);
  const [recapOpen, setRecapOpen] = React.useState(false);
  const [storyOpen, setStoryOpen] = React.useState(false);

  // Form chỉnh sửa hồ sơ
  const [editDisplayName, setEditDisplayName] = React.useState("");
  const [editBio, setEditBio] = React.useState("");
  const [editCoverTheme, setEditCoverTheme] =
    React.useState<CoverThemeKey>("emerald");
  const [editShareBank, setEditShareBank] = React.useState(false);
  const [savingEdit, setSavingEdit] = React.useState(false);
  const [editError, setEditError] = React.useState<string | null>(null);

  const fetchProfile = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.profile) {
        setErrorMessage(json.error || "Không thể tải Trang cá nhân.");
        return;
      }
      setData(json as ProfilePageResponse);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải Trang cá nhân.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  React.useEffect(() => {
    const handleRefresh = () => {
      void fetchProfile();
    };
    window.addEventListener("tingvi:data-updated", handleRefresh);
    return () =>
      window.removeEventListener("tingvi:data-updated", handleRefresh);
  }, [fetchProfile]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }

  function openEditSheet() {
    if (!data) return;
    setEditDisplayName(
      data.profile.display_name ||
        data.profile.full_name ||
        data.profile.resolved_display_name ||
        ""
    );
    setEditBio(data.profile.bio ?? "");
    setEditCoverTheme(
      (getCoverThemeMeta(data.profile.cover_theme).key as CoverThemeKey) ||
        "emerald"
    );
    setEditShareBank(Boolean(data.profile.share_bank_in_groups));
    setEditError(null);
    setEditOpen(true);
  }

  async function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEditError(null);

    if (editBio.trim().length > 120) {
      setEditError("Giới thiệu bản thân (Bio) tối đa 120 ký tự.");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: editDisplayName.trim() || null,
          bio: editBio.trim() || null,
          cover_theme: editCoverTheme,
          share_bank_in_groups: editShareBank,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditError(json.error || "Không thể lưu thay đổi hồ sơ.");
        return;
      }

      const nextName =
        editDisplayName.trim() ||
        data?.profile.resolved_display_name ||
        "Bạn";

      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                display_name: editDisplayName.trim() || null,
                full_name: editDisplayName.trim() || prev.profile.full_name,
                resolved_display_name: nextName,
                bio: editBio.trim() || null,
                cover_theme: editCoverTheme,
                share_bank_in_groups: editShareBank,
              },
            }
          : prev
      );

      // Đồng bộ ngay tên hiển thị trên Header
      window.dispatchEvent(
        new CustomEvent("tingvi:profile-updated", {
          detail: { displayName: nextName },
        })
      );

      setEditOpen(false);
      showToast("Đã cập nhật Trang cá nhân của bạn!");
    } catch {
      setEditError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSavingEdit(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-64 w-full rounded-3xl" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-56 w-full rounded-3xl" />
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <Alert variant="destructive" className="rounded-2xl border-2">
        <AlertCircle className="size-4" />
        <AlertDescription className="font-bold">
          {errorMessage || "Không thể tải Trang cá nhân."}
        </AlertDescription>
      </Alert>
    );
  }

  const { profile, gamification, groups, google_avatar_url, joined_at } = data;
  const effectiveIsPro = isPro || Boolean(profile.is_pro);
  const effectiveExpiresAt = proExpiresAt ?? profile.pro_expires_at ?? null;
  const displayName = profile.resolved_display_name;
  const coverMeta = getCoverThemeMeta(profile.cover_theme);
  const previewCoverMeta = getCoverThemeMeta(editCoverTheme);
  const hasBankConfig = Boolean(
    profile.bank_bin && profile.bank_account_no && profile.bank_account_name
  );

  return (
    <div className="space-y-6">
      {toastMessage && (
        <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
          <AlertDescription className="font-bold">
            {toastMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* 1. THẺ HERO HỒ SƠ (COVER + AVATAR + BIO + NÚT CHỈNH SỬA) */}
      <Card className="overflow-hidden border-2 p-0">
        {/* Ảnh bìa gradient + họa tiết hình học/tia sáng SVG mờ tinh tế */}
        <div
          className={cn(
            "relative h-32 sm:h-40 w-full overflow-hidden bg-gradient-to-br",
            coverMeta.gradientClass
          )}
        >
          <svg
            viewBox="0 0 600 180"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full opacity-25"
          >
            <circle cx="90" cy="30" r="78" fill="#FFFFFF" fillOpacity="0.45" />
            <circle cx="520" cy="145" r="95" fill="#FFFFFF" fillOpacity="0.35" />
            <path
              d="M250 18L260 44L286 54L260 64L250 90L240 64L214 54L240 44L250 18Z"
              fill="#FFFFFF"
              fillOpacity="0.65"
            />
            <path
              d="M445 25L451 40L466 46L451 52L445 67L439 52L424 46L439 40L445 25Z"
              fill="#FFFFFF"
              fillOpacity="0.55"
            />
            <path
              d="M0 155Q150 110 300 145T600 130V180H0Z"
              fill="#FFFFFF"
              fillOpacity="0.22"
            />
          </svg>
        </div>

        <CardContent className="relative px-4 pt-0 pb-5 sm:px-6 sm:pb-6">
          {/* Hàng Avatar đè ranh giới bìa + Nút Chỉnh sửa hồ sơ */}
          <div className="flex flex-wrap items-end justify-between gap-3 -mt-12 sm:-mt-14 mb-3">
            <div className="relative">
              <UserAvatar
                avatarUrl={profile.avatar_url}
                fallbackGoogleAvatar={google_avatar_url}
                displayName={displayName}
                seed={profile.id}
                size="2xl"
                streakCount={gamification.currentStreak}
                className="ring-4 ring-card"
              />

              {/* Nút icon máy ảnh nhỏ ở góc mở nhanh Đổi ảnh đại diện */}
              <button
                type="button"
                onClick={() => setAvatarPickerOpen(true)}
                aria-label="Đổi ảnh đại diện"
                title="Đổi ảnh đại diện"
                className="absolute -right-1 top-0 flex size-9 items-center justify-center rounded-full border-2 border-card bg-emerald-500 text-white shadow-md transition-transform hover:scale-105 active:scale-95 cursor-pointer"
              >
                <Camera className="size-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => setStoryOpen(true)}
              >
                <Camera className="size-3.5" />
                Tạo ảnh khoe
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (!effectiveIsPro) {
                    openUpgradeModal("recap_csv");
                    return;
                  }
                  setRecapOpen(true);
                }}
              >
                <Sparkles className="size-3.5" />
                Tổng kết tháng
                {!effectiveIsPro && <ProCrownBadge size="xs" />}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAvatarPickerOpen(true)}
                className="hidden sm:inline-flex"
              >
                <Camera className="size-3.5" />
                Đổi ảnh
              </Button>
              <Button type="button" size="sm" onClick={openEditSheet}>
                <Pencil className="size-3.5" />
                Chỉnh sửa hồ sơ
              </Button>
            </div>
          </div>

          {/* Tên hiển thị, Huy hiệu PRO, Bio & Ngày tham gia */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                {displayName}
              </h1>
              {effectiveIsPro ? (
                <Link
                  href="/pro"
                  className="inline-flex items-center gap-1 cursor-pointer"
                  title="Xem Thẻ thành viên TingVí Pro"
                >
                  <ProCrownBadge size="sm" />
                </Link>
              ) : (
                <Link
                  href="/pro"
                  className="inline-flex items-center gap-1 rounded-full border-2 border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-black text-amber-800 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  <Crown className="size-3 text-amber-500" />
                  Lên Pro · Chỉ từ {getLowestProPriceShortLabel()}
                </Link>
              )}
              {profile.share_bank_in_groups && (
                <Badge className="rounded-full bg-pink-100 text-pink-700 border border-pink-200 hover:bg-pink-100 text-[11px] font-extrabold gap-1 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800">
                  <QrCode className="size-3" />
                  Đang chia sẻ VietQR trong nhóm
                </Badge>
              )}
            </div>

            {profile.bio ? (
              <p className="max-w-xl text-sm font-semibold leading-relaxed text-foreground/85">
                {profile.bio}
              </p>
            ) : (
              <p className="text-xs font-semibold text-muted-foreground italic">
                Chưa có dòng giới thiệu — bấm &ldquo;Chỉnh sửa hồ sơ&rdquo; để viết vài chữ về bạn nhé!
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-primary" />
                Tham gia TingVí từ {formatJoinedMonthYear(joined_at)}
              </span>
              {effectiveIsPro && (
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <Crown className="size-3.5 text-amber-500" />
                  {isAdmin
                    ? "TingVí Pro (Quản trị viên)"
                    : `TingVí Pro đến ${formatProExpiryDateVn(effectiveExpiresAt)}`}
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 1.4. THẺ THÀNH VIÊN PRO VIP (NẾU ĐÃ LÀ PRO) */}
      {effectiveIsPro && (
        <ProMemberCard
          compact
          displayName={displayName}
          proExpiresAt={effectiveExpiresAt}
          isAdmin={isAdmin}
        />
      )}

      {/* 1.5. SÂN KHẤU BÉ VÍ CHIBI + ĐIỂM THÂN THIẾT + NHIỆM VỤ */}
      <Card className="border-rose-200/90 bg-gradient-to-r from-[#FFE4EC]/80 via-card to-[#FEF3C7]/60 dark:border-rose-900/60 dark:from-rose-950/35 dark:via-card dark:to-amber-950/20">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <TingViMascot variant="happy" animated className="size-16 shrink-0" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-sm sm:text-base font-black text-foreground">
                  Tủ đồ Bé Ví
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-black text-amber-900 tabular-nums dark:bg-amber-950/80 dark:text-amber-200">
                  🪙 {tingCoins} Xu
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE4EC] px-2 py-0.5 text-[11px] font-black text-rose-700 tabular-nums dark:bg-rose-950/80 dark:text-rose-200">
                  ❤️ {mascotAffection} thân thiết
                </span>
              </div>
              <p className="truncate text-xs font-bold text-muted-foreground">
                Đổi mũ, kính, phụ kiện &amp; nhận quà nhiệm vụ mỗi ngày
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={openQuests}
              className="flex-1 sm:flex-none"
            >
              <Sparkles className="size-3.5 text-amber-500" />
              <span>Nhiệm vụ</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={openWardrobe}
              className="flex-1 sm:flex-none"
            >
              <Shirt className="size-4" />
              <span>Phối đồ</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 1.6. THẺ MỜI BẠN BÈ CÙNG NUÔI BÉ VÍ */}
      <ReferralCard />

      {/* 2. HÀNG 4 CHỈ SỐ CÁ NHÂN NỔI BẬT (2x2 Mobile, 4 cột Desktop) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="border-amber-200 bg-gradient-to-br from-amber-50/75 via-card to-card dark:border-amber-900/60 dark:from-amber-950/30">
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-700 dark:text-amber-300">
                <Flame className="size-4 fill-amber-500 text-amber-500 shrink-0" />
                <span>Chuỗi lửa</span>
              </div>
              <button
                type="button"
                onClick={openWardrobe}
                title="Mua thêm Khiên giữ chuỗi trong Tủ đồ Bé Ví"
                className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-black text-sky-800 tabular-nums active:scale-95 cursor-pointer dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200"
              >
                <Shield className="size-3 text-sky-500" />
                <span>{streakFreezes ?? profile.streak_freezes ?? 1} khiên</span>
              </button>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
              {gamification.currentStreak}
              <span className="ml-1 text-xs font-extrabold text-muted-foreground">
                kỳ
              </span>
            </p>
            <p className="text-[11px] font-bold text-muted-foreground leading-snug">
              Tự bảo vệ chuỗi lửa nếu lỡ quên 1 ngày
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/75 via-card to-card dark:border-emerald-900/60 dark:from-emerald-950/30">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
              <span>Đóng đúng hạn</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
              {gamification.onTimeCount}
              <span className="ml-1 text-xs font-extrabold text-muted-foreground">
                kỳ
              </span>
            </p>
            <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
              Tổng đã đóng: {gamification.totalPaidCount} lần
            </p>
          </CardContent>
        </Card>

        <Card className="border-rose-200 bg-gradient-to-br from-rose-50/75 via-card to-card dark:border-rose-900/60 dark:from-rose-950/30">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-700 dark:text-rose-300">
              <ShieldCheck className="size-4 text-rose-500 shrink-0" />
              <span>Dùng thử đã hủy</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
              {gamification.cancelledTrialsCount}
              <span className="ml-1 text-xs font-extrabold text-muted-foreground">
                gói
              </span>
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              Không bị trừ tiền oan
            </p>
          </CardContent>
        </Card>

        <Card className="border-sky-200 bg-gradient-to-br from-sky-50/75 via-card to-card dark:border-sky-900/60 dark:from-sky-950/30">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-700 dark:text-sky-300">
              <Users className="size-4 text-sky-500 shrink-0" />
              <span>Nhóm chung</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
              {gamification.groupsCount}
              <span className="ml-1 text-xs font-extrabold text-muted-foreground">
                nhóm
              </span>
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              Đang cùng chia sẻ lịch
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3. TỦ HUY HIỆU THÀNH TÍCH (6 HUY HIỆU) */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <TrophyCabinet badges={gamification.badges} />
        </CardContent>
      </Card>

      {/* 4. KHU VỰC NHÓM CHUNG CỦA TÔI */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <Users className="size-5 text-pink-500" />
            <span>Nhóm chung của tôi ({groups.length})</span>
          </CardTitle>
          <Link
            href="/groups"
            className={buttonVariants({ variant: "outline", size: "xs" })}
          >
            Quản lý nhóm
          </Link>
        </CardHeader>
        <CardContent>
          {groups.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-2xl border-2 border-dashed py-6 px-4 text-center">
              <p className="text-xs sm:text-sm font-bold text-muted-foreground">
                Bạn chưa tham gia nhóm chung nào. Rủ bạn bè chia tiền phòng trọ hoặc gói Netflix nhé!
              </p>
              <Link
                href="/groups"
                className={buttonVariants({ variant: "accent", size: "sm" })}
              >
                <Users className="size-3.5" />
                Tạo hoặc gia nhập nhóm
              </Link>
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {groups.map((g) => (
                <Link
                  key={g.id}
                  href={`/groups?open=${encodeURIComponent(g.id)}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border-2 bg-muted/20 p-3 transition-all hover:border-emerald-300 hover:bg-muted/40 dark:hover:border-emerald-800"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <GroupIconBadge icon={g.icon} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-foreground">
                        {g.name}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        {g.role === "owner" ? (
                          <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                            <Crown className="size-3" />
                            Trưởng nhóm
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Thành viên
                          </span>
                        )}
                        <span className="text-muted-foreground/60">•</span>
                        <span className="text-muted-foreground tabular-nums">
                          {g.member_count} thành viên
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* THẺ TỔNG KẾT THÁNG (TINGVÍ RECAP) & ẢNH KHOE STORY 9:16 */}
      <RecapDialog open={recapOpen} onOpenChange={setRecapOpen} />
      <StoryShareDialog open={storyOpen} onOpenChange={setStoryOpen} />

      {/* BOTTOM SHEET / MODAL ĐỔI ẢNH ĐẠI DIỆN */}
      <AvatarPickerDialog
        open={avatarPickerOpen}
        onOpenChange={setAvatarPickerOpen}
        currentAvatarUrl={profile.avatar_url}
        googleAvatarUrl={google_avatar_url}
        displayName={displayName}
        userId={profile.id}
        onAvatarChanged={(nextUrl, msg) => {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  profile: {
                    ...prev.profile,
                    avatar_url: nextUrl,
                  },
                }
              : prev
          );
          window.dispatchEvent(
            new CustomEvent("tingvi:profile-updated", {
              detail: { avatarUrl: nextUrl },
            })
          );
          showToast(msg);
        }}
      />

      {/* BOTTOM SHEET / MODAL CHỈNH SỬA HỒ SƠ */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
          <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
            <DialogHeader>
              <DialogTitle className="text-lg font-black">
                Chỉnh sửa hồ sơ
              </DialogTitle>
              <DialogDescription className="text-xs font-semibold">
                Tùy chỉnh tên hiển thị, bio, màu ảnh bìa và quyền chia sẻ VietQR trong nhóm chung.
              </DialogDescription>
            </DialogHeader>
          </div>

          <form onSubmit={handleSaveEdit} className="flex flex-1 flex-col min-h-0">
            <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 py-2 md:px-6">
              {editError && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-bold">
                    {editError}
                  </AlertDescription>
                </Alert>
              )}

              {/* Xem trước màu ảnh bìa trực tiếp */}
              <div className="space-y-2">
                <Label className="text-xs font-extrabold">Màu ảnh bìa</Label>
                <div
                  className={cn(
                    "flex h-16 w-full items-center justify-between rounded-2xl bg-gradient-to-r px-4 text-white shadow-inner",
                    previewCoverMeta.gradientClass
                  )}
                >
                  <span className="text-sm font-black drop-shadow-xs">
                    {editDisplayName.trim() || displayName}
                  </span>
                  <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-extrabold backdrop-blur-xs">
                    {previewCoverMeta.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {COVER_THEMES.map((theme) => {
                    const selected = editCoverTheme === theme.key;
                    return (
                      <button
                        key={theme.key}
                        type="button"
                        onClick={() => setEditCoverTheme(theme.key)}
                        title={theme.label}
                        aria-label={`Chọn màu bìa ${theme.label}`}
                        className={cn(
                          "relative flex size-10 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 cursor-pointer",
                          theme.swatchClass,
                          selected
                            ? "border-foreground ring-2 ring-primary ring-offset-2 ring-offset-background scale-105"
                            : "border-white/70 dark:border-slate-700"
                        )}
                      >
                        {selected && (
                          <Check className="size-5 text-white stroke-[3]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tên hiển thị */}
              <div className="space-y-1.5">
                <Label
                  htmlFor="edit-profile-display-name"
                  className="text-xs font-extrabold"
                >
                  Tên hiển thị
                </Label>
                <Input
                  id="edit-profile-display-name"
                  maxLength={60}
                  placeholder="VD: Minh Anh"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  disabled={savingEdit}
                />
              </div>

              {/* Bio kèm bộ đếm ký tự .../120 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="edit-profile-bio"
                    className="text-xs font-extrabold"
                  >
                    Giới thiệu ngắn (Bio)
                  </Label>
                  <span
                    className={cn(
                      "text-[11px] font-bold tabular-nums",
                      editBio.length > 120
                        ? "text-destructive"
                        : "text-muted-foreground"
                    )}
                  >
                    {editBio.length} / 120
                  </span>
                </div>
                <Textarea
                  id="edit-profile-bio"
                  rows={3}
                  maxLength={120}
                  placeholder="VD: Đóng tiền phòng đúng hẹn, không bao giờ quên hủy gói dùng thử ✨"
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  disabled={savingEdit}
                  className="resize-none text-base md:text-sm"
                />
              </div>

              {/* Công tắc riêng tư chia sẻ VietQR trong nhóm */}
              <div className="rounded-2xl border-2 bg-muted/25 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="edit-share-bank"
                      className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold"
                    >
                      <Landmark className="size-4 text-pink-500 shrink-0" />
                      Cho thành viên cùng nhóm xem mã VietQR ngân hàng của tôi
                    </Label>
                    <p className="text-[11px] font-medium text-muted-foreground leading-relaxed">
                      Chỉ thành viên ở chung nhóm với bạn mới nhìn thấy nút xem mã VietQR trên thẻ hồ sơ của bạn để tiện chuyển khoản chia bill.
                    </p>
                  </div>
                  <Switch
                    id="edit-share-bank"
                    checked={editShareBank}
                    onCheckedChange={(checked) => setEditShareBank(checked)}
                    disabled={savingEdit}
                  />
                </div>

                {editShareBank && !hasBankConfig && (
                  <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    Bạn chưa cấu hình số tài khoản ngân hàng. Hãy vào{" "}
                    <Link
                      href="/settings"
                      className="underline font-extrabold"
                      onClick={() => setEditOpen(false)}
                    >
                      Cài đặt
                    </Link>{" "}
                    để điền tài khoản VietQR nhé!
                  </p>
                )}
              </div>
            </div>

            <div className="sticky bottom-0 z-10 flex gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
              <Button
                type="button"
                variant="outline"
                disabled={savingEdit}
                onClick={() => setEditOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={savingEdit || editBio.length > 120}
                className="flex-1"
              >
                {savingEdit && <Loader2 className="size-4 animate-spin" />}
                Lưu hồ sơ
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
