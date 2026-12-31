"use client";

import * as React from "react";
import {
  Heart,
  Home,
  Plane,
  Sparkles,
  Tv,
  Users,
  Utensils,
} from "lucide-react";
import { cn } from "cn";
import { getGroupIconOption, type GroupIconKey } from "@/src/lib/groups";
import { UserAvatar } from "@/components/profile/user-avatar";

const ICON_COMPONENTS: Record<
  GroupIconKey,
  React.ComponentType<{ className?: string }>
> = {
  home: Home,
  heart: Heart,
  tv: Tv,
  plane: Plane,
  users: Users,
  utensils: Utensils,
  sparkles: Sparkles,
};

export function GroupIconGlyph({
  icon,
  className,
}: {
  icon?: string | null;
  className?: string;
}) {
  const opt = getGroupIconOption(icon);
  const Icon = ICON_COMPONENTS[opt.key] ?? Users;
  return <Icon className={className} />;
}

export function GroupIconBadge({
  icon,
  size = "md",
  className,
}: {
  icon?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const opt = getGroupIconOption(icon);
  const sizeClass =
    size === "sm"
      ? "size-10 rounded-xl"
      : size === "lg"
        ? "size-16 rounded-3xl"
        : "size-12 rounded-2xl";
  const iconClass =
    size === "sm" ? "size-5" : size === "lg" ? "size-8" : "size-6";

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center shadow-xs",
        opt.bgClass,
        sizeClass,
        className
      )}
    >
      <GroupIconGlyph icon={opt.key} className={iconClass} />
    </div>
  );
}

/**
 * Avatar thành viên trong Nhóm chung & hàng tiến độ đóng tiền — đồng bộ hoàn toàn qua UserAvatar
 * (hỗ trợ ảnh Supabase Storage, Google OAuth, 6 linh vật TingVí và chữ cái đầu).
 */
export function GroupMemberAvatar({
  userId,
  fullName,
  avatarUrl,
  size = "md",
  streakCount = 0,
  className,
}: {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  size?: "xs" | "sm" | "md";
  streakCount?: number;
  className?: string;
}) {
  return (
    <UserAvatar
      avatarUrl={avatarUrl}
      displayName={fullName}
      seed={userId}
      size={size}
      streakCount={streakCount}
      showStreakBadge={size !== "xs"}
      className={className}
    />
  );
}
