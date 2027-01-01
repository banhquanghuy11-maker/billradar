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
import { getMascotStageForXp, type MascotStageLevel } from "@/src/lib/mascot-evolution";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { TingPointBadge } from "@/components/rewards/ting-coin-badge";
import {
  DEFAULT_CHIBI_AVATAR_CONFIG,
  normalizeChibiAvatarConfig,
  type ChibiAvatarConfig,
} from "@/src/lib/chibi-avatar-config";
import { WardrobeDialog } from "@/components/avatar/wardrobe-dialog";

export interface BudgetAlertPayload {
  category: string;
  label: string;
  emoji: string;
  spent: number;
  limit: number;
  percent: number;
  over: boolean;
  over_amount: number;
}

export interface CoinToastPayload {
  granted: number;
  ting_coins?: number;
  is_pro?: boolean;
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

export type RewardShopTabKey = "wheel" | "pro" | "minigame" | "mascot";

interface MascotContextValue {
  userId: string;
  tingCoins: number;
  dailyCoinEarned: number;
  streakFreezes: number;
  excelExportCredits: number;
  mascotAffection: number;
  mascotXp: number;
  mascotStage: MascotStageLevel;
  isMascotExcited: boolean;
  triggerMascotExcited: () => void;
  petMascot: () => Promise<number>;
  claimableQuestsCount: number;
  allQuestsClaimed: boolean;
  equipped: MascotEquipped;
  inventory: string[];
  avatarConfig: ChibiAvatarConfig;
  unlockedAvatarItems: string[];
  wardrobeOpen: boolean;
  setWardrobeOpen: (open: boolean) => void;
  syncAvatarState: (patch: {
    avatarConfig?: ChibiAvatarConfig;
    unlockedAvatarItems?: string[];
    tingCoins?: number;
  }) => void;
  refreshAvatar: () => Promise<boolean>;
  soundEnabled: boolean;
  rewardShopTab: RewardShopTabKey;
  setRewardShopTab: (tab: RewardShopTabKey) => void;
  openWardrobe: () => void;
  openLuckyWheel: () => void;
  openDirectRewards: () => void;
  rewardShopOpen: boolean;
  setRewardShopOpen: (open: boolean) => void;
  openRewardShop: () => void;
  questsOpen: boolean;
  setQuestsOpen: (open: boolean) => void;
  openQuests: () => void;
  syncRewardBalances: (patch: {
    tingCoins?: number;
    streakFreezes?: number;
    excelExportCredits?: number;
    mascotXp?: number;
    mascotStage?: number;
  }) => void;
  refreshMascot: () => Promise<void>;
  refreshQuests: () => Promise<void>;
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

export function useOptionalMascotStage(): MascotStageLevel | null {
  const ctx = React.useContext(MascotContext);
  return ctx ? ctx.mascotStage : null;
}

interface MascotProviderProps {
  userId: string;
  initialCoins?: number;
  initialStreakFreezes?: number;
  initialExcelExportCredits?: number;
  initialAffection?: number;
  initialMascotXp?: number;
  initialMascotStage?: number;
  initialEquipped?: MascotEquipped;
  initialInventory?: string[];
  initialSoundEnabled?: boolean;
  children: React.ReactNode;
}

export function MascotProvider({
  userId,
  initialCoins = 50,
  initialStreakFreezes = 1,
  initialExcelExportCredits = 0,
  initialAffection = 10,
  initialMascotXp = 0,
  initialMascotStage,
  initialEquipped,
  initialInventory = [],
  initialSoundEnabled = true,
  children,
}: MascotProviderProps) {
  const [tingCoins, setTingCoins] = React.useState(initialCoins);
  const [dailyCoinEarned, setDailyCoinEarned] = React.useState(0);
  const [streakFreezes, setStreakFreezes] = React.useState(initialStreakFreezes);
  const [excelExportCredits, setExcelExportCredits] = React.useState(
    initialExcelExportCredits
  );
  const [mascotAffection, setMascotAffection] = React.useState(initialAffection);
  const [mascotXp, setMascotXp] = React.useState(Math.max(0, initialMascotXp));
  const [mascotStage, setMascotStage] = React.useState<MascotStageLevel>(() =>
    initialMascotStage
      ? (Math.max(1, Math.min(5, initialMascotStage)) as MascotStageLevel)
      : getMascotStageForXp(initialMascotXp)
  );
  const [isMascotExcited, setIsMascotExcited] = React.useState(false);
  const excitedTimerRef = React.useRef<number | null>(null);
  const [claimableQuestsCount, setClaimableQuestsCount] = React.useState(0);
  const [allQuestsClaimed, setAllQuestsClaimed] = React.useState(false);
  const [equipped, setEquipped] = React.useState<MascotEquipped>(
    initialEquipped ?? { hat: null, eyewear: null, accessory: null }
  );
  const [inventory, setInventory] = React.useState<string[]>(initialInventory);
  const [avatarConfig, setAvatarConfig] = React.useState<ChibiAvatarConfig>(
    DEFAULT_CHIBI_AVATAR_CONFIG
  );
  const [unlockedAvatarItems, setUnlockedAvatarItems] = React.useState<string[]>([]);
  const [wardrobeOpen, setWardrobeOpen] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(initialSoundEnabled);
  const [rewardShopTab, setRewardShopTab] = React.useState<RewardShopTabKey>(
    "wheel"
  );
  const [rewardShopOpen, setRewardShopOpen] = React.useState(false);
  const [questsOpen, setQuestsOpen] = React.useState(false);

  const triggerMascotExcited = React.useCallback(() => {
    setIsMascotExcited(true);
    if (excitedTimerRef.current) {
      window.clearTimeout(excitedTimerRef.current);
    }
    excitedTimerRef.current = window.setTimeout(() => {
      setIsMascotExcited(false);
      excitedTimerRef.current = null;
    }, 6500);
  }, []);

  // Floating coin reward toast & friendly category budget alert toast
  const [coinToast, setCoinToast] = React.useState<{
    id: number;
    granted: number;
    text: string;
  } | null>(null);
  const [budgetToast, setBudgetToast] = React.useState<{
    id: number;
    text: string;
    over: boolean;
  } | null>(null);
  const [freezeToast, setFreezeToast] = React.useState<{
    id: number;
    text: string;
  } | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);
  const budgetTimerRef = React.useRef<number | null>(null);
  const freezeTimerRef = React.useRef<number | null>(null);

  const showFreezeGiftToast = React.useCallback((grantedAmount: number) => {
    if (grantedAmount <= 0) return;
    playCoinTing();
    if (freezeTimerRef.current) {
      window.clearTimeout(freezeTimerRef.current);
    }
    setFreezeToast({
      id: Date.now(),
      text: `🛡️ Quà tháng mới TingVí Pro: Tặng bạn +${grantedAmount} Khiên giữ chuỗi!`,
    });
    freezeTimerRef.current = window.setTimeout(() => {
      setFreezeToast(null);
      freezeTimerRef.current = null;
    }, 4500);
  }, []);

  const showCoinToast = React.useCallback((granted: number, label?: string) => {
    if (granted <= 0) return;
    playCoinTing();
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const extraText = (label ?? "")
      .replace(`+${granted}`, "")
      .replace(/Điểm Ting/gi, "")
      .replace(/[🪙✨]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
    setCoinToast({
      id: Date.now(),
      granted,
      text: extraText,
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
      if (typeof json.streak_freezes === "number") {
        setStreakFreezes(json.streak_freezes);
      }
      if (typeof json.mascot_affection === "number") {
        setMascotAffection(json.mascot_affection);
      }
      if (typeof json.mascot_xp === "number") {
        setMascotXp(Math.max(0, json.mascot_xp));
        setMascotStage(getMascotStageForXp(json.mascot_xp));
      }
      if (json.just_granted_pro_freezes && Number(json.granted_freezes_amount) > 0) {
        showFreezeGiftToast(Number(json.granted_freezes_amount));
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
  }, [showFreezeGiftToast]);

  const refreshQuests = React.useCallback(async () => {
    try {
      const res = await fetch("/api/quests", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setClaimableQuestsCount(Number(json.claimable_count ?? 0));
      setAllQuestsClaimed(Boolean(json.all_claimed));
    } catch {
      // Bỏ qua
    }
  }, []);

  const refreshAvatar = React.useCallback(async () => {
    if (!userId) return false;
    try {
      const res = await fetch("/api/profile/avatar", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[MascotProvider] Avatar load error:", json.error);
        return false;
      }
      setAvatarConfig(normalizeChibiAvatarConfig(json.avatar_config));
      setUnlockedAvatarItems(
        Array.isArray(json.unlocked_avatar_items)
          ? json.unlocked_avatar_items.filter(
              (item: unknown): item is string => typeof item === "string"
            )
          : []
      );
      if (typeof json.ting_coins === "number") {
        setTingCoins(Math.max(0, json.ting_coins));
      }
      return true;
    } catch (error) {
      console.error("[MascotProvider] Avatar load failed:", error);
      return false;
    }
  }, [userId]);

  React.useEffect(() => {
    void refreshAvatar();
  }, [refreshAvatar]);

  const syncAvatarState = React.useCallback(
    (patch: {
      avatarConfig?: ChibiAvatarConfig;
      unlockedAvatarItems?: string[];
      tingCoins?: number;
    }) => {
      if (patch.avatarConfig) setAvatarConfig(patch.avatarConfig);
      if (patch.unlockedAvatarItems) {
        setUnlockedAvatarItems(patch.unlockedAvatarItems);
      }
      if (typeof patch.tingCoins === "number") {
        setTingCoins(Math.max(0, patch.tingCoins));
      }
    },
    []
  );

  React.useEffect(() => {
    if (userId) {
      void refreshQuests();
    }
  }, [userId, refreshQuests]);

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
        if (typeof json.streak_freezes === "number") {
          setStreakFreezes(json.streak_freezes);
        }
        if (json.just_granted_pro_freezes && Number(json.granted_freezes_amount) > 0) {
          showFreezeGiftToast(Number(json.granted_freezes_amount));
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
          showCoinToast(
            granted,
            json.coin_reward?.label || `+${granted} Điểm Ting điểm danh!`
          );
        }
      })
      .catch(() => {
        // Không làm gián đoạn tải trang
      });

    return () => {
      active = false;
    };
  }, [userId, refreshMascot, showCoinToast, showFreezeGiftToast]);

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

    const onOpenWardrobe = () => {
      setWardrobeOpen(true);
    };
    const onOpenRewardShop = () => {
      setRewardShopTab("pro");
      setRewardShopOpen(true);
    };
    const onOpenLuckyWheel = () => {
      setRewardShopTab("wheel");
      setRewardShopOpen(true);
    };
    const onTxOptimistic = (event: Event) => {
      const tx = (event as CustomEvent<{ tx?: { type?: string } }>).detail?.tx;
      if (tx?.type === "income") {
        triggerMascotExcited();
      }
    };
    const onOpenQuests = () => setQuestsOpen(true);
    const onQuestRefresh = () => {
      void refreshQuests();
    };
    const onBudgetAlert = (event: Event) => {
      const custom = event as CustomEvent<BudgetAlertPayload>;
      const a = custom.detail;
      if (!a) return;
      if (budgetTimerRef.current) {
        window.clearTimeout(budgetTimerRef.current);
      }
      const msg = a.over
        ? `${a.emoji} Hũ ${a.label} vượt ${formatShortCompactVnd(a.over_amount)} rồi nha!`
        : `${a.emoji} Hũ ${a.label} đã chạm ${a.percent}% trần tháng này!`;
      setBudgetToast({ id: Date.now(), text: msg, over: a.over });
      budgetTimerRef.current = window.setTimeout(() => {
        setBudgetToast(null);
        budgetTimerRef.current = null;
      }, 4000);
    };

    window.addEventListener("tingvi:coin-reward", onCoinReward);
    window.addEventListener("tingvi:open-wardrobe", onOpenWardrobe);
    window.addEventListener("tingvi:open-reward-shop", onOpenRewardShop);
    window.addEventListener("tingvi:open-wheel", onOpenLuckyWheel);
    window.addEventListener("tingvi:tx-optimistic", onTxOptimistic);
    window.addEventListener("tingvi:open-quests", onOpenQuests);
    window.addEventListener("tingvi:quest-refresh", onQuestRefresh);
    window.addEventListener("tingvi:budget-alert", onBudgetAlert);
    return () => {
      window.removeEventListener("tingvi:coin-reward", onCoinReward);
      window.removeEventListener("tingvi:open-wardrobe", onOpenWardrobe);
      window.removeEventListener("tingvi:open-reward-shop", onOpenRewardShop);
      window.removeEventListener("tingvi:open-wheel", onOpenLuckyWheel);
      window.removeEventListener("tingvi:tx-optimistic", onTxOptimistic);
      window.removeEventListener("tingvi:open-quests", onOpenQuests);
      window.removeEventListener("tingvi:quest-refresh", onQuestRefresh);
      window.removeEventListener("tingvi:budget-alert", onBudgetAlert);
    };
  }, [showCoinToast, refreshQuests, triggerMascotExcited]);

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
      if (typeof json.streak_freezes === "number") {
        setStreakFreezes(json.streak_freezes);
      }
      if (typeof json.mascot_affection === "number") {
        setMascotAffection(json.mascot_affection);
      }
      if (typeof json.mascot_xp === "number") {
        setMascotXp(Math.max(0, json.mascot_xp));
        setMascotStage(getMascotStageForXp(json.mascot_xp));
      }
      if (json.just_granted_pro_freezes && Number(json.granted_freezes_amount) > 0) {
        showFreezeGiftToast(Number(json.granted_freezes_amount));
      }
      if (json.equipped) setEquipped(json.equipped as MascotEquipped);
      if (Array.isArray(json.inventory)) {
        setInventory(json.inventory as string[]);
      } else if (itemKey !== "streak_freeze") {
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
  }, [showFreezeGiftToast]);

  const petMascot = React.useCallback(async () => {
    let optimisticNext = mascotAffection + 1;
    setMascotAffection((prev) => {
      optimisticNext = prev + 1;
      return optimisticNext;
    });
    playShopChime();
    try {
      const res = await fetch("/api/mascot/pet", { method: "POST" });
      if (res.ok) {
        const json = await res.json();
        if (typeof json.mascot_affection === "number") {
          setMascotAffection(json.mascot_affection);
          return json.mascot_affection as number;
        }
      }
    } catch {
      // Giữ optimistic UI mượt
    }
    return optimisticNext;
  }, [mascotAffection]);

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

  const syncRewardBalances = React.useCallback(
    (patch: {
      tingCoins?: number;
      streakFreezes?: number;
      excelExportCredits?: number;
      mascotXp?: number;
      mascotStage?: number;
    }) => {
      if (typeof patch.tingCoins === "number") {
        setTingCoins(Math.max(0, patch.tingCoins));
      }
      if (typeof patch.streakFreezes === "number") {
        setStreakFreezes(Math.max(0, patch.streakFreezes));
      }
      if (typeof patch.excelExportCredits === "number") {
        setExcelExportCredits(Math.max(0, patch.excelExportCredits));
      }
      if (typeof patch.mascotXp === "number") {
        const nextXp = Math.max(0, patch.mascotXp);
        setMascotXp(nextXp);
        setMascotStage(getMascotStageForXp(nextXp));
      } else if (typeof patch.mascotStage === "number") {
        setMascotStage(
          Math.max(1, Math.min(5, patch.mascotStage)) as MascotStageLevel
        );
      }
    },
    []
  );

  const value = React.useMemo<MascotContextValue>(
    () => ({
      userId,
      tingCoins,
      dailyCoinEarned,
      streakFreezes,
      excelExportCredits,
      mascotAffection,
      mascotXp,
      mascotStage,
      isMascotExcited,
      triggerMascotExcited,
      petMascot,
      claimableQuestsCount,
      allQuestsClaimed,
      equipped,
      inventory,
      avatarConfig,
      unlockedAvatarItems,
      wardrobeOpen,
      setWardrobeOpen,
      syncAvatarState,
      refreshAvatar,
      soundEnabled,
      rewardShopTab,
      setRewardShopTab,
      openWardrobe: () => {
        setWardrobeOpen(true);
      },
      openLuckyWheel: () => {
        setRewardShopTab("wheel");
        setRewardShopOpen(true);
      },
      openDirectRewards: () => {
        setRewardShopTab("pro");
        setRewardShopOpen(true);
      },
      rewardShopOpen,
      setRewardShopOpen,
      openRewardShop: () => {
        setRewardShopTab("wheel");
        setRewardShopOpen(true);
      },
      questsOpen,
      setQuestsOpen,
      openQuests: () => setQuestsOpen(true),
      syncRewardBalances,
      refreshMascot,
      refreshQuests,
      equipItem,
      buyItem,
      toggleSound,
    }),
    [
      userId,
      tingCoins,
      dailyCoinEarned,
      streakFreezes,
      excelExportCredits,
      mascotAffection,
      mascotXp,
      mascotStage,
      isMascotExcited,
      triggerMascotExcited,
      petMascot,
      claimableQuestsCount,
      allQuestsClaimed,
      equipped,
      inventory,
      avatarConfig,
      unlockedAvatarItems,
      wardrobeOpen,
      syncAvatarState,
      refreshAvatar,
      soundEnabled,
      rewardShopTab,
      rewardShopOpen,
      questsOpen,
      syncRewardBalances,
      refreshMascot,
      refreshQuests,
      equipItem,
      buyItem,
      toggleSound,
    ]
  );

  return (
    <MascotContext.Provider value={value}>
      {children}
      <WardrobeDialog
        open={wardrobeOpen}
        onOpenChange={setWardrobeOpen}
        avatarConfig={avatarConfig}
        unlockedAvatarItems={unlockedAvatarItems}
        tingCoins={tingCoins}
        syncAvatarState={syncAvatarState}
      />

      {/* Thông báo nổi nhỏ xinh mỗi khi Bé Ví nhận được Xu */}
      {coinToast && (
        <div
          key={coinToast.id}
          role="status"
          className="pointer-events-none fixed left-1/2 top-[calc(4.1rem+env(safe-area-inset-top,0px))] z-[85] -translate-x-1/2 animate-in fade-in-0 slide-in-from-top-2 duration-200"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-3.5 py-1.5 text-xs font-black text-amber-950 shadow-md dark:border-amber-700 dark:bg-amber-950/95 dark:text-amber-100">
            <TingPointBadge points={coinToast.granted} size="sm" />
            <span className="whitespace-nowrap">
              {coinToast.text || "Điểm Ting vừa tới!"}
            </span>
          </div>
        </div>
      )}

      {/* Nhắc khéo từ Bé Ví khi danh mục sắp chạm / vượt mức trần */}
      {budgetToast && (
        <div
          key={budgetToast.id}
          role="status"
          className="pointer-events-none fixed left-1/2 top-[calc(6.9rem+env(safe-area-inset-top,0px))] z-[84] max-w-[92vw] -translate-x-1/2 animate-in fade-in-0 slide-in-from-top-2 duration-200"
        >
          <div
            className={
              budgetToast.over
                ? "inline-flex items-center gap-1.5 rounded-full border-2 border-rose-300 bg-[#FFE4EC] px-3.5 py-1.5 text-xs font-black text-rose-900 shadow-md dark:border-rose-700 dark:bg-rose-950/95 dark:text-rose-100"
                : "inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-3.5 py-1.5 text-xs font-black text-amber-950 shadow-md dark:border-amber-700 dark:bg-amber-950/95 dark:text-amber-100"
            }
          >
            <span className="truncate">{budgetToast.text}</span>
          </div>
        </div>
      )}

      {/* Quà tháng mới TingVí Pro: +2 Khiên giữ chuỗi */}
      {freezeToast && (
        <div
          key={freezeToast.id}
          role="status"
          className="pointer-events-none fixed left-1/2 top-[calc(9.5rem+env(safe-area-inset-top,0px))] z-[86] max-w-[92vw] -translate-x-1/2 animate-in fade-in-0 slide-in-from-top-2 duration-200"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-sky-300 bg-gradient-to-r from-[#E0F2FE] via-[#FEF3C7] to-[#E8FBF3] px-4 py-2 text-xs font-black text-slate-900 shadow-lg dark:border-sky-700 dark:from-sky-950 dark:via-amber-950 dark:to-emerald-950 dark:text-sky-100">
            <span className="truncate">{freezeToast.text}</span>
          </div>
        </div>
      )}
    </MascotContext.Provider>
  );
}
