/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { createAvatar } from "@dicebear/core";
import { adventurer } from "@dicebear/collection";
import {
  AlertCircle,
  Glasses,
  Loader2,
  Lock,
  Palette,
  Save,
  Scissors,
  Smile,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { ChibiAvatar } from "@/components/avatar/chibi-avatar";
import { usePro } from "@/components/pro/pro-context";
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
  buildAdventurerOptions,
  CHIBI_BG_COLORS,
  CHIBI_EARRINGS,
  CHIBI_EXPRESSION_PRESETS,
  CHIBI_EYES,
  CHIBI_FEATURES,
  CHIBI_GENDERS,
  CHIBI_GLASSES,
  CHIBI_HAIR_COLORS,
  CHIBI_HAIR_STYLES,
  CHIBI_MOUTHS,
  CHIBI_SKIN_COLORS,
  DEFAULT_CHIBI_AVATAR_CONFIG,
  getLockedAvatarItem,
  normalizeChibiAvatarConfig,
  randomFreeChibiConfig,
  type ChibiAvatarConfig,
  type ChibiGender,
} from "@/src/lib/chibi-avatar-config";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";

type WardrobeTab = "hair" | "expression" | "accessory" | "skin" | "background";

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
  { id: "expression", label: "Biểu cảm", Icon: Smile },
  { id: "accessory", label: "Phụ kiện", Icon: Glasses },
  { id: "skin", label: "Màu da", Icon: Palette },
  { id: "background", label: "Nền", Icon: Sparkles },
];

function MiniAvatarThumb({
  config,
  alt,
  className,
}: {
  config: ChibiAvatarConfig;
  alt: string;
  className?: string;
}) {
  const uri = React.useMemo(
    () =>
      createAvatar(adventurer, buildAdventurerOptions(config, "auto")).toDataUri(),
    [config]
  );
  return (
    <img
      src={uri}
      alt={alt}
      draggable={false}
      className={cn("size-11 rounded-full object-cover", className)}
    />
  );
}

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
    normalizeChibiAvatarConfig(avatarConfig ?? DEFAULT_CHIBI_AVATAR_CONFIG)
  );
  const [hairGroup, setHairGroup] = React.useState<ChibiGender>(
    draft.gender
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
    const initialConfig = normalizeChibiAvatarConfig(
      latestState.current.avatarConfig
    );
    setDraft(initialConfig);
    setHairGroup(initialConfig.gender);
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
          throw new Error(
            toFriendlyErrorMessage(
              json?.error ?? { status: res.status },
              "Chưa tải được Tủ đồ, bạn thử lại nhé."
            )
          );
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
        setHairGroup(config.gender);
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
            toFriendlyErrorMessage(
              loadError,
              "Chưa tải được Tủ đồ, bạn thử lại nhé."
            )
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

  function handleGenderSwitch(gender: ChibiGender) {
    setHairGroup(gender);
    const defaultHair = gender === "boy" ? "short04" : "long04";
    updateDraft({ gender, hair: defaultHair });
  }

  function handleRandomize() {
    const next = randomFreeChibiConfig();
    setHairGroup(next.gender);
    updateDraft(next);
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
      if (!res.ok) {
        throw new Error(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa mở khóa được món này."
          )
        );
      }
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
        toFriendlyErrorMessage(unlockError, "Chưa mở khóa được món này.")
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
      if (!res.ok) {
        throw new Error(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa lưu được nhân vật."
          )
        );
      }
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
        toFriendlyErrorMessage(saveError, "Chưa lưu được nhân vật.")
      );
    } finally {
      setSaving(false);
    }
  }

  const isItemUnlocked = (unlockKey: string | null) =>
    !unlockKey || unlocked.includes(unlockKey) || proAccess;

  const filteredHairs = React.useMemo(
    () => CHIBI_HAIR_STYLES.filter((item) => item.genders?.includes(hairGroup)),
    [hairGroup]
  );

  const renderTabContent = () => {
    if (tab === "hair") {
      return (
        <div className="space-y-3.5">
          {/* Màu tóc */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-black text-muted-foreground">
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
                    "size-7 rounded-full border-2 ring-offset-2 ring-offset-background transition-transform active:scale-95 cursor-pointer",
                    draft.hairColor === color.id
                      ? "border-foreground ring-2 ring-emerald-500 scale-105"
                      : "border-white/80 dark:border-slate-700"
                  )}
                  style={{ backgroundColor: color.color }}
                />
              ))}
            </div>
          </div>

          {/* Nhóm gợi ý Nam / Nữ */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-black text-muted-foreground">
              Kiểu tóc ({filteredHairs.length})
            </p>
            <div className="inline-flex rounded-full border border-border bg-muted/50 p-0.5">
              {CHIBI_GENDERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setHairGroup(g.id)}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[10px] font-black transition-colors cursor-pointer",
                    hairGroup === g.id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground"
                  )}
                >
                  {g.emoji} {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {filteredHairs.map((style) => {
              const unlockKey = style.unlockCost ? `hair:${style.id}` : null;
              const unlockedNow = isItemUnlocked(unlockKey);
              const selected = draft.hair === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    updateDraft({ hair: style.id, gender: hairGroup })
                  }
                  className={cn(
                    "relative flex flex-col items-center gap-1 rounded-2xl border-2 p-1.5 text-center transition-colors cursor-pointer",
                    selected
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
                      : "border-border bg-card text-foreground hover:bg-muted/60"
                  )}
                >
                  <MiniAvatarThumb
                    config={{ ...draft, hair: style.id, gender: hairGroup }}
                    alt={style.label}
                  />
                  <span className="line-clamp-1 text-[10px] font-extrabold leading-tight">
                    {style.label}
                  </span>
                  {style.unlockCost && !unlockedNow && (
                    <span className="absolute -right-1 -top-1 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1 py-0.5 text-[9px] font-black text-amber-900 shadow-xs dark:bg-amber-950 dark:text-amber-200">
                      <Lock className="size-2.5" />
                      {style.unlockCost}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (tab === "expression") {
      return (
        <div className="space-y-3.5">
          {/* Gợi ý biểu cảm 1 chạm */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-black text-muted-foreground">
              Biểu cảm gợi ý
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {CHIBI_EXPRESSION_PRESETS.map((preset) => {
                const selected =
                  draft.eyes === preset.eyes && draft.mouth === preset.mouth;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      updateDraft({
                        eyes: preset.eyes,
                        eyebrows: preset.eyebrows,
                        mouth: preset.mouth,
                        mood: "auto",
                      })
                    }
                    className={cn(
                      "flex items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-[11px] font-extrabold transition-colors cursor-pointer",
                      selected
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
                        : "border-border bg-card text-foreground hover:bg-muted/60"
                    )}
                  >
                    <span>{preset.emoji}</span>
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chọn mắt */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-black text-muted-foreground">Mắt</p>
            <div className="grid grid-cols-5 gap-1.5">
              {CHIBI_EYES.map((item) => {
                const selected = draft.eyes === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateDraft({ eyes: item.id, mood: "auto" })}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-2xl border-2 p-1 text-center transition-colors cursor-pointer",
                      selected
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/45"
                        : "border-border bg-card hover:bg-muted/60"
                    )}
                  >
                    <MiniAvatarThumb
                      config={{ ...draft, eyes: item.id, mood: "auto" }}
                      alt={item.label}
                      className="size-10"
                    />
                    <span className="line-clamp-1 text-[9px] font-extrabold">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chọn miệng */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-black text-muted-foreground">
              Miệng
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {CHIBI_MOUTHS.map((item) => {
                const selected = draft.mouth === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      updateDraft({ mouth: item.id, mood: "auto" })
                    }
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-2xl border-2 p-1 text-center transition-colors cursor-pointer",
                      selected
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/45"
                        : "border-border bg-card hover:bg-muted/60"
                    )}
                  >
                    <MiniAvatarThumb
                      config={{ ...draft, mouth: item.id, mood: "auto" }}
                      alt={item.label}
                      className="size-10"
                    />
                    <span className="line-clamp-1 text-[9px] font-extrabold">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (tab === "accessory") {
      return (
        <div className="space-y-3.5">
          {/* Kính */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-black text-muted-foreground">Kính</p>
            <div className="grid grid-cols-3 gap-2">
              {CHIBI_GLASSES.map((item) => {
                const unlockKey = item.unlockCost ? `glasses:${item.id}` : null;
                const unlockedNow = isItemUnlocked(unlockKey);
                const selected = draft.glasses === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateDraft({ glasses: item.id })}
                    className={cn(
                      "relative flex flex-col items-center gap-1 rounded-2xl border-2 p-1.5 text-center transition-colors cursor-pointer",
                      selected
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
                        : "border-border bg-card text-foreground hover:bg-muted/60"
                    )}
                  >
                    <MiniAvatarThumb
                      config={{ ...draft, glasses: item.id }}
                      alt={item.label}
                    />
                    <span className="line-clamp-1 text-[10px] font-extrabold">
                      {item.label}
                    </span>
                    {item.unlockCost && !unlockedNow && (
                      <span className="absolute -right-1 -top-1 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-black text-amber-900 shadow-xs dark:bg-amber-950 dark:text-amber-200">
                        <Lock className="size-2.5" />
                        {item.unlockCost}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Khuyên tai */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-black text-muted-foreground">
              Khuyên tai
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {CHIBI_EARRINGS.map((item) => {
                const unlockKey = item.unlockCost
                  ? `earrings:${item.id}`
                  : null;
                const unlockedNow = isItemUnlocked(unlockKey);
                const selected = draft.earrings === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateDraft({ earrings: item.id })}
                    className={cn(
                      "relative flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-2 text-center transition-colors cursor-pointer",
                      selected
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
                        : "border-border bg-card text-foreground hover:bg-muted/60"
                    )}
                  >
                    <span className="text-base leading-none">{item.emoji}</span>
                    <span className="line-clamp-1 text-[10px] font-extrabold">
                      {item.label}
                    </span>
                    {item.unlockCost && !unlockedNow && (
                      <span className="absolute -right-1 -top-1 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1 py-0.5 text-[9px] font-black text-amber-900 shadow-xs dark:bg-amber-950 dark:text-amber-200">
                        <Lock className="size-2.5" />
                        {item.unlockCost}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Điểm nhấn khuôn mặt */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-black text-muted-foreground">
              Điểm nhấn (Má hồng / Tàn nhang)
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {CHIBI_FEATURES.map((item) => {
                const selected = draft.features === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateDraft({ features: item.id })}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-2 text-center transition-colors cursor-pointer",
                      selected
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
                        : "border-border bg-card text-foreground hover:bg-muted/60"
                    )}
                  >
                    <span className="text-base leading-none">{item.emoji}</span>
                    <span className="line-clamp-1 text-[9px] font-extrabold">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (tab === "skin") {
      return (
        <div className="grid grid-cols-4 gap-2">
          {CHIBI_SKIN_COLORS.map((tone) => (
            <button
              key={tone.id}
              type="button"
              onClick={() => updateDraft({ skinColor: tone.id })}
              aria-pressed={draft.skinColor === tone.id}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2.5 text-[11px] font-extrabold transition-colors cursor-pointer",
                draft.skinColor === tone.id
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
                  : "border-border bg-card text-foreground hover:bg-muted/60"
              )}
            >
              <span
                className="size-9 rounded-full border-2 border-black/10 shadow-xs"
                style={{ backgroundColor: tone.color }}
              />
              <span>{tone.label}</span>
            </button>
          ))}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-4 gap-2">
        {CHIBI_BG_COLORS.map((bg) => {
          const unlockKey = bg.unlockCost ? `bg:${bg.id}` : null;
          const unlockedNow = isItemUnlocked(unlockKey);
          const selected = draft.backgroundColor === bg.id;
          return (
            <button
              key={bg.id}
              type="button"
              onClick={() => updateDraft({ backgroundColor: bg.id })}
              aria-pressed={selected}
              className={cn(
                "relative flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2.5 text-[10px] font-extrabold transition-colors cursor-pointer",
                selected
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100"
                  : "border-border bg-card text-foreground hover:bg-muted/60"
              )}
            >
              <span
                className="size-9 rounded-full border-2 border-black/10 shadow-xs"
                style={{ backgroundColor: bg.color }}
              />
              <span className="line-clamp-1">{bg.label}</span>
              {bg.unlockCost && !unlockedNow && (
                <span className="absolute -right-1 -top-1 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1 py-0.5 text-[9px] font-black text-amber-900 shadow-xs dark:bg-amber-950 dark:text-amber-200">
                  <Lock className="size-2.5" />
                  {bg.unlockCost}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden p-0 sm:max-w-lg">
        <div className="shrink-0 px-4 pb-2 pr-12 pt-3">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Tủ đồ</DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Phối kiểu tóc, biểu cảm, phụ kiện và màu nền theo phong cách của bạn.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain px-3 pb-3">
          {/* Khu xem trước nhân vật + nút Ngẫu nhiên */}
          <div className="flex items-center gap-3 rounded-3xl border-2 border-emerald-100 bg-gradient-to-br from-emerald-50/90 via-card to-amber-50/80 p-3 dark:border-emerald-900/60 dark:from-emerald-950/45 dark:via-card dark:to-amber-950/25">
            <div className="size-28 shrink-0 sm:size-32">
              <ChibiAvatar
                config={draft}
                isPro={proAccess}
                className="drop-shadow-sm"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-black text-foreground">Xem trước</p>
                <TingPointBadge points={coins} size="sm" />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {CHIBI_GENDERS.map((gender) => (
                  <button
                    key={gender.id}
                    type="button"
                    onClick={() => handleGenderSwitch(gender.id)}
                    className={cn(
                      "rounded-full border px-2 py-1 text-[11px] font-black transition-colors cursor-pointer",
                      draft.gender === gender.id
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-border bg-card text-foreground hover:bg-muted/60"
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
                className="w-full text-xs font-black"
                onClick={handleRandomize}
              >
                🎲 Ngẫu nhiên
              </Button>
            </div>
          </div>

          {/* 5 tab phối đồ gọn trên 360px */}
          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-muted/55 p-1">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-pressed={tab === id}
                className={cn(
                  "flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-black leading-tight transition-colors cursor-pointer",
                  tab === id
                    ? "bg-card text-emerald-700 shadow-xs dark:text-emerald-300"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-4" />
                <span className="truncate">{label}</span>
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
              Đang mở Tủ đồ...
            </div>
          ) : (
            renderTabContent()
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
                    Mở một lần, dùng mãi mãi (Miễn phí với Pro)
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
                  <span>Mở khóa</span>
                  <TingPointBadge points={lockedItem.price} size="sm" />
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
              👑 TingVí Pro mở miễn phí toàn bộ đồ hiếm trong Tủ đồ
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
