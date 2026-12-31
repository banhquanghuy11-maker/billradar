"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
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
        "flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pr-3 py-0.5",
        className
      )}
    >
      <button
        type="button"
        role="tab"
        aria-selected={value === "all"}
        onClick={() => onChange("all")}
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-extrabold whitespace-nowrap transition-all select-none active:scale-[0.98] cursor-pointer",
          value === "all"
            ? "border-emerald-600 bg-emerald-500 text-white shadow-xs"
            : "border-border bg-card text-muted-foreground hover:text-foreground"
        )}
      >
        <span>Tất cả</span>
        {typeof counts?.all === "number" && (
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums",
              value === "all"
                ? "bg-white/25 text-white"
                : "bg-muted text-muted-foreground"
            )}
          >
            {counts.all}
          </span>
        )}
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={value === "personal"}
        onClick={() => onChange("personal")}
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-extrabold whitespace-nowrap transition-all select-none active:scale-[0.98] cursor-pointer",
          value === "personal"
            ? "border-sky-600 bg-sky-500 text-white shadow-xs"
            : "border-border bg-card text-muted-foreground hover:text-foreground"
        )}
      >
        <span>Cá nhân</span>
        {typeof counts?.personal === "number" && (
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums",
              value === "personal"
                ? "bg-white/25 text-white"
                : "bg-muted text-muted-foreground"
            )}
          >
            {counts.personal}
          </span>
        )}
      </button>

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
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-extrabold whitespace-nowrap transition-all select-none active:scale-[0.98] cursor-pointer",
              active
                ? "border-pink-600 bg-pink-500 text-white shadow-xs"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            <GroupIconGlyph icon={group.icon} className="size-3.5 shrink-0" />
            <span className="max-w-[120px] truncate">{group.name}</span>
            {typeof count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums",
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

      <Link
        href="/groups"
        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border-2 border-dashed border-pink-300 bg-pink-50/70 px-3 text-xs font-extrabold text-pink-700 whitespace-nowrap transition-all active:scale-[0.98] hover:bg-pink-100 dark:border-pink-800 dark:bg-pink-950/35 dark:text-pink-300"
        title="Tạo hoặc gia nhập nhóm"
      >
        <Plus className="size-3.5 shrink-0" />
        <span>Nhóm</span>
      </Link>
    </div>
  );
}
