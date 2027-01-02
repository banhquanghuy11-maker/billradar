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
        "tactile-chip inline-flex size-9 shrink-0 items-center justify-center border-slate-200 bg-card text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer dark:border-[#2A3E48] dark:text-[#FFC800] dark:hover:bg-[#22333D]",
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
      className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-slate-200 bg-slate-100 p-1 dark:border-[#2A3E48] dark:bg-[#162329]"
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
              "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs sm:text-sm transition-all duration-100 cursor-pointer",
              active
                ? "tactile-chip border-[#047857] bg-[#10B981] font-extrabold text-white"
                : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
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
