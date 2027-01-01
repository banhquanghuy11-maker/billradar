"use client";

import * as React from "react";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import {
  playCoinTing,
  playShopChime,
  setSoundEnabledLocal,
} from "@/src/lib/chibi-sound";
import {
  getMascotItem,
  type MascotEquipped,
  type MascotSlot,
} from "@/src/lib/mascot-items";

export interface CoinToastPayload {
  granted: number;
  ting_coins?: number;
  label?: string;
}

/**
 * Phát thông báo nổi nhận Xu toàn app ("🪙 +10 Xu cho Bé Ví!") + phát tiếng xu leng keng.
 */
export function notifyCoinReward(payload: CoinToastPayload | null | undefined) {
  if (typeof window === "undefined" || !payload || payload.granted <= 0) return;
  window.dispatchEvent(
    new CustomEvent("tingvi:coin-reward", { detail: payload })
  );
}

interface MascotContextValue {
  tingCoins: number;
  dailyCoinEarned: number;
  equipped: MascotEquipped;
  inventory: string[];
  soundEnabled: boolean;
  wardrobeOpen: boolean;
  setWardrobeOpen: (open: boolean) => void;
  openWardrobe: () => void;
  refreshMascot: () => Promise<void>;
  equipItem: (slot: MascotSlot, itemKey: string | null) => Promise<void>;
  buyItem: (
    itemKey: string
  ) => Promise<{ ok: boolean; error?: string; message?: string }>;
  toggleSound: (nextEnabled: boolean) => Promise<void>;
}

const MascotContext = React.createContext<MascotContextValue | null>(null);

export function useMascot(): MascotContextValue {
  const ctx = React.useContext(MascotContext);
  if (!ctx) {
    throw new Error("useMascot must be used inside MascotProvider");
  }
  return ctx;
}

/**
 * Hook an toàn cho phép TingViMascot tự đọc bộ đồ đang mặc ngay cả khi render ngoài Dashboard.
 */
export function useOptionalMascotEquipped(): MascotEquipped | null {
  const ctx = React.useContext(MascotContext);
  return ctx ? ctx.equipped : null;
}

interface MascotProviderProps {
  userId: string;
  initialCoins?: number;
  initialEquipped?: MascotEquipped;
  initialInventory?: string[];
  initialSoundEnabled?: boolean;
  children: React.ReactNode;
}

export function MascotProvider({
  userId,
  initialCoins = 50,
  initialEquipped,
  initialInventory = [],
  initialSoundEnabled = true,
  children,
}: MascotProviderProps) {
  const [tingCoins, setTingCoins] = React.useState(initialCoins);
  const [dailyCoinEarned, setDailyCoinEarned] = React.useState(0);
  const [equipped, setEquipped] = React.useState<MascotEquipped>(
    initialEquipped ?? { hat: null, eyewear: null, accessory: null }
  );
  const [inventory, setInventory] = React.useState<string[]>(initialInventory);
  const [soundEnabled, setSoundEnabled] = React.useState(initialSoundEnabled);
  const [wardrobeOpen, setWardrobeOpen] = React.useState(false);

  // Floating coin reward toast
  const [coinToast, setCoinToast] = React.useState<{
    id: number;
    text: string;
  } | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  const showCoinToast = React.useCallback((granted: number, label?: string) => {
    if (granted <= 0) return;
    playCoinTing();
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setCoinToast({
      id: Date.now(),
      text: label || `+${granted} Xu cho Bé Ví!`,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setCoinToast(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  React.useEffect(() => {
    setSoundEnabledLocal(soundEnabled);
  }, [soundEnabled]);

  const refreshMascot = React.useCallback(async () => {
    try {
      const res = await fetch("/api/mascot", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (typeof json.ting_coins === "number") setTingCoins(json.ting_coins);
      if (typeof json.daily_coin_earned === "number") {
        setDailyCoinEarned(json.daily_coin_earned);
      }
      if (json.equipped) setEquipped(json.equipped as MascotEquipped);
      if (Array.isArray(json.inventory)) {
        setInventory(json.inventory as string[]);
      }
      if (typeof json.sound_enabled === "boolean") {
        setSoundEnabled(json.sound_enabled);
        setSoundEnabledLocal(json.sound_enabled);
      }
    } catch {
      // Bỏ qua lỗi mạng nền
    }
  }, []);

  // Điểm danh nhận +5 Xu lần đầu mở app trong ngày
  React.useEffect(() => {
    if (!userId) return;
    const today = getTodayInHoChiMinh();
    const storageKey = `tingvi_checkin_${userId}_${today}`;
    let alreadyChecked = false;
    try {
      alreadyChecked = window.sessionStorage.getItem(storageKey) === "1";
    } catch {
      // Bỏ qua
    }

    if (alreadyChecked) {
      void refreshMascot();
      return;
    }

    let active = true;
    fetch("/api/mascot/checkin", { method: "POST" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        try {
          window.sessionStorage.setItem(storageKey, "1");
        } catch {
          // Bỏ qua
        }
        if (typeof json.ting_coins === "number") setTingCoins(json.ting_coins);
        if (typeof json.daily_coin_earned === "number") {
          setDailyCoinEarned(json.daily_coin_earned);
        }
        if (json.equipped) setEquipped(json.equipped as MascotEquipped);
        if (Array.isArray(json.inventory)) {
          setInventory(json.inventory as string[]);
        }
        if (typeof json.sound_enabled === "boolean") {
          setSoundEnabled(json.sound_enabled);
          setSoundEnabledLocal(json.sound_enabled);
        }
        const granted = Number(json.coin_reward?.granted ?? 0);
        if (granted > 0) {
          showCoinToast(granted, `+${granted} Xu điểm danh hôm nay!`);
        }
      })
      .catch(() => {
        // Không làm gián đoạn tải trang
      });

    return () => {
      active = false;
    };
  }, [userId, refreshMascot, showCoinToast]);

  // Lắng nghe sự kiện nhận Xu và mở Tủ đồ từ toàn bộ app
  React.useEffect(() => {
    const onCoinReward = (event: Event) => {
      const custom = event as CustomEvent<CoinToastPayload>;
      const detail = custom.detail;
      if (!detail || detail.granted <= 0) return;
      if (typeof detail.ting_coins === "number") {
        setTingCoins(detail.ting_coins);
      } else {
        setTingCoins((c) => c + detail.granted);
      }
      showCoinToast(detail.granted, detail.label);
    };

    const onOpenWardrobe = () => setWardrobeOpen(true);

    window.addEventListener("tingvi:coin-reward", onCoinReward);
    window.addEventListener("tingvi:open-wardrobe", onOpenWardrobe);
    return () => {
      window.removeEventListener("tingvi:coin-reward", onCoinReward);
      window.removeEventListener("tingvi:open-wardrobe", onOpenWardrobe);
    };
  }, [showCoinToast]);

  // Mặc / tháo đồ với Optimistic UI 0ms
  const equipItem = React.useCallback(
    async (slot: MascotSlot, itemKey: string | null) => {
      const previous = equipped;
      setEquipped((prev) => ({ ...prev, [slot]: itemKey }));
      playShopChime();

      try {
        const res = await fetch("/api/mascot/equip", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slot, item_key: itemKey }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setEquipped(previous);
          return;
        }
        if (json.equipped) {
          setEquipped(json.equipped as MascotEquipped);
        }
      } catch {
        setEquipped(previous);
      }
    },
    [equipped]
  );

  // Mua phụ kiện an toàn trên server rồi mặc ngay
  const buyItem = React.useCallback(async (itemKey: string) => {
    try {
      const res = await fetch("/api/mascot/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_key: itemKey }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json.error || "Chưa mua được món này." };
      }

      if (typeof json.ting_coins === "number") setTingCoins(json.ting_coins);
      if (json.equipped) setEquipped(json.equipped as MascotEquipped);
      if (Array.isArray(json.inventory)) {
        setInventory(json.inventory as string[]);
      } else {
        setInventory((prev) =>
          prev.includes(itemKey) ? prev : [...prev, itemKey]
        );
      }

      const def = getMascotItem(itemKey);
      playCoinTing();
      return {
        ok: true,
        message: json.message || `Bé Ví đã mặc ${def?.name ?? "đồ mới"}!`,
      };
    } catch {
      return { ok: false, error: "Lỗi mạng, thử lại nhé!" };
    }
  }, []);

  const toggleSound = React.useCallback(async (nextEnabled: boolean) => {
    setSoundEnabled(nextEnabled);
    setSoundEnabledLocal(nextEnabled);
    if (nextEnabled) {
      playCoinTing(true);
    }
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sound_enabled: nextEnabled }),
      });
    } catch {
      // Đã lưu cục bộ nên không gây lỗi
    }
  }, []);

  const value = React.useMemo<MascotContextValue>(
    () => ({
      tingCoins,
      dailyCoinEarned,
      equipped,
      inventory,
      soundEnabled,
      wardrobeOpen,
      setWardrobeOpen,
      openWardrobe: () => setWardrobeOpen(true),
      refreshMascot,
      equipItem,
      buyItem,
      toggleSound,
    }),
    [
      tingCoins,
      dailyCoinEarned,
      equipped,
      inventory,
      soundEnabled,
      wardrobeOpen,
      refreshMascot,
      equipItem,
      buyItem,
      toggleSound,
    ]
  );

  return (
    <MascotContext.Provider value={value}>
      {children}

      {/* Thông báo nổi nhỏ xinh mỗi khi Bé Ví nhận được Xu */}
      {coinToast && (
        <div
          key={coinToast.id}
          role="status"
          className="pointer-events-none fixed left-1/2 top-[calc(4.1rem+env(safe-area-inset-top,0px))] z-[85] -translate-x-1/2 animate-in fade-in-0 slide-in-from-top-2 duration-200"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-3.5 py-1.5 text-xs font-black text-amber-950 shadow-md dark:border-amber-700 dark:bg-amber-950/95 dark:text-amber-100">
            <span className="text-sm leading-none">🪙</span>
            <span className="whitespace-nowrap">{coinToast.text}</span>
          </div>
        </div>
      )}
    </MascotContext.Provider>
  );
}
