"use client";

import * as React from "react";

export type InstallPlatform = "ios" | "android" | "desktop";
export type InAppBrowserType = "zalo" | "messenger" | "facebook" | null;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function detectPlatform(ua: string): InstallPlatform {
  const lower = ua.toLowerCase();
  const isIPadOS =
    typeof navigator !== "undefined" &&
    navigator.platform === "MacIntel" &&
    navigator.maxTouchPoints > 1;

  if (/iphone|ipad|ipod/.test(lower) || isIPadOS) {
    return "ios";
  }
  if (/android/.test(lower)) {
    return "android";
  }
  return "desktop";
}

function detectInAppBrowser(ua: string): InAppBrowserType {
  const lower = ua.toLowerCase();
  if (lower.includes("zalo")) return "zalo";
  if (lower.includes("fban/messenger") || lower.includes("messenger")) {
    return "messenger";
  }
  if (lower.includes("fban") || lower.includes("fbav") || lower.includes("fb_iab")) {
    return "facebook";
  }
  return null;
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mediaStandalone = window.matchMedia?.(
    "(display-mode: standalone)"
  ).matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return Boolean(mediaStandalone || iosStandalone);
}

export function usePwaInstall() {
  const [mounted, setMounted] = React.useState(false);
  const [platform, setPlatform] = React.useState<InstallPlatform>("ios");
  const [inAppBrowser, setInAppBrowser] =
    React.useState<InAppBrowserType>(null);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [justInstalled, setJustInstalled] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    const ua = navigator.userAgent || "";
    setPlatform(detectPlatform(ua));
    setInAppBrowser(detectInAppBrowser(ua));
    setIsStandalone(detectStandalone());

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setJustInstalled(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const triggerNativeInstall = React.useCallback(async () => {
    if (!deferredPrompt) return "unavailable" as const;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return choice.outcome;
    } catch {
      return "unavailable" as const;
    }
  }, [deferredPrompt]);

  return {
    mounted,
    platform,
    inAppBrowser,
    isStandalone,
    justInstalled,
    canNativeInstall: Boolean(deferredPrompt) && !isStandalone,
    triggerNativeInstall,
  };
}
