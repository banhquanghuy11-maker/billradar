"use client";

import * as React from "react";
import { Check, Crown, Loader2, Sparkles, X } from "lucide-react";
import { cn } from "cn";
import { playShopChime } from "@/src/lib/chibi-sound";
import {
  getMascotItem,
  getMascotItemsBySlot,
  isMascotItemOwned,
  MASCOT_SLOT_TABS,
  type MascotEquipped,
  type MascotSlot,
} from "@/src/lib/mascot-items";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Button } from "@/components/ui/button";
import { TingCoinIcon, TingPointBadge } from "./ting-coin-badge";

interface RewardShopMascotTabProps {
  onCloseShop: () => void;
  onFeedback: (msg: { type: "success" | "error"; text: string }) => void;
}

/**
 * Tab phụ trong Cửa hàng Điểm Ting: Phụ kiện Chibi cho Bé Ví.
 */
export function RewardShopMascotTab({
  onCloseShop,
  onFeedback,
}: RewardShopMascotTabProps) {
  const { isPro, openUpsell } = usePro();
  const { tingCoins, equipped, inventory, equipItem, buyItem } = useMascot();

  const [activeSlot, setActiveSlot] = React.useState<MascotSlot>("hat");
  const [tryingKey, setTryingKey] = React.useState<string | null>(null);
  const [buying, setBuying] = React.useState(false);

  const tryingItem = getMascotItem(tryingKey);
  const tryingOwned = tryingItem
    ? isMascotItemOwned(tryingItem.key, inventory, isPro)
    : false;

  const previewOutfit: MascotEquipped = React.useMemo(() => {
    if (!tryingItem) return equipped;
    return { ...equipped, [tryingItem.slot]: tryingItem.key };
  }, [equipped, tryingItem]);

  const slotItems = React.useMemo(
    () => getMascotItemsBySlot(activeSlot),
    [activeSlot]
  );

  function handleSelect(itemKey: string) {
    const owned = isMascotItemOwned(itemKey, inventory, isPro);
    if (owned) {
      setTryingKey(null);
      void equipItem(activeSlot, equipped[activeSlot] === itemKey ? null : itemKey);
    } else {
      playShopChime();
      setTryingKey((prev) => (prev === itemKey ? null : itemKey));
    }
  }

  async function handleBuy() {
    if (!tryingItem) return;
    setBuying(true);
    const res = await buyItem(tryingItem.key);
    setBuying(false);
    if (!res.ok) {
      onFeedback({ type: "error", text: res.error || "Chưa đổi được phụ kiện này." });
      return;
    }
    setTryingKey(null);
    triggerSparkleBurst();
    onFeedback({
      type: "success",
      text: res.message || `Bé Ví đã mặc ${tryingItem.name}!`,
    });
  }

  const equippedInSlot = equipped[activeSlot] ?? null;

  return (
    <div className="space-y-3">
      <div className="flex flex-col items-center rounded-3xl border-2 border-emerald-200/80 bg-gradient-to-b from-[#E8FBF3]/80 via-card to-[#FFE4EC]/40 p-3 dark:border-emerald-900/60 dark:from-emerald-950/35">
        <TingViMascot variant="happy" equipped={previewOutfit} animated className="size-24" />
        {tryingItem && !tryingOwned && (
          <div className="mt-2 flex w-full items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setTryingKey(null)}
              className="shrink-0"
            >
              <X className="size-4" />
            </Button>
            {tryingItem.proExclusive ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onCloseShop();
                  openUpsell("royal_outfit");
                }}
                className="flex-1 bg-gradient-to-r from-amber-400 to-emerald-500 text-slate-950 font-black"
              >
                <Crown className="size-4" />
                Mở sẵn cho Pro
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="accent"
                disabled={buying || tingCoins < tryingItem.price}
                onClick={() => void handleBuy()}
                className="flex-1"
                aria-label={
                  tingCoins >= tryingItem.price
                    ? `Đổi bằng ${tryingItem.price} Điểm Ting`
                    : `Thiếu ${tryingItem.price - tingCoins} Điểm Ting`
                }
              >
                {buying ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {tingCoins >= tryingItem.price
                  ? (
                    <>
                      <span>Đổi</span>
                      <TingCoinIcon size={17} />
                      <span>{tryingItem.price}</span>
                    </>
                  )
                  : (
                    <>
                      <span>Thiếu</span>
                      <TingCoinIcon size={17} />
                      <span>{tryingItem.price - tingCoins}</span>
                    </>
                  )}
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-border bg-muted/50 p-1">
        {MASCOT_SLOT_TABS.map((tab) => (
          <button
            key={tab.slot}
            type="button"
            onClick={() => {
              setActiveSlot(tab.slot);
              setTryingKey(null);
            }}
            className={cn(
              "min-h-8 rounded-xl text-xs font-black transition-all cursor-pointer",
              activeSlot === tab.slot
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground"
            )}
          >
            {tab.emoji} {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            setTryingKey(null);
            void equipItem(activeSlot, null);
          }}
          className={cn(
            "flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center cursor-pointer",
            equippedInSlot === null && !tryingKey
              ? "border-emerald-500 bg-[#E8FBF3]/70 dark:bg-emerald-950/45"
              : "border-border bg-card"
          )}
        >
          <X className="size-4 text-muted-foreground" />
          <span className="text-[11px] font-extrabold">Mặc định</span>
        </button>

        {slotItems.map((item) => {
          const owned = isMascotItemOwned(item.key, inventory, isPro);
          const isEquipped = equippedInSlot === item.key;
          const isTrying = tryingKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelect(item.key)}
              className={cn(
                "relative flex flex-col items-center justify-between gap-1 rounded-2xl border-2 p-2 text-center cursor-pointer",
                isEquipped
                  ? "border-emerald-500 bg-[#E8FBF3]/75 dark:bg-emerald-950/50"
                  : isTrying
                    ? "border-rose-400 bg-[#FFE4EC]/75 dark:bg-rose-950/45"
                    : "border-border bg-card"
              )}
            >
              {isEquipped && (
                <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <Check className="size-2.5 stroke-[3]" />
                </span>
              )}
              <span className="text-xl">{item.emoji}</span>
              <span className="line-clamp-1 text-[11px] font-extrabold">
                {item.name}
              </span>
              <span
                className={cn(
                  "text-[10px] font-black tabular-nums",
                  (owned || item.proExclusive) &&
                    "rounded-full bg-muted px-1.5 py-0.5"
                )}
              >
                {owned
                  ? isEquipped
                    ? "Đang mặc"
                    : "Đã có"
                  : item.proExclusive
                    ? "👑 Pro"
                    : (
                      <TingPointBadge points={item.price} size="sm" />
                    )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
