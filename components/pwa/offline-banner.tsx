"use client";

import * as React from "react";
import { Wifi, WifiOff } from "lucide-react";

type NetworkBannerState = "hidden" | "offline" | "reconnected";

/**
 * Thanh cảnh báo mất mạng gọn nhẹ cho PWA.
 * Tự đồng bộ navigator.onLine, lắng nghe online/offline và báo ngắn gọn "Đã kết nối lại" khi có mạng.
 */
export function OfflineBanner() {
  const [status, setStatus] = React.useState<NetworkBannerState>("hidden");
  const wasOfflineRef = React.useRef(false);

  React.useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      wasOfflineRef.current = true;
      setStatus("offline");
    }

    const handleOffline = () => {
      if (hideTimer) clearTimeout(hideTimer);
      wasOfflineRef.current = true;
      setStatus("offline");
    };

    const handleOnline = () => {
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setStatus("reconnected");
        hideTimer = setTimeout(() => {
          setStatus("hidden");
        }, 3000);
      } else {
        setStatus("hidden");
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (status === "hidden") return null;

  if (status === "reconnected") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="sticky top-0 z-50 flex w-full items-center justify-center gap-2 bg-emerald-600 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] text-center text-xs font-extrabold text-white shadow-sm"
      >
        <Wifi className="size-3.5 shrink-0" />
        <span>Đã kết nối lại</span>
      </div>
    );
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="sticky top-0 z-50 flex w-full items-center justify-center gap-2 bg-amber-500 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] text-center text-xs font-extrabold text-slate-950 shadow-sm dark:bg-amber-600 dark:text-white"
    >
      <WifiOff className="size-3.5 shrink-0" />
      <span>Bạn đang ngoại tuyến — Một số thay đổi cần có mạng để lưu</span>
    </div>
  );
}
