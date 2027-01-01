"use client";

import * as React from "react";
import {
  AlertCircle,
  Crown,
  Glasses,
  Lock,
  Loader2,
  Palette,
  Save,
  Scissors,
  Shirt,
  Shuffle,
} from "lucide-react";
import { cn } from "cn";
import { ChibiAvatar } from "@/components/avatar/chibi-avatar";
import { TingPointBadge } from "@/components/rewards/ting-coin-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CHIBI_ACCESSORIES,
  CHIBI_GENDERS,
  CHIBI_HAIR_COLORS,
  CHIBI_HAIR_STYLES,
  CHIBI_HATS,
  CHIBI_MOODS,
  CHIBI_OUTFITS,
  CHIBI_SKIN_TONES,
  DEFAULT_CHIBI_AVATAR_CONFIG,
  getLockedAvatarItem,
  normalizeChibiAvatarConfig,
  randomFreeChibiConfig,
  type ChibiAvatarConfig,
  type ChibiMood,
} from "@/src/lib/chibi-avatar-config";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { usePro } from "@/components/pro/pro-context";

type WardrobeTab = "hair" | "outfit" | "hat" | "accessory" | "skin";

interface WardrobeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  avatarConfig: ChibiAvatarConfig;
  unlockedAvatarItems: string[];
  tingCoins: number;
  syncAvatarState: (patch: {
    avatarConfig?: ChibiAvatarConfig;
    unlockedAvatarItems?: string[];
    tingCoins?: number;
  }) => void;
}

const TABS: Array<{
  id: WardrobeTab;
  label: string;
  Icon: typeof Scissors;
}> = [
  { id: "hair", label: "Tóc", Icon: Scissors },
  { id: "outfit", label: "Quần áo", Icon: Shirt },
  { id: "hat", label: "Mũ", Icon: Crown },
  { id: "accessory", label: "Phụ kiện", Icon: Glasses },
  { id: "skin", label: "Da", Icon: Palette },
];

export function WardrobeDialog({
  open,
  onOpenChange,
  avatarConfig,
  unlockedAvatarItems,
  tingCoins,
  syncAvatarState,
}: WardrobeDialogProps) {
  const { isPro } = usePro();
  const [draft, setDraft] = React.useState<ChibiAvatarConfig>(
    avatarConfig ?? DEFAULT_CHIBI_AVATAR_CONFIG
  );
  const [tab, setTab] = React.useState<WardrobeTab>("hair");
  const [unlocked, setUnlocked] = React.useState(unlockedAvatarItems);
  const [coins, setCoins] = React.useState(tingCoins);
  const [serverIsPro, setServerIsPro] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [unlocking, setUnlocking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);
  const latestState = React.useRef({
    avatarConfig,
    unlockedAvatarItems,
    tingCoins,
  });
  const syncStateRef = React.useRef(syncAvatarState);
  latestState.current = { avatarConfig, unlockedAvatarItems, tingCoins };
  syncStateRef.current = syncAvatarState;
  const proAccess = isPro || serverIsPro;
  const lockedItem = getLockedAvatarItem(draft, unlocked, proAccess);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    setDraft(latestState.current.avatarConfig);
    setUnlocked(latestState.current.unlockedAvatarItems);
    setCoins(latestState.current.tingCoins);
    setError(null);
    setSaved(false);
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/profile/avatar", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || "Không tải được tủ đồ.");
        }
        if (!active) return;
        const config = normalizeChibiAvatarConfig(json.avatar_config);
        const nextUnlocked = Array.isArray(json.unlocked_avatar_items)
          ? json.unlocked_avatar_items.filter(
              (item: unknown): item is string => typeof item === "string"
            )
          : [];
        const nextCoins = Math.max(0, Number(json.ting_coins ?? 0));
        setDraft(config);
        setUnlocked(nextUnlocked);
        setCoins(nextCoins);
        setServerIsPro(Boolean(json.is_pro));
        syncStateRef.current({
          avatarConfig: config,
          unlockedAvatarItems: nextUnlocked,
          tingCoins: nextCoins,
        });
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Không tải được tủ đồ."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [open]);

  function updateDraft(patch: Partial<ChibiAvatarConfig>) {
    setDraft((current) => ({ ...current, ...patch }));
    setSaved(false);
    setError(null);
  }

  async function handleUnlock() {
    if (!lockedItem) return;
    setUnlocking(true);
    setError(null);
    try {
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unlock", item_id: lockedItem.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Chưa mở khóa được món này.");
      const nextUnlocked = Array.isArray(json.unlocked_avatar_items)
        ? json.unlocked_avatar_items.filter(
            (item: unknown): item is string => typeof item === "string"
          )
        : [...unlocked, lockedItem.id];
      const nextCoins = Math.max(0, Number(json.ting_coins ?? coins));
      setUnlocked(nextUnlocked);
      setCoins(nextCoins);
      syncAvatarState({
        unlockedAvatarItems: nextUnlocked,
        tingCoins: nextCoins,
      });
      playCoinTing();
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
    } catch (unlockError) {
      setError(
        unlockError instanceof Error
          ? unlockError.message
          : "Chưa mở khóa được món này."
      );
    } finally {
      setUnlocking(false);
    }
  }

  async function handleSave() {
    if (lockedItem) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", avatar_config: draft }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Chưa lưu được nhân vật.");
      const config = normalizeChibiAvatarConfig(json.avatar_config);
      syncAvatarState({ avatarConfig: config });
      setDraft(config);
      setSaved(true);
      playCoinTing();
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: { text: "Đã lưu nhân vật của bạn!" },
        })
      );
      onOpenChange(false);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Chưa lưu được nhân vật."
      );
    } finally {
      setSaving(false);
    }
  }

  const renderChoice = (
    id: string,
    label: string,
    emoji: string,
    selected: boolean,
    onSelect: () => void,
    unlockCost?: number
  ) => {
    const itemId =
      tab === "outfit" || tab === "hat" ? `${tab}:${id}` : null;
    const itemUnlocked = !itemId || unlocked.includes(itemId) || proAccess;
    return (
      <button
        key={id}
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1.5 py-2 text-center transition-colors",
          selected
            ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
            : "border-border bg-card text-foreground hover:bg-muted/60"
        )}
      >
        <span className="text-xl leading-none">{emoji}</span>
        <span className="line-clamp-2 text-[10px] font-extrabold leading-tight">
          {label}
        </span>
        {unlockCost && !itemUnlocked && (
          <span className="absolute -right-1 -top-1 inline-flex items-center gap-0.5">
            <Lock className="size-3 text-slate-700 dark:text-slate-200" />
            <TingPointBadge points={unlockCost} size="sm" />
          </span>
        )}
      </button>
    );
  };

  const renderItems = () => {
    if (tab === "hair") {
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {CHIBI_HAIR_STYLES.map((style) =>
              renderChoice(
                style.id,
                style.label,
                style.genders.includes(draft.gender) ? "✂️" : "💇",
                draft.hairStyle === style.id,
                () => updateDraft({ hairStyle: style.id })
              )
            )}
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-black text-muted-foreground">
              Màu tóc
            </p>
            <div className="flex flex-wrap gap-2">
              {CHIBI_HAIR_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  title={color.label}
                  aria-label={color.label}
                  aria-pressed={draft.hairColor === color.id}
                  onClick={() => updateDraft({ hairColor: color.id })}
                  className={cn(
                    "size-8 rounded-full border-2 ring-offset-2 ring-offset-background",
                    draft.hairColor === color.id
                      ? "border-foreground ring-2 ring-emerald-500"
                      : "border-white/80"
                  )}
                  style={{ backgroundColor: color.color }}
                />
              ))}
            </div>
          </div>
        </div>
      );
    }
    if (tab === "outfit") {
      return (
        <div className="grid grid-cols-3 gap-2">
          {CHIBI_OUTFITS.map((item) =>
            renderChoice(
              item.id,
              item.label,
              item.emoji,
              draft.outfit === item.id,
              () => updateDraft({ outfit: item.id }),
              "unlockCost" in item ? item.unlockCost : undefined
            )
          )}
        </div>
      );
    }
    if (tab === "hat") {
      return (
        <div className="grid grid-cols-3 gap-2">
          {CHIBI_HATS.map((item) =>
            renderChoice(
              item.id,
              item.label,
              item.emoji,
              draft.hat === item.id,
              () => updateDraft({ hat: item.id }),
              "unlockCost" in item ? item.unlockCost : undefined
            )
          )}
        </div>
      );
    }
    if (tab === "accessory") {
      return (
        <div className="grid grid-cols-3 gap-2">
          {CHIBI_ACCESSORIES.map((item) =>
            renderChoice(
              item.id,
              item.label,
              item.emoji,
              draft.accessory === item.id,
              () => updateDraft({ accessory: item.id })
            )
          )}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-4 gap-2">
        {CHIBI_SKIN_TONES.map((tone) => (
          <button
            key={tone.id}
            type="button"
            onClick={() => updateDraft({ skinTone: tone.id })}
            aria-pressed={draft.skinTone === tone.id}
            className={cn(
              "flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-[10px] font-extrabold",
              draft.skinTone === tone.id
                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/45"
                : "border-border bg-card"
            )}
          >
            <span
              className="size-8 rounded-full border border-black/10"
              style={{ backgroundColor: tone.color }}
            />
            {tone.label}
          </button>
        ))}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden p-0 sm:max-w-lg">
        <div className="shrink-0 px-4 pb-2 pr-12 pt-3">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              Phòng thay đồ
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Tạo nhân vật Chibi theo phong cách của bạn.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain px-3 pb-3">
          <div className="flex items-center gap-3 rounded-3xl border-2 border-emerald-100 bg-gradient-to-br from-emerald-50 via-card to-amber-50 p-3 dark:border-emerald-900/60 dark:from-emerald-950/45 dark:via-card dark:to-amber-950/25">
            <div className="size-32 shrink-0">
              <ChibiAvatar
                config={draft}
                isPro={proAccess}
                className="drop-shadow-sm"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-black text-foreground">Thử ngay</p>
                <TingPointBadge points={coins} size="sm" />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CHIBI_GENDERS.map((gender) => (
                  <button
                    key={gender.id}
                    type="button"
                    onClick={() =>
                      updateDraft({
                        gender: gender.id,
                        hairStyle: gender.id === "boy" ? "korean" : "bob",
                      })
                    }
                    className={cn(
                      "rounded-full border px-2 py-1 text-[11px] font-black",
                      draft.gender === gender.id
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-border bg-card text-foreground"
                    )}
                  >
                    {gender.emoji} {gender.label}
                  </button>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full text-[11px]"
                onClick={() => updateDraft(randomFreeChibiConfig())}
              >
                <Shuffle className="size-3.5" />
                Ngẫu nhiên
              </Button>
              <div className="flex flex-wrap gap-1">
                {CHIBI_MOODS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={`Biểu cảm: ${item.label}`}
                    aria-pressed={draft.mood === item.id}
                    onClick={() => updateDraft({ mood: item.id as ChibiMood })}
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full text-sm",
                      draft.mood === item.id
                        ? "bg-amber-200 ring-2 ring-amber-400 dark:bg-amber-900"
                        : "bg-card"
                    )}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-muted/55 p-1">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-pressed={tab === id}
                className={cn(
                  "flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[9px] font-black leading-tight",
                  tab === id
                    ? "bg-card text-emerald-700 shadow-xs dark:text-emerald-300"
                    : "text-muted-foreground"
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          {error && (
            <Alert variant="destructive" className="rounded-2xl border-2 py-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {error}
              </AlertDescription>
            </Alert>
          )}
          {loading ? (
            <div className="flex min-h-32 items-center justify-center text-sm font-bold text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Đang mở tủ đồ...
            </div>
          ) : (
            renderItems()
          )}

          {lockedItem && (
            <div className="space-y-2 rounded-2xl border-2 border-amber-300 bg-amber-50 p-2.5 dark:border-amber-800 dark:bg-amber-950/35">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <p className="truncate text-xs font-black text-foreground">
                      🔒 {lockedItem.label}
                    </p>
                    <TingPointBadge points={lockedItem.price} size="sm" />
                  </div>
                  <p className="text-[10px] font-semibold text-muted-foreground">
                    Mở một lần, dùng mãi mãi
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={unlocking || loading || coins < lockedItem.price}
                  onClick={() => void handleUnlock()}
                  className="shrink-0 text-[10px]"
                >
                  {unlocking ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Lock className="size-3.5" />
                  )}
                  {proAccess
                    ? "Dùng miễn phí"
                    : (
                      <>
                        <span>Mở khóa</span>
                        <TingPointBadge points={lockedItem.price} size="sm" />
                      </>
                    )}
                </Button>
              </div>
              {coins < lockedItem.price && !proAccess && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      Đang có <TingPointBadge points={coins} size="sm" />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      Cần <TingPointBadge points={lockedItem.price} size="sm" />
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500"
                      style={{
                        width: `${Math.min(100, (coins / lockedItem.price) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          {proAccess && (
            <p className="text-center text-[10px] font-bold text-amber-700 dark:text-amber-300">
              👑 TingVí Pro mở miễn phí toàn bộ đồ đặc biệt
            </p>
          )}
          <span className="sr-only">
            Bạn đang có {coins} Điểm Ting{saved ? ", đã lưu" : ""}.
          </span>
        </div>

        <div className="shrink-0 border-t border-border bg-card px-3 pb-[calc(.75rem+env(safe-area-inset-bottom,0px))] pt-2">
          <Button
            type="button"
            size="lg"
            disabled={saving || loading || Boolean(lockedItem)}
            onClick={() => void handleSave()}
            className="w-full"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {saving ? "Đang lưu..." : "Lưu nhân vật"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
