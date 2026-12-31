"use client";

import * as React from "react";

export type ThemeMode = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "tingvi_theme";

function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === "light" || val === "dark" || val === "system") {
      return val;
    }
  } catch {
    // Bỏ qua nếu bị chặn storage
  }
  return "system";
}

function getSystemPrefersDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function applyThemeToDocument(mode: ThemeMode): boolean {
  const isDark = mode === "dark" || (mode === "system" && getSystemPrefersDark());
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  }
  return isDark;
}

export function useThemeMode() {
  const [mounted, setMounted] = React.useState(false);
  const [mode, setModeState] = React.useState<ThemeMode>("system");
  const [resolvedDark, setResolvedDark] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    const initial = readStoredTheme();
    setModeState(initial);
    setResolvedDark(applyThemeToDocument(initial));

    const mediaQuery = window.matchMedia?.("(prefers-color-scheme: dark)");

    const handleSystemChange = () => {
      const current = readStoredTheme();
      if (current === "system") {
        setResolvedDark(applyThemeToDocument("system"));
      }
    };

    const handleSyncEvent = (event: Event) => {
      const custom = event as CustomEvent<ThemeMode>;
      const next = custom.detail ?? readStoredTheme();
      setModeState(next);
      setResolvedDark(applyThemeToDocument(next));
    };

    mediaQuery?.addEventListener?.("change", handleSystemChange);
    window.addEventListener("tingvi:theme-changed", handleSyncEvent);

    return () => {
      mediaQuery?.removeEventListener?.("change", handleSystemChange);
      window.removeEventListener("tingvi:theme-changed", handleSyncEvent);
    };
  }, []);

  const setTheme = React.useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    const isDark = applyThemeToDocument(nextMode);
    setResolvedDark(isDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
    } catch {
      // Bỏ qua
    }
    window.dispatchEvent(
      new CustomEvent<ThemeMode>("tingvi:theme-changed", { detail: nextMode })
    );
  }, []);

  const toggleLightDark = React.useCallback(() => {
    const next: ThemeMode = resolvedDark ? "light" : "dark";
    setTheme(next);
  }, [resolvedDark, setTheme]);

  return {
    mounted,
    mode,
    resolvedDark,
    setTheme,
    toggleLightDark,
  };
}
