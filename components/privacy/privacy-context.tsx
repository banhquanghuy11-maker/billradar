"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PinLockOverlay } from "./pin-lock-overlay";

const HIDE_AMOUNTS_KEY = "tingvi_hide_amounts";
const LEGACY_HIDE_KEY = "tingvi_hide_wallet_balance";
const AUTO_LOCK_MS = 5 * 60 * 1000; // Tự khóa sau 5 phút ẩn tab

function getPinHashKey(userId: string) {
  return `tingvi_pin_hash_${userId}`;
}

function getPinSessionUnlockKey(userId: string) {
  return `tingvi_pin_unlocked_${userId}`;
}

async function hashPin(userId: string, pin4: string): Promise<string> {
  const input = `${userId}:${pin4}:tingvi-pin-v1`;
  if (
    typeof window !== "undefined" &&
    window.crypto &&
    window.crypto.subtle
  ) {
    const encoded = new TextEncoder().encode(input);
    const buf = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // Fallback nhẹ cho môi trường dev không phải HTTPS
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

interface PrivacyContextValue {
  hideAmounts: boolean;
  setHideAmounts: (next: boolean) => void;
  toggleHideAmounts: () => void;
  pinEnabled: boolean;
  isLocked: boolean;
  enablePin: (pin4: string) => Promise<void>;
  disablePin: () => void;
  verifyPin: (pin4: string) => Promise<boolean>;
  unlockWithPin: (pin4: string) => Promise<boolean>;
  resetPinAndSignOut: () => Promise<void>;
}

const PrivacyContext = React.createContext<PrivacyContextValue | null>(null);

export function usePrivacy(): PrivacyContextValue {
  const ctx = React.useContext(PrivacyContext);
  if (!ctx) {
    throw new Error("usePrivacy must be used inside PrivacyProvider");
  }
  return ctx;
}

/**
 * Hook an toàn dùng cho các thẻ con (như BillCard) để tự ẩn số tiền nếu đang nằm trong PrivacyProvider.
 */
export function useOptionalPrivacy(): {
  hideAmounts: boolean;
} {
  const ctx = React.useContext(PrivacyContext);
  return { hideAmounts: ctx?.hideAmounts ?? false };
}

export function PrivacyProvider({
  userId,
  children,
}: {
  userId: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [hideAmounts, setHideAmountsState] = React.useState(false);
  const [pinEnabled, setPinEnabled] = React.useState(false);
  const [isLocked, setIsLocked] = React.useState(false);
  const hiddenAtRef = React.useRef<number | null>(null);

  // Đọc trạng thái Ẩn số tiền & Khóa PIN khi mở app
  React.useEffect(() => {
    if (!userId) return;
    try {
      const savedHide =
        window.localStorage.getItem(HIDE_AMOUNTS_KEY) ??
        window.localStorage.getItem(LEGACY_HIDE_KEY);
      if (savedHide === "1") {
        setHideAmountsState(true);
      }

      const storedHash = window.localStorage.getItem(getPinHashKey(userId));
      if (storedHash) {
        setPinEnabled(true);
        const unlockedInSession =
          window.sessionStorage.getItem(getPinSessionUnlockKey(userId)) === "1";
        setIsLocked(!unlockedInSession);
      } else {
        setPinEnabled(false);
        setIsLocked(false);
      }
    } catch {
      // Bỏ qua nếu bị chặn bộ nhớ trình duyệt
    }
  }, [userId]);

  // Tự động khóa lại nếu người dùng ẩn tab quá 5 phút
  React.useEffect(() => {
    if (!pinEnabled || !userId) return;

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current !== null) {
        const elapsed = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (elapsed >= AUTO_LOCK_MS) {
          try {
            window.sessionStorage.removeItem(getPinSessionUnlockKey(userId));
          } catch {
            // Bỏ qua
          }
          setIsLocked(true);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [pinEnabled, userId]);

  const setHideAmounts = React.useCallback((next: boolean) => {
    setHideAmountsState(next);
    try {
      const val = next ? "1" : "0";
      window.localStorage.setItem(HIDE_AMOUNTS_KEY, val);
      window.localStorage.setItem(LEGACY_HIDE_KEY, val);
    } catch {
      // Bỏ qua
    }
  }, []);

  const toggleHideAmounts = React.useCallback(() => {
    setHideAmountsState((prev) => {
      const next = !prev;
      try {
        const val = next ? "1" : "0";
        window.localStorage.setItem(HIDE_AMOUNTS_KEY, val);
        window.localStorage.setItem(LEGACY_HIDE_KEY, val);
      } catch {
        // Bỏ qua
      }
      return next;
    });
  }, []);

  const enablePin = React.useCallback(
    async (pin4: string) => {
      if (!userId || !/^\d{4}$/.test(pin4)) return;
      const digest = await hashPin(userId, pin4);
      try {
        window.localStorage.setItem(getPinHashKey(userId), digest);
        window.sessionStorage.setItem(getPinSessionUnlockKey(userId), "1");
      } catch {
        // Bỏ qua
      }
      setPinEnabled(true);
      setIsLocked(false);
    },
    [userId]
  );

  const disablePin = React.useCallback(() => {
    if (!userId) return;
    try {
      window.localStorage.removeItem(getPinHashKey(userId));
      window.sessionStorage.removeItem(getPinSessionUnlockKey(userId));
    } catch {
      // Bỏ qua
    }
    setPinEnabled(false);
    setIsLocked(false);
  }, [userId]);

  const verifyPin = React.useCallback(
    async (pin4: string): Promise<boolean> => {
      if (!userId || !/^\d{4}$/.test(pin4)) return false;
      let storedHash: string | null = null;
      try {
        storedHash = window.localStorage.getItem(getPinHashKey(userId));
      } catch {
        return false;
      }
      if (!storedHash) return false;
      const candidate = await hashPin(userId, pin4);
      return candidate === storedHash;
    },
    [userId]
  );

  const unlockWithPin = React.useCallback(
    async (pin4: string): Promise<boolean> => {
      const ok = await verifyPin(pin4);
      if (ok && userId) {
        try {
          window.sessionStorage.setItem(getPinSessionUnlockKey(userId), "1");
        } catch {
          // Bỏ qua
        }
        setIsLocked(false);
      }
      return ok;
    },
    [verifyPin, userId]
  );

  const resetPinAndSignOut = React.useCallback(async () => {
    disablePin();
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Bỏ qua
    }
    router.replace("/login");
    router.refresh();
  }, [disablePin, router]);

  const value = React.useMemo<PrivacyContextValue>(
    () => ({
      hideAmounts,
      setHideAmounts,
      toggleHideAmounts,
      pinEnabled,
      isLocked,
      enablePin,
      disablePin,
      verifyPin,
      unlockWithPin,
      resetPinAndSignOut,
    }),
    [
      hideAmounts,
      setHideAmounts,
      toggleHideAmounts,
      pinEnabled,
      isLocked,
      enablePin,
      disablePin,
      verifyPin,
      unlockWithPin,
      resetPinAndSignOut,
    ]
  );

  return (
    <PrivacyContext.Provider value={value}>
      {children}
      {pinEnabled && isLocked && (
        <PinLockOverlay
          onVerifyPin={unlockWithPin}
          onForgotPin={resetPinAndSignOut}
        />
      )}
    </PrivacyContext.Provider>
  );
}
