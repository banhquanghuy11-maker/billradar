"use client";

import * as React from "react";
import Link from "next/link";
import { Layers, Plus, User } from "lucide-react";
import { cn } from "cn";
import type { GroupDTO } from "@/src/lib/groups";
import { GroupIconGlyph } from "@/components/groups/group-icon";

export type SpaceFilter = "all" | "personal" | `group:${string}`;

export function makeGroupSpaceFilter(groupId: string): SpaceFilter {
  return `group:${groupId}`;
}

export function getGroupIdFromSpace(space: SpaceFilter): string | null {
  if (space.startsWith("group:")) {
    return space.slice("group:".length) || null;
  }
  return null;
}

export function matchesSpaceFilter(
  item: { group_id: string | null },
  space: SpaceFilter
): boolean {
  if (space === "all") return true;
  if (space === "personal") return !item.group_id;
  const groupId = getGroupIdFromSpace(space);
  return groupId !== null && item.group_id === groupId;
}

interface SpaceTabsProps {
  value: SpaceFilter;
  onChange: (value: SpaceFilter) => void;
  groups?: GroupDTO[];
  counts?: Record<string, number>;
  className?: string;
}

export function SpaceTabs({
  value,
  onChange,
  groups = [],
  counts,
  className,
}: SpaceTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Không gian quản lý"
      className={cn(
        "flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl border-2 border-border bg-white/95 p-1.5 shadow-xs dark:bg-card",
        className
      )}
    >
      {/* Tab 1: Tất cả */}
      <button
        type="button"
        role="tab"
        aria-selected={value === "all"}
        onClick={() => onChange("all")}
        className={cn(
          "inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-b-2 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all select-none active:scale-[0.98] active:translate-y-0.5 sm:min-h-11 sm:border-b-4 sm:px-3.5 sm:py-2 sm:text-sm cursor-pointer",
          value === "all"
            ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white shadow-xs"
            : "border-transparent border-b-transparent bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
        )}
      >
        <Layers className="size-4 shrink-0" />
        <span>Tất cả</span>
        {typeof counts?.all === "number" && (
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[11px] font-extrabold leading-none tabular-nums",
              value === "all"
                ? "bg-white/25 text-white"
                : "bg-muted text-muted-foreground"
            )}
          >
            {counts.all}
          </span>
        )}
      </button>

      {/* Tab 2: Cá nhân */}
      <button
        type="button"
        role="tab"
        aria-selected={value === "personal"}
        onClick={() => onChange("personal")}
        className={cn(
          "inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-b-2 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all select-none active:scale-[0.98] active:translate-y-0.5 sm:min-h-11 sm:border-b-4 sm:px-3.5 sm:py-2 sm:text-sm cursor-pointer",
          value === "personal"
            ? "border-sky-600 border-b-sky-700 bg-sky-500 text-white shadow-xs"
            : "border-transparent border-b-transparent bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
        )}
      >
        <User className="size-4 shrink-0" />
        <span>Cá nhân</span>
        {typeof counts?.personal === "number" && (
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[11px] font-extrabold leading-none tabular-nums",
              value === "personal"
                ? "bg-white/25 text-white"
                : "bg-muted text-muted-foreground"
            )}
          >
            {counts.personal}
          </span>
        )}
      </button>

      {/* Các tab cho từng Nhóm chung người dùng đang tham gia */}
      {groups.map((group) => {
        const filterKey = makeGroupSpaceFilter(group.id);
        const active = value === filterKey;
        const count = counts?.[filterKey];

        return (
          <button
            key={group.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(filterKey)}
            className={cn(
              "inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-b-2 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all select-none active:scale-[0.98] active:translate-y-0.5 sm:min-h-11 sm:border-b-4 sm:px-3.5 sm:py-2 sm:text-sm cursor-pointer",
              active
                ? "border-pink-600 border-b-pink-700 bg-pink-500 text-white shadow-xs"
                : "border-transparent border-b-transparent bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            )}
          >
            <GroupIconGlyph icon={group.icon} className="size-4 shrink-0" />
            <span className="max-w-[130px] truncate">{group.name}</span>
            {typeof count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-extrabold leading-none tabular-nums",
                  active
                    ? "bg-white/25 text-white"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}

      {/* Nút chip "+ Nhóm" ở cuối dải tab để mở nhanh tạo / gia nhập nhóm */}
      <Link
        href="/groups"
        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl border-2 border-dashed border-pink-300 bg-pink-50/70 px-3 py-1 text-xs font-extrabold text-pink-700 whitespace-nowrap transition-all hover:bg-pink-100 active:scale-[0.98] dark:border-pink-800 dark:bg-pink-950/35 dark:text-pink-300 dark:hover:bg-pink-950/60"
        title="Tạo mới hoặc nhập mã gia nhập Nhóm chung"
      >
        <Plus className="size-3.5 shrink-0" />
        <span>Nhóm</span>
      </Link>
    </div>
  );
}
