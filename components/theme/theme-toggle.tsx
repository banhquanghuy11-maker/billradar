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
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-[#EAE4DA] border-b-3 border-b-[#DCD3C4] bg-white text-slate-700 transition-all hover:bg-[#FEF3C7] hover:border-amber-200 hover:text-amber-600 active:translate-y-0.5 active:border-b-0 cursor-pointer dark:border-[#2D354C] dark:border-b-[#151A28] dark:bg-card dark:text-amber-300 dark:hover:bg-[#242B40]",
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
      className="grid grid-cols-3 gap-2 rounded-2xl border-2 border-border bg-muted/50 p-1.5"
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
              "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 px-2 py-2 text-xs sm:text-sm font-extrabold transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
              active
                ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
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
