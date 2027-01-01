"use client";

import * as React from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Flame,
  QrCode,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { getCoverThemeMeta } from "@/src/lib/avatar-presets";
import { buildVietQRUrl } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GamificationBadge } from "@/src/lib/gamification";
import { getBankShortName } from "@/src/lib/presets";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { TrophyCabinet } from "@/components/profile/trophy-cabinet";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

interface MemberProfileDTO {
  userId: string;
  isMe: boolean;
  isPro?: boolean;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  coverTheme: string;
  joinedAt: string;
  groupJoinedAt: string;
  role: "owner" | "member";
  streak: {
    current: number;
    best: number;
    onTimeCount: number;
  };
  stats: {
    onTimeCount: number;
    cancelledTrialsCount: number;
    groupsCount: number;
  };
  badges: GamificationBadge[];
  shareBankInGroups: boolean;
  bankInfo: {
    bankId: string;
    bankAccountNo: string;
    bankAccountName: string;
  } | null;
}

interface MemberProfileDialogProps {
  groupId: string | null;
  userId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatMonthYearVn(iso: string): string {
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

export function MemberProfileDialog({
  groupId,
  userId,
  open,
  onOpenChange,
}: MemberProfileDialogProps) {
  const [profile, setProfile] = React.useState<MemberProfileDTO | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [showQr, setShowQr] = React.useState(false);
  const [copiedAccount, setCopiedAccount] = React.useState(false);
  const [qrError, setQrError] = React.useState(false);

  React.useEffect(() => {
    if (!open || !groupId || !userId) return;

    let active = true;
    setLoading(true);
    setErrorMessage(null);
    setProfile(null);
    setShowQr(false);
    setCopiedAccount(false);
    setQrError(false);

    fetch(`/api/groups/${groupId}/members/${userId}/profile`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          console.error("[MemberProfileDialog] load error:", json);
          setErrorMessage(
            toFriendlyErrorMessage(
              json?.error ?? { status: res.status },
              "Chưa tải được hồ sơ thành viên, bạn thử lại nhé."
            )
          );
          return;
        }
        setProfile(json as MemberProfileDTO);
      })
      .catch((err) => {
        console.error("[MemberProfileDialog] load network error:", err);
        if (active) {
          setErrorMessage(
            toFriendlyErrorMessage(
              err,
              "Chưa tải được hồ sơ thành viên, bạn thử lại nhé."
            )
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, groupId, userId]);

  const coverMeta = getCoverThemeMeta(profile?.coverTheme);
  const bankShortName = profile?.bankInfo
    ? getBankShortName(profile.bankInfo.bankId)
    : null;

  const qrUrl =
    profile?.bankInfo && profile.bankInfo.bankId && profile.bankInfo.bankAccountNo
      ? buildVietQRUrl({
          bankBin: profile.bankInfo.bankId,
          bankAccountNo: profile.bankInfo.bankAccountNo,
          bankAccountName: profile.bankInfo.bankAccountName || profile.displayName,
          amount: 0,
          note: "Chuyen tien TingVi",
        })
      : null;

  async function handleCopyAccount() {
    if (!profile?.bankInfo?.bankAccountNo) return;
    try {
      await navigator.clipboard.writeText(profile.bankInfo.bankAccountNo);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      // Bỏ qua
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>
            Hồ sơ thành viên {profile?.displayName ?? "TingVí"}
          </DialogTitle>
          <DialogDescription>
            Thông tin công khai trong nhóm chung TingVí
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto overscroll-y-contain pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:pb-6">
          {loading ? (
            <div className="space-y-4 p-5">
              <Skeleton className="h-28 w-full rounded-2xl" />
              <div className="flex items-center gap-3">
                <Skeleton className="size-16 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-5 w-40 rounded-lg" />
                  <Skeleton className="h-4 w-56 rounded-lg" />
                </div>
              </div>
              <Skeleton className="h-36 w-full rounded-2xl" />
            </div>
          ) : errorMessage ? (
            <div className="p-5">
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            </div>
          ) : profile ? (
            <>
              {/* Ảnh bìa gradient */}
              <div
                className={cn(
                  "relative h-28 w-full overflow-hidden bg-gradient-to-br",
                  coverMeta.gradientClass
                )}
              >
                <svg
                  viewBox="0 0 500 140"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full opacity-25"
                >
                  <circle cx="70" cy="24" r="60" fill="#FFFFFF" fillOpacity="0.45" />
                  <circle cx="430" cy="110" r="72" fill="#FFFFFF" fillOpacity="0.35" />
                </svg>
              </div>

              <div className="space-y-4 px-4 sm:px-6">
                {/* Avatar đè ranh giới bìa */}
                <div className="flex items-end justify-between gap-2 -mt-11">
                  <UserAvatar
                    avatarUrl={profile.avatarUrl}
                    displayName={profile.displayName}
                    seed={profile.userId}
                    size="xl"
                    streakCount={profile.streak.current}
                    className="ring-4 ring-popover"
                  />

                  <div className="flex items-center gap-1.5 pb-1">
                    {profile.role === "owner" ? (
                      <Badge className="rounded-full bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-100 text-[11px] font-black gap-1 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                        <Crown className="size-3" />
                        Trưởng nhóm
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="rounded-full text-[11px] font-extrabold">
                        Thành viên
                      </Badge>
                    )}
                    {profile.isMe && (
                      <Badge className="rounded-full bg-emerald-500 text-white hover:bg-emerald-500 text-[11px] font-black">
                        Bạn
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Tên, Bio & ngày tham gia */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-black text-foreground">
                      {profile.displayName}
                    </h2>
                    {profile.isPro && <ProCrownBadge size="sm" />}
                  </div>
                  {profile.bio && (
                    <p className="text-xs sm:text-sm font-semibold leading-relaxed text-foreground/85">
                      {profile.bio}
                    </p>
                  )}
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
                    <Calendar className="size-3 text-primary" />
                    <span>
                      Tham gia TingVí từ {formatMonthYearVn(profile.joinedAt)}
                    </span>
                  </p>
                </div>

                {/* Hàng 3 chỉ số nổi bật */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl border-2 border-amber-200/80 bg-amber-50/60 p-2.5 text-center dark:border-amber-900/60 dark:bg-amber-950/25">
                    <p className="inline-flex items-center gap-1 text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">
                      <Flame className="size-4 fill-amber-500 text-amber-500" />
                      {profile.streak.current}
                    </p>
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Chuỗi ngày
                    </p>
                  </div>

                  <div className="rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/60 p-2.5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/25">
                    <p className="inline-flex items-center gap-1 text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      <CheckCircle2 className="size-4 text-emerald-500" />
                      {profile.stats.onTimeCount}
                    </p>
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Đóng đúng hạn
                    </p>
                  </div>

                  <div className="rounded-2xl border-2 border-sky-200/80 bg-sky-50/60 p-2.5 text-center dark:border-sky-900/60 dark:bg-sky-950/25">
                    <p className="inline-flex items-center gap-1 text-base font-black text-sky-600 dark:text-sky-400 tabular-nums">
                      <Users className="size-4 text-sky-500" />
                      {profile.stats.groupsCount}
                    </p>
                    <p className="text-[10px] font-bold text-muted-foreground">
                      Nhóm chung
                    </p>
                  </div>
                </div>

                {/* Nút xem mã VietQR (CHỈ hiện nếu thành viên bật share_bank_in_groups = true) */}
                {profile.bankInfo && qrUrl ? (
                  <div className="rounded-2xl border-2 border-pink-200 bg-pink-50/50 p-3.5 space-y-3 dark:border-pink-900/70 dark:bg-pink-950/20">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-black text-foreground">
                          Thông tin nhận VietQR
                        </p>
                        <p className="truncate text-[11px] font-bold text-muted-foreground">
                          {bankShortName} • {profile.bankInfo.bankAccountNo}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="accent"
                        size="xs"
                        onClick={() => setShowQr((prev) => !prev)}
                      >
                        <QrCode className="size-3.5" />
                        {showQr ? "Ẩn mã QR" : "Xem mã VietQR"}
                      </Button>
                    </div>

                    {showQr && (
                      <div className="space-y-2.5">
                        {/* Luôn giữ nền trắng tinh quanh mã QR kể cả Dark Mode */}
                        <div className="flex flex-col items-center rounded-2xl border-2 border-emerald-200 bg-white p-3 dark:bg-white">
                          {qrError ? (
                            <p className="py-6 text-xs font-semibold text-slate-600">
                              Không tải được ảnh VietQR.
                            </p>
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={qrUrl}
                              alt={`Mã VietQR của ${profile.displayName}`}
                              onError={() => setQrError(true)}
                              className="h-auto w-full max-w-[220px] rounded-xl object-contain"
                            />
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <p className="truncate font-black text-foreground">
                              {profile.bankInfo.bankAccountNo}
                            </p>
                            {profile.bankInfo.bankAccountName && (
                              <p className="truncate text-[11px] font-semibold text-muted-foreground">
                                {profile.bankInfo.bankAccountName}
                              </p>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => void handleCopyAccount()}
                          >
                            {copiedAccount ? (
                              <Check className="size-3 text-emerald-600" />
                            ) : (
                              <Copy className="size-3" />
                            )}
                            {copiedAccount ? "Đã copy" : "Copy STK"}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-2xl border bg-muted/30 px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">
                    <ShieldCheck className="size-4 shrink-0 text-emerald-500" />
                    <span>
                      Thành viên này đang giữ riêng tư thông tin ngân hàng cá nhân.
                    </span>
                  </div>
                )}

                {/* Tủ huy hiệu thành tích đã mở */}
                <TrophyCabinet badges={profile.badges} compact />
              </div>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
