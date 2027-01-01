"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Crown,
  Gift,
  Loader2,
  Shield,
  Shirt,
  Smile,
  Sparkles,
  X,
} from "lucide-react";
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
import { FREE_LIMITS, PRO_LIMITS } from "@/src/lib/pro-entitlements";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import {
  TingViMascot,
  type TingViMascotVariant,
} from "@/components/brand/tingvi-mascot";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMascot } from "./mascot-context";

const STAGE_MOODS: Array<{ variant: TingViMascotVariant; label: string }> = [
  { variant: "happy", label: "Vui vẻ" },
  { variant: "piggy", label: "Ôm xu" },
  { variant: "bell", label: "Rung chuông" },
  { variant: "alarm", label: "Hốt hoảng" },
];

export function MascotWardrobeDialog() {
  const { isPro, openUpsell } = usePro();
  const maxDailyCoins = isPro
    ? PRO_LIMITS.maxDailyCoins
    : FREE_LIMITS.maxDailyCoins;
  const maxStreakFreezes = isPro
    ? PRO_LIMITS.maxStreakFreezes
    : FREE_LIMITS.maxStreakFreezes;
  const {
    tingCoins,
    dailyCoinEarned,
    streakFreezes,
    claimableQuestsCount,
    equipped,
    inventory,
    wardrobeOpen,
    setWardrobeOpen,
    openQuests,
    equipItem,
    buyItem,
  } = useMascot();

  const [activeSlot, setActiveSlot] = React.useState<MascotSlot>("hat");
  const [moodIdx, setMoodIdx] = React.useState(0);
  const [tryingKey, setTryingKey] = React.useState<string | null>(null);
  const [buying, setBuying] = React.useState(false);
  const [buyingShield, setBuyingShield] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  React.useEffect(() => {
    if (wardrobeOpen) {
      setTryingKey(null);
      setFeedback(null);
    }
  }, [wardrobeOpen]);

  const tryingItem = getMascotItem(tryingKey);
  const tryingOwned = tryingItem
    ? isMascotItemOwned(tryingItem.key, inventory, isPro)
    : false;

  // Bộ đồ hiển thị trực tiếp trên sân khấu (gộp đồ đang mặc + món đang mặc thử)
  const previewOutfit: MascotEquipped = React.useMemo(() => {
    if (!tryingItem) return equipped;
    return {
      ...equipped,
      [tryingItem.slot]: tryingItem.key,
    };
  }, [equipped, tryingItem]);

  const slotItems = React.useMemo(
    () => getMascotItemsBySlot(activeSlot),
    [activeSlot]
  );

  function handleSelectItem(itemKey: string) {
    setFeedback(null);
    const owned = isMascotItemOwned(itemKey, inventory, isPro);
    if (owned) {
      setTryingKey(null);
      const isCurrentlyEquipped = equipped[activeSlot] === itemKey;
      void equipItem(activeSlot, isCurrentlyEquipped ? null : itemKey);
    } else {
      playShopChime();
      setTryingKey((prev) => (prev === itemKey ? null : itemKey));
    }
  }

  async function handleBuyTryingItem() {
    if (!tryingItem) return;
    setBuying(true);
    setFeedback(null);
    const res = await buyItem(tryingItem.key);
    setBuying(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error || "Chưa mua được món này." });
      return;
    }
    setTryingKey(null);
    triggerSparkleBurst();
    setFeedback({
      type: "success",
      text: res.message || `Bé Ví đã có ${tryingItem.name}!`,
    });
  }

  async function handleBuyStreakShield() {
    setBuyingShield(true);
    setFeedback(null);
    const res = await buyItem("streak_freeze");
    setBuyingShield(false);
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error || "Chưa mua được Khiên giữ chuỗi.",
      });
      return;
    }
    triggerSparkleBurst();
    setFeedback({
      type: "success",
      text: res.message || "Đã mua thêm 1 Khiên giữ chuỗi!",
    });
  }

  const currentMood = STAGE_MOODS[moodIdx];
  const equippedInSlot = equipped[activeSlot] ?? null;

  return (
    <Dialog open={wardrobeOpen} onOpenChange={setWardrobeOpen}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        {/* Header gọn + Số dư Xu nổi bật */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#FFE4EC] text-rose-500 dark:bg-rose-950/60 dark:text-rose-300">
                <Shirt className="size-4.5" />
              </span>
              <span>Tủ đồ Bé Ví</span>
            </DialogTitle>
          </DialogHeader>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setWardrobeOpen(false);
                openQuests();
              }}
              className="relative inline-flex min-h-8 items-center gap-1 rounded-full border-2 border-rose-300 bg-[#FFE4EC] px-2.5 py-1 text-[11px] font-black text-rose-800 active:scale-95 cursor-pointer dark:border-rose-700 dark:bg-rose-950/70 dark:text-rose-200"
            >
              <Gift className="size-3.5 text-rose-500" />
              <span>Nhiệm vụ</span>
              {claimableQuestsCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-500 opacity-75" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-rose-500" />
                </span>
              )}
            </button>

            <div
              title={`Hôm nay đã kiếm ${dailyCoinEarned}/${maxDailyCoins} Xu`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-2.5 py-1 text-xs font-black text-amber-950 tabular-nums dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200"
            >
              <span>🪙</span>
              <span>{tingCoins}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-5">
          {/* SÂN KHẤU PASTEL LỚN CÓ BÉ VÍ NHÚN NHẢY */}
          <div className="relative flex flex-col items-center justify-center rounded-3xl border-2 border-emerald-200/90 bg-gradient-to-b from-[#E8FBF3] via-[#FFFBF5] to-[#FFE4EC]/60 px-4 py-4 dark:border-emerald-900/70 dark:from-emerald-950/45 dark:via-[#1C2233] dark:to-rose-950/30">
            {/* Nút đổi biểu cảm thử */}
            <button
              type="button"
              onClick={() => setMoodIdx((i) => (i + 1) % STAGE_MOODS.length)}
              className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-border bg-card/90 px-2.5 py-1 text-[11px] font-extrabold text-foreground shadow-xs active:scale-95 cursor-pointer"
            >
              <Smile className="size-3.5 text-amber-500" />
              <span>{currentMood.label}</span>
            </button>

            {/* Nhãn đang mặc thử */}
            {tryingItem && !tryingOwned && (
              <span className="absolute right-3 top-3 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-black text-white shadow-xs">
                Đang mặc thử
              </span>
            )}

            <TingViMascot
              variant={currentMood.variant}
              equipped={previewOutfit}
              animated
              className="size-32"
            />

            {/* Thanh hành động khi đang mặc thử món chưa sở hữu */}
            {tryingItem && !tryingOwned ? (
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
                      setWardrobeOpen(false);
                      openUpsell("royal_outfit");
                    }}
                    className="flex-1 border-amber-500 border-b-emerald-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 hover:brightness-105 font-black"
                  >
                    <Crown className="size-4" />
                    <span>Mở khóa với TingVí Pro</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    disabled={buying || tingCoins < tryingItem.price}
                    onClick={() => void handleBuyTryingItem()}
                    className="flex-1"
                  >
                    {buying ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    <span>
                      {tingCoins >= tryingItem.price
                        ? `Mua · ${tryingItem.price} Xu`
                        : `Thiếu ${tryingItem.price - tingCoins} Xu`}
                    </span>
                  </Button>
                )}
              </div>
            ) : (
              <p className="mt-1 text-[11px] font-bold text-muted-foreground">
                {isPro
                  ? "👑 Đang x2 Xu Pro: Ghi chi (+10) · Đút heo (+20) · Hóa đơn (+20)"
                  : "Ghi chi tiêu (+5 Xu) · Đút heo (+10 Xu) · Đóng hóa đơn (+10 Xu)"}
              </p>
            )}
          </div>

          {feedback && (
            <Alert
              variant={feedback.type === "error" ? "destructive" : "default"}
              className={cn(
                "rounded-2xl border-2",
                feedback.type === "success" &&
                  "border-emerald-200 bg-[#E8FBF3] text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
              )}
            >
              {feedback.type === "error" ? (
                <AlertCircle className="size-4" />
              ) : (
                <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <AlertDescription className="text-xs font-bold">
                {feedback.text}
              </AlertDescription>
            </Alert>
          )}

          {/* 3 TAB NGĂN ĐỒ: MŨ · KÍNH · PHỤ KIỆN */}
          <div
            role="tablist"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-border bg-muted/50 p-1"
          >
            {MASCOT_SLOT_TABS.map((tab) => {
              const active = activeSlot === tab.slot;
              return (
                <button
                  key={tab.slot}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveSlot(tab.slot);
                    setTryingKey(null);
                  }}
                  className={cn(
                    "inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border-2 border-b-3 px-2 text-xs font-black transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    active
                      ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                      : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{tab.emoji}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* LƯỚI 3 CỘT BO TRÒN DỄ THƯƠNG */}
          <div className="grid grid-cols-3 gap-2">
            {/* Ô đầu tiên: Tháo đồ ở ngăn hiện tại */}
            <button
              type="button"
              onClick={() => {
                setTryingKey(null);
                void equipItem(activeSlot, null);
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2.5 text-center transition-all active:scale-95 cursor-pointer",
                equippedInSlot === null && !tryingKey
                  ? "border-emerald-500 bg-[#E8FBF3] dark:bg-emerald-950/50"
                  : "border-border bg-card hover:bg-muted/40"
              )}
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-muted text-base text-muted-foreground">
                <X className="size-4.5" />
              </span>
              <span className="text-[11px] font-extrabold text-foreground leading-tight">
                Không mặc
              </span>
              <span className="text-[10px] font-bold text-muted-foreground">
                Mặc định
              </span>
            </button>

            {slotItems.map((item) => {
              const owned = isMascotItemOwned(item.key, inventory, isPro);
              const isEquipped = equippedInSlot === item.key;
              const isTrying = tryingKey === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectItem(item.key)}
                  className={cn(
                    "relative flex flex-col items-center justify-between gap-1 rounded-2xl border-2 p-2.5 text-center transition-all active:scale-95 cursor-pointer",
                    isEquipped
                      ? "border-emerald-500 bg-[#E8FBF3]/80 ring-2 ring-emerald-400/30 dark:bg-emerald-950/55"
                      : isTrying
                        ? "border-rose-400 bg-[#FFE4EC]/80 ring-2 ring-rose-300/40 dark:bg-rose-950/50"
                        : "border-border bg-card hover:bg-muted/35"
                  )}
                >
                  {isEquipped && (
                    <span className="absolute right-1.5 top-1.5 flex size-4.5 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="size-3 stroke-[3]" />
                    </span>
                  )}

                  {(item.freeForPro || item.proExclusive) && (
                    <span className="absolute left-1.5 top-1.5 flex size-4.5 items-center justify-center rounded-full bg-amber-400 text-amber-950">
                      <Crown className="size-2.5" />
                    </span>
                  )}

                  <span
                    className={cn(
                      "flex size-10 items-center justify-center rounded-2xl text-xl",
                      item.bgClass
                    )}
                  >
                    {item.emoji}
                  </span>

                  <span className="line-clamp-2 text-[11px] font-extrabold text-foreground leading-tight">
                    {item.name}
                  </span>

                  {owned ? (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-black",
                        item.proExclusive && isPro && !isEquipped
                          ? "bg-[#FEF3C7] text-amber-900 dark:bg-amber-950/80 dark:text-amber-200"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300"
                      )}
                    >
                      {isEquipped
                        ? "Đang mặc"
                        : item.proExclusive && isPro
                          ? "👑 Mở sẵn Pro"
                          : "Đã có"}
                    </span>
                  ) : item.proExclusive ? (
                    <span className="rounded-full bg-gradient-to-r from-amber-300 to-yellow-300 px-2 py-0.5 text-[10px] font-black text-amber-950">
                      👑 Pro VIP
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-black text-amber-900 tabular-nums dark:bg-amber-950/70 dark:text-amber-200">
                      🪙 {item.price}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* VẬT PHẨM ĐẶC BIỆT: KHIÊN GIỮ CHUỖI (80 XU, TỐI ĐA 3 KHIÊN) */}
          <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-r from-[#E0F2FE]/80 via-card to-[#E8FBF3]/60 p-3.5 dark:border-sky-900/70 dark:from-sky-950/45 dark:via-card dark:to-emerald-950/30">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-sky-200 bg-card text-xl dark:border-sky-800">
                  🛡️
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs sm:text-sm font-black text-foreground">
                      Khiên giữ chuỗi
                    </p>
                    <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-sky-700 tabular-nums dark:bg-sky-950 dark:text-sky-300">
                      {streakFreezes}/{maxStreakFreezes}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-muted-foreground leading-snug">
                    {isPro
                      ? "TingVí Pro tặng +2 khiên mỗi đầu tháng (tối đa 6)"
                      : "Tự bảo vệ chuỗi lửa nếu lỡ quên 1 ngày"}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="xs"
                variant={streakFreezes >= maxStreakFreezes ? "outline" : "default"}
                disabled={
                  buyingShield ||
                  streakFreezes >= maxStreakFreezes ||
                  tingCoins < 80
                }
                onClick={() => void handleBuyStreakShield()}
                className="shrink-0"
              >
                {buyingShield ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Shield className="size-3.5" />
                )}
                <span>
                  {streakFreezes >= maxStreakFreezes
                    ? "Đã đầy"
                    : tingCoins >= 80
                      ? "80 Xu"
                      : `Thiếu ${80 - tingCoins}`}
                </span>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
