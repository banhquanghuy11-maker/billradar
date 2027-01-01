"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Home,
  Loader2,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import {
  isValidInviteCodeFormat,
  normalizeInviteCode,
  type GroupPreviewDTO,
} from "@/src/lib/groups";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { TingViNotFoundMascot } from "@/components/brand/tingvi-illustrations";
import { TingViLogo, TingViMascot } from "@/components/brand/tingvi-mascot";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GroupIconBadge } from "./group-icon";

interface JoinGroupCardProps {
  rawCode: string;
}

export function JoinGroupCard({ rawCode }: JoinGroupCardProps) {
  const router = useRouter();
  const code = normalizeInviteCode(rawCode);

  const [loading, setLoading] = React.useState(true);
  const [preview, setPreview] = React.useState<GroupPreviewDTO | null>(null);
  const [notFoundError, setNotFoundError] = React.useState<string | null>(null);
  const [joining, setJoining] = React.useState(false);
  const [joinError, setJoinError] = React.useState<string | null>(null);
  const [joinedGroupName, setJoinedGroupName] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    let active = true;

    async function loadPreview() {
      if (!isValidInviteCodeFormat(code)) {
        setNotFoundError(
          "Mã mời không đúng định dạng 6 ký tự hoặc đường dẫn bị thiếu."
        );
        setLoading(false);
        return;
      }

      try {
        const res = await fetch("/api/groups/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });

        if (!active) return;

        if (res.status === 401) {
          router.replace(`/login?next=${encodeURIComponent(`/join/${code}`)}`);
          return;
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          console.error("[JoinGroupCard] preview error:", data);
          setNotFoundError(
            toFriendlyErrorMessage(
              data?.error ?? { status: res.status },
              "Mã mời không tồn tại hoặc trưởng nhóm đã đổi sang mã mới rồi."
            )
          );
          return;
        }

        setPreview(data as GroupPreviewDTO);
      } catch (err) {
        console.error("[JoinGroupCard] preview network error:", err);
        if (active) {
          setNotFoundError(
            toFriendlyErrorMessage(
              err,
              "Chưa kiểm tra được mã mời, bạn thử lại nhé."
            )
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPreview();
    return () => {
      active = false;
    };
  }, [code, router]);

  async function handleJoinNow() {
    if (!preview) return;
    setJoinError(null);
    setJoining(true);
    try {
      const res = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.group) {
        console.error("[JoinGroupCard] join error:", data);
        setJoinError(
          toFriendlyErrorMessage(
            data?.error ?? { status: res.status },
            "Chưa gia nhập được nhóm lúc này, bạn thử lại nhé."
          )
        );
        return;
      }

      setJoinedGroupName(data.group.name as string);
      setTimeout(() => {
        router.replace(`/groups?open=${encodeURIComponent(data.group.id)}`);
        router.refresh();
      }, 650);
    } catch (err) {
      console.error("[JoinGroupCard] join network error:", err);
      setJoinError(
        toFriendlyErrorMessage(err, "Chưa gia nhập được nhóm lúc này, bạn thử lại nhé.")
      );
    } finally {
      setJoining(false);
    }
  }

  const isFull =
    preview !== null &&
    !preview.alreadyJoined &&
    preview.memberCount >= preview.maxMembers;

  return (
    <div className="relative flex min-h-[100dvh] w-full max-w-full flex-col items-center justify-center overflow-x-hidden bg-background px-4 py-8 pt-[calc(2rem+env(safe-area-inset-top,0px))] pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      {/* Vòng sáng pastel thương hiệu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-emerald-200/45 blur-3xl dark:bg-emerald-900/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-10 size-72 rounded-full bg-pink-200/45 blur-3xl dark:bg-pink-900/20"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/">
            <TingViLogo size="sm" />
          </Link>
          <ThemeQuickToggle />
        </div>

        <Card className="overflow-hidden border-2 border-emerald-200/90 shadow-[0_10px_0_0_rgba(16,185,129,0.12)] dark:border-emerald-900/70">
          <CardContent className="p-6 text-center">
            {loading ? (
              <div className="flex flex-col items-center gap-4 py-6">
                <Skeleton className="size-20 rounded-3xl" />
                <Skeleton className="h-6 w-48 rounded-xl" />
                <Skeleton className="h-4 w-56 rounded-lg" />
                <Skeleton className="h-12 w-full rounded-2xl" />
              </div>
            ) : notFoundError ? (
              <div className="flex flex-col items-center gap-4 py-3">
                <TingViNotFoundMascot className="h-32 w-36" />
                <div className="space-y-1.5">
                  <h1 className="text-xl font-black text-foreground">
                    Không tìm thấy lời mời này
                  </h1>
                  <p className="text-xs sm:text-sm font-semibold leading-relaxed text-muted-foreground">
                    {notFoundError}
                  </p>
                </div>
                <div className="flex w-full flex-col gap-2 pt-2 sm:flex-row">
                  <Link
                    href="/"
                    className={buttonVariants({
                      size: "lg",
                      className: "flex-1",
                    })}
                  >
                    <Home className="size-4" />
                    Về trang chủ
                  </Link>
                  <Link
                    href="/groups"
                    className={buttonVariants({
                      variant: "outline",
                      size: "lg",
                      className: "flex-1",
                    })}
                  >
                    <Users className="size-4" />
                    Nhóm của tôi
                  </Link>
                </div>
              </div>
            ) : joinedGroupName ? (
              <div className="flex flex-col items-center gap-3 py-6">
                <div className="flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <CheckCircle2 className="size-9" />
                </div>
                <h1 className="text-xl font-black text-foreground">
                  Đã gia nhập &ldquo;{joinedGroupName}&rdquo;!
                </h1>
                <p className="text-xs font-semibold text-muted-foreground">
                  Đang mở trang Nhóm chung cho bạn...
                </p>
              </div>
            ) : preview ? (
              <div className="flex flex-col items-center gap-4">
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-pink-200 bg-pink-50 px-3 py-1 text-xs font-extrabold text-pink-700 dark:border-pink-900 dark:bg-pink-950/50 dark:text-pink-300">
                  <Sparkles className="size-3.5" />
                  <span>Lời mời tham gia nhóm TingVí</span>
                </div>

                {/* Linh vật TingVí + Biểu tượng nhóm */}
                <div className="relative flex items-center justify-center pt-1">
                  <div className="flex size-24 items-center justify-center rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-pink-50 p-2 dark:border-emerald-800 dark:from-emerald-950/60 dark:to-pink-950/40">
                    <TingViMascot className="size-20" animated />
                  </div>
                  <GroupIconBadge
                    icon={preview.icon}
                    size="sm"
                    className="absolute -right-2 -bottom-2 ring-4 ring-card"
                  />
                </div>

                <div className="space-y-1.5">
                  <h1 className="text-2xl font-black tracking-tight text-foreground">
                    {preview.name}
                  </h1>
                  {preview.description && (
                    <p className="text-xs sm:text-sm font-semibold text-muted-foreground">
                      {preview.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Badge
                    variant="secondary"
                    className="rounded-full px-3 py-1 text-xs font-extrabold gap-1.5"
                  >
                    <Users className="size-3.5" />
                    {preview.memberCount} / {preview.maxMembers} thành viên
                  </Badge>
                  <Badge
                    variant="outline"
                    className="rounded-full px-3 py-1 font-mono text-xs font-black tracking-widest"
                  >
                    {code}
                  </Badge>
                </div>

                {joinError && (
                  <Alert
                    variant="destructive"
                    className="w-full rounded-2xl border-2 text-left"
                  >
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs font-bold">
                      {joinError}
                    </AlertDescription>
                  </Alert>
                )}

                {preview.alreadyJoined ? (
                  <div className="w-full space-y-2.5 pt-2">
                    <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                      Bạn đã là thành viên của nhóm này rồi!
                    </div>
                    <Link
                      href={`/groups?open=${encodeURIComponent(preview.id)}`}
                      className={buttonVariants({
                        size: "lg",
                        className: "w-full",
                      })}
                    >
                      <Users className="size-4" />
                      Mở nhóm ngay
                    </Link>
                  </div>
                ) : isFull ? (
                  <div className="w-full space-y-2.5 pt-2">
                    <div className="rounded-2xl border-2 border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                      Nhóm đã đủ tối đa {preview.maxMembers} thành viên.
                    </div>
                    <Link
                      href="/"
                      className={buttonVariants({
                        variant: "outline",
                        size: "lg",
                        className: "w-full",
                      })}
                    >
                      <Home className="size-4" />
                      Về trang chủ
                    </Link>
                  </div>
                ) : (
                  <div className="w-full space-y-2.5 pt-2">
                    <Button
                      type="button"
                      size="lg"
                      disabled={joining}
                      onClick={() => void handleJoinNow()}
                      className="w-full"
                    >
                      {joining ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <UserPlus className="size-4" />
                      )}
                      Gia nhập nhóm ngay
                    </Button>
                    <Link
                      href="/"
                      className={buttonVariants({
                        variant: "ghost",
                        size: "sm",
                        className: "w-full text-muted-foreground",
                      })}
                    >
                      Quay về màn hình chính
                    </Link>
                  </div>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
