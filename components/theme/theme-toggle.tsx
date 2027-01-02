"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "cn";
import { useThemeMode, type ThemeMode } from "@/hooks/use-theme";

/**
 * Nút tròn gọn nổi khối chuyển nhanh Sáng / Tối ở Header.
 */
export function ThemeQuickToggle({ className }: { className?: string }) {
  const { mounted, resolvedDark, toggleLightDark } = useThemeMode();

  return (
    <button
      type="button"
      onClick={toggleLightDark}
      aria-label={
        mounted && resolvedDark
          ? "Chuyển sang chế độ Sáng"
          : "Chuyển sang chế độ Tối"
      }
      title={
        mounted && resolvedDark
          ? "Chuyển sang chế độ Sáng"
          : "Chuyển sang chế độ Tối"
      }
      className={cn(
        "inline-flex size-8.5 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-100 hover:text-slate-900 active:scale-95 cursor-pointer dark:border-white/10 dark:bg-[#131A26] dark:text-amber-300 dark:hover:bg-slate-800",
        className
      )}
    >
      {mounted && resolvedDark ? (
        <Sun className="size-4" />
      ) : (
        <Moon className="size-4" />
      )}
    </button>
  );
}

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
  { value: "system", label: "Tự động", icon: Monitor },
];

/**
 * Bộ chọn 3 chế độ Sáng / Tối / Tự động dùng trong thẻ Màu nền.
 */
export function ThemeModeSelector() {
  const { mounted, mode, setTheme } = useThemeMode();

  return (
    <div
      role="radiogroup"
      aria-label="Chọn màu nền"
      className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
    >
      {THEME_OPTIONS.map((opt) => {
        const active = mounted && mode === opt.value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(opt.value)}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs sm:text-sm transition-all active:scale-[0.98] cursor-pointer",
              active
                ? "bg-white font-semibold text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                : "font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
