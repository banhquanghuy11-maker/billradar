/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { cn } from "cn";

export type UserAvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
  xl: "size-20 text-2xl",
  "2xl": "size-24 text-3xl",
};

export interface UserAvatarProps {
  /** Tên người dùng để tạo chữ cái viết tắt và alt text */
  name: string;
  /** URL ảnh đại diện (VD: Google OAuth) */
  avatarUrl?: string | null;
  /** URL ảnh dự phòng (VD: ảnh Google gốc khi avatarUrl lỗi hoặc không hợp lệ) */
  fallbackUrl?: string | null;
  /** Kích thước theo preset hoặc pixel */
  size?: UserAvatarSize | number;
  className?: string;
}

/**
 * Rút chữ cái viết tắt gọn từ tên người dùng:
 * - "Quang Huy" -> "QH"
 * - "Nguyễn Quang Huy" -> "QH"
 * - "Huy" -> "H"
 */
export function getUserAvatarInitials(name: string): string {
  const cleaned = typeof name === "string" ? name.trim() : "";
  if (!cleaned) return "TV";

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = words[words.length - 2].charAt(0);
    const last = words[words.length - 1].charAt(0);
    return `${first}${last}`.toUpperCase();
  }

  return words[0].charAt(0).toUpperCase() || "TV";
}

function isValidAvatarImageUrl(url?: string | null): url is string {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("preset:")) return false;
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  );
}

/**
 * Avatar người dùng tối giản:
 * - Có avatarUrl hợp lệ -> ảnh bo tròn sắc nét, tự fallback khi ảnh lỗi.
 * - Không có ảnh -> vòng tròn chữ cái viết tắt trên nền xanh ngọc dịu (hỗ trợ Light & Dark Mode).
 */
export function UserAvatar({
  name,
  avatarUrl,
  fallbackUrl,
  size = "md",
  className,
}: UserAvatarProps) {
  const [primaryFailed, setPrimaryFailed] = React.useState(false);
  const [fallbackFailed, setFallbackFailed] = React.useState(false);

  React.useEffect(() => {
    setPrimaryFailed(false);
  }, [avatarUrl]);

  React.useEffect(() => {
    setFallbackFailed(false);
  }, [fallbackUrl]);

  const primarySrc = isValidAvatarImageUrl(avatarUrl) ? avatarUrl.trim() : null;
  const secondarySrc = isValidAvatarImageUrl(fallbackUrl)
    ? fallbackUrl.trim()
    : null;

  const resolvedSrc =
    primarySrc && !primaryFailed
      ? primarySrc
      : secondarySrc && !fallbackFailed
        ? secondarySrc
        : null;

  const safeName =
    typeof name === "string" && name.trim().length > 0 ? name.trim() : "Bạn";
  const initials = getUserAvatarInitials(safeName);

  const numericStyle =
    typeof size === "number"
      ? {
          width: size,
          height: size,
          fontSize: Math.max(10, Math.round(size * 0.36)),
        }
      : undefined;

  return (
    <div
      style={numericStyle}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none",
        "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200/90",
        "dark:bg-emerald-950/85 dark:text-emerald-200 dark:ring-emerald-800/80",
        typeof size === "string" && SIZE_CLASSES[size],
        className
      )}
    >
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={safeName}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => {
            if (resolvedSrc === primarySrc) {
              setPrimaryFailed(true);
            } else {
              setFallbackFailed(true);
            }
          }}
          className="size-full object-cover"
        />
      ) : (
        <span className="font-black leading-none tracking-tight">
          {initials}
        </span>
      )}
    </div>
  );
}
