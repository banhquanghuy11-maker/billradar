"use client";

import * as React from "react";
import { Flame } from "lucide-react";
import { cn } from "cn";
import { isAvatarPreset } from "@/src/lib/avatar-presets";
import { TingViAvatarPresetSvg } from "./tingvi-avatar-svgs";

const FALLBACK_GRADIENTS = [
  "from-emerald-400 to-teal-500",
  "from-pink-400 to-rose-500",
  "from-amber-400 to-orange-500",
  "from-sky-400 to-blue-500",
  "from-violet-400 to-purple-500",
];

function getGradientForSeed(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % FALLBACK_GRADIENTS.length;
  }
  return FALLBACK_GRADIENTS[Math.abs(hash) % FALLBACK_GRADIENTS.length];
}

export type UserAvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
  xl: "size-20 text-2xl",
  "2xl": "size-24 text-3xl",
};

interface UserAvatarProps {
  /** Giá trị từ profiles.avatar_url (Supabase Storage URL, Google URL, hoặc preset:tingvi-*) */
  avatarUrl?: string | null;
  /** Ảnh dự phòng từ Google OAuth khi profiles.avatar_url trống hoặc lỗi tải */
  fallbackGoogleAvatar?: string | null;
  displayName: string;
  seed?: string;
  size?: UserAvatarSize;
  /** Chuỗi lửa hiện tại; khi > 0 hiển thị viền nổi bật + huy hiệu lửa nhỏ ở góc dưới */
  streakCount?: number;
  showStreakBadge?: boolean;
  className?: string;
}

/**
 * Component Avatar dùng chung toàn TingVí:
 * Hỗ trợ mượt mà 4 nguồn: Supabase Storage, Google OAuth, 6 linh vật SVG TingVí, và chữ cái đầu.
 */
export function UserAvatar({
  avatarUrl,
  fallbackGoogleAvatar,
  displayName,
  seed,
  size = "md",
  streakCount = 0,
  showStreakBadge = true,
  className,
}: UserAvatarProps) {
  const [primaryFailed, setPrimaryFailed] = React.useState(false);
  const [fallbackFailed, setFallbackFailed] = React.useState(false);

  React.useEffect(() => {
    setPrimaryFailed(false);
  }, [avatarUrl]);

  React.useEffect(() => {
    setFallbackFailed(false);
  }, [fallbackGoogleAvatar]);

  const trimmedPrimary = avatarUrl?.trim() || null;
  const trimmedFallback = fallbackGoogleAvatar?.trim() || null;

  const isPreset = isAvatarPreset(trimmedPrimary);
  const resolvedImageSrc =
    !isPreset && trimmedPrimary && !primaryFailed
      ? trimmedPrimary
      : trimmedFallback && !fallbackFailed
        ? trimmedFallback
        : null;

  const safeDisplayName =
    typeof displayName === "string" && displayName.trim().length > 0
      ? displayName.trim()
      : "Bạn";
  const initial = (safeDisplayName.charAt(0) || "T").toUpperCase();
  const gradient = getGradientForSeed(seed || safeDisplayName);
  const hasStreak = streakCount > 0;
  const showFlamePill =
    hasStreak && showStreakBadge && (size === "lg" || size === "xl" || size === "2xl");
  const showMiniFlameDot =
    hasStreak && showStreakBadge && (size === "sm" || size === "md");

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full select-none",
        SIZE_CLASSES[size],
        hasStreak
          ? "ring-3 ring-amber-400 ring-offset-2 ring-offset-background dark:ring-amber-500"
          : "ring-2 ring-white dark:ring-slate-800",
        className
      )}
    >
      <div className="size-full overflow-hidden rounded-full bg-muted">
        {isPreset && trimmedPrimary ? (
          <TingViAvatarPresetSvg preset={trimmedPrimary} />
        ) : resolvedImageSrc ? (
          // Dùng thẻ <img> gốc với object-cover và referrerPolicy để tương thích mượt mọi ảnh Supabase Storage & Google OAuth
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvedImageSrc}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => {
              if (resolvedImageSrc === trimmedPrimary) {
                setPrimaryFailed(true);
              } else {
                setFallbackFailed(true);
              }
            }}
            className="size-full object-cover"
          />
        ) : (
          <div
            className={cn(
              "flex size-full items-center justify-center bg-gradient-to-br font-black text-white",
              gradient
            )}
          >
            {initial}
          </div>
        )}
      </div>

      {/* Huy hiệu lửa chuỗi lớn cho Avatar Trang cá nhân / Thẻ hồ sơ */}
      {showFlamePill && (
        <span
          title={`Chuỗi ${streakCount} kỳ đóng đúng hạn liên tiếp`}
          className="absolute -right-1 -bottom-1 inline-flex items-center gap-0.5 rounded-full border-2 border-background bg-gradient-to-r from-amber-500 to-rose-500 px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow-sm tabular-nums"
        >
          <Flame className="size-2.5 fill-yellow-200 text-yellow-200" />
          <span>{streakCount}</span>
        </span>
      )}

      {/* Chấm lửa nhỏ tinh tế cho Avatar ở Header / Thành viên */}
      {showMiniFlameDot && (
        <span
          title={`Chuỗi ${streakCount} kỳ đóng đúng hạn`}
          className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full border border-background bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-xs"
        >
          <Flame className="size-2.5 fill-yellow-200 text-yellow-200" />
        </span>
      )}
    </div>
  );
}
