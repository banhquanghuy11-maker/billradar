"use client";

import * as React from "react";
import {
  BookOpen,
  Bus,
  Check,
  Coffee,
  Film,
  Fuel,
  HeartPulse,
  Loader2,
  Pin,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Tag,
  Trash2,
  Utensils,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { getPersonaConfig } from "@/src/lib/persona-config";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { EXPENSE_CATEGORIES, type TransactionDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { notifyCoinReward } from "@/components/mascot/mascot-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";

export interface QuickPinItem {
  id: string;
  title: string;
  amount: number;
  category: string;
  type: "expense" | "income";
  wallet_id?: string | null;
  emoji: string;
  isDefault?: boolean;
}

const PIN_EMOJIS = ["☕", "🍜", "⛽", "🧋", "🥐", "🚌", "🛒", "🎬", "💊", "✨"];
const TAP_COOLDOWN_MS = 600;
const UNDO_TOAST_MS = 4500;

type QuickPinToastState =
  | {
      kind: "undo";
      txId: string;
      tempId: string;
      title: string;
      amount: number;
      type: "expense" | "income";
      walletId: string | null;
      walletName: string | null;
    }
  | {
      kind: "undone";
      message: string;
    };

function formatWalletSuffix(walletName: string | null | undefined): string {
  const trimmed = walletName?.trim();
  if (!trimmed) return "";
  return /^ví\b/i.test(trimmed) ? `(${trimmed})` : `(Ví ${trimmed})`;
}

function QuickPinIconBadge({
  category,
  title,
}: {
  category: string;
  title: string;
}) {
  const normalized = title.toLowerCase();

  if (/(cà phê|cafe|coffee|trà sữa|nước|boba|sinh tố|trà)/.test(normalized)) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
        <Coffee className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (/(xăng|gửi xe|rửa xe)/.test(normalized)) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
        <Fuel className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (
    category === "transport" ||
    /(xe|grab|be|bus|buýt|taxi|di chuyển|đi lại)/.test(normalized)
  ) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
        <Bus className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (
    category === "food" ||
    category === "snack" ||
    /(cơm|phở|bún|bánh|ăn|trưa|sáng|tối)/.test(normalized)
  ) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
        <Utensils className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (
    category === "shopping" ||
    /(siêu thị|mua|chợ|shopping|áo|quần)/.test(normalized)
  ) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300">
        <ShoppingBag className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (category === "entertainment" || /(phim|giải trí|game|nhạc)/.test(normalized)) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
        <Film className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (category === "health" || /(thuốc|khám|y tế|gym)/.test(normalized)) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
        <HeartPulse className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (category === "education" || /(học|sách|tài liệu|in ấn)/.test(normalized)) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
        <BookOpen className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  if (category === "home" || /(điện|nước|nhà|phòng|hóa đơn|mạng)/.test(normalized)) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
        <Receipt className="size-3.5" strokeWidth={2} />
      </span>
    );
  }
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
      <Tag className="size-3.5" strokeWidth={2} />
    </span>
  );
}

export function QuickPinsBar() {
  const { userPersona } = useUserPrefs();
  const [customPins, setCustomPins] = React.useState<QuickPinItem[]>([]);
  const [loaded, setLoaded] = React.useState(false);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [manageOpen, setManageOpen] = React.useState(false);

  // Form thêm ghim mới
  const [title, setTitle] = React.useState("");
  const [amountInput, setAmountInput] = React.useState("");
  const [emoji, setEmoji] = React.useState("☕");
  const [category, setCategory] = React.useState("food");
  const [savingPin, setSavingPin] = React.useState(false);
  const [pinError, setPinError] = React.useState<string | null>(null);

  // Toast 4.5 giây kèm nút Hoàn tác (Undo) + trạng thái đang hoàn tác
  const [undoToast, setUndoToast] = React.useState<QuickPinToastState | null>(
    null
  );
  const [undoing, setUndoing] = React.useState(false);
  const undoTimerRef = React.useRef<number | null>(null);
  const cooldownTimerRef = React.useRef<number | null>(null);

  const loadPins = React.useCallback(async () => {
    try {
      const res = await fetch("/api/quick-pins", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setCustomPins((json.pins ?? []) as QuickPinItem[]);
    } catch {
      // Giữ gợi ý mặc định
    } finally {
      setLoaded(true);
    }
  }, []);

  React.useEffect(() => {
    void loadPins();
    const onReload = () => void loadPins();
    window.addEventListener("tingvi:pins-updated", onReload);
    return () => window.removeEventListener("tingvi:pins-updated", onReload);
  }, [loadPins]);

  React.useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      if (cooldownTimerRef.current) window.clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  const displayPins: QuickPinItem[] = React.useMemo(() => {
    if (customPins.length > 0) return customPins;
    const personaPins = getPersonaConfig(userPersona).quickPins;
    return personaPins.map((d, idx) => ({
      id: `default-${userPersona}-${idx}`,
      title: d.title,
      amount: d.amount,
      category: d.category,
      type: "expense" as const,
      emoji: d.emoji,
      isDefault: true,
    }));
  }, [customPins, userPersona]);

  async function handleTapPin(pin: QuickPinItem) {
    if (busyKey) return;
    setBusyKey(pin.id);
    const startedAt = Date.now();

    const tempId = `temp-pin-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const optimisticTx: TransactionDTO = {
      id: tempId,
      user_id: "",
      wallet_id: pin.wallet_id ?? null,
      wallet_name: null,
      wallet_color: null,
      type: pin.type,
      amount: pin.amount,
      category: pin.category,
      note: pin.title,
      occurred_at: nowIso,
      created_at: nowIso,
    };

    playCoinTing();
    triggerSparkleBurst();
    window.dispatchEvent(
      new CustomEvent("tingvi:tx-optimistic", { detail: { tx: optimisticTx } })
    );

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: pin.type,
          amount: pin.amount,
          category: pin.category,
          note: pin.title,
          wallet_id: pin.wallet_id ?? null,
          occurred_at: nowIso,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.transaction) {
        console.error("[QuickPinsBar] Create transaction error:", json);
        window.dispatchEvent(
          new CustomEvent("tingvi:tx-rollback", {
            detail: {
              tempId,
              error: toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chưa ghi được khoản này, bạn thử lại nhé."
              ),
            },
          })
        );
        setUndoToast(null);
        return;
      }

      const savedTx = json.transaction as TransactionDTO;
      const walletName =
        (json.wallet as { name?: string } | null)?.name ??
        savedTx.wallet_name ??
        null;

      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setUndoToast({
        kind: "undo",
        txId: savedTx.id,
        tempId,
        title: pin.title,
        amount: savedTx.amount,
        type: savedTx.type,
        walletId: savedTx.wallet_id ?? null,
        walletName,
      });
      undoTimerRef.current = window.setTimeout(() => {
        setUndoToast(null);
      }, UNDO_TOAST_MS);

      if (json.coin_reward?.granted > 0) {
        notifyCoinReward(json.coin_reward);
      }
      if (json.budget_alert) {
        window.dispatchEvent(
          new CustomEvent("tingvi:budget-alert", { detail: json.budget_alert })
        );
      }
      window.dispatchEvent(new CustomEvent("tingvi:quest-refresh"));
      window.dispatchEvent(
        new CustomEvent("tingvi:tx-confirmed", {
          detail: { tempId, tx: savedTx, wallet: json.wallet ?? null },
        })
      );
    } catch (err) {
      console.error("[QuickPinsBar] Create transaction network error:", err);
      window.dispatchEvent(
        new CustomEvent("tingvi:tx-rollback", {
          detail: {
            tempId,
            error: toFriendlyErrorMessage(
              err,
              "Chưa ghi được khoản vừa bấm, bạn thử lại nhé."
            ),
          },
        })
      );
      setUndoToast(null);
    } finally {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, TAP_COOLDOWN_MS - elapsed);
      if (cooldownTimerRef.current) window.clearTimeout(cooldownTimerRef.current);
      if (remaining > 0) {
        cooldownTimerRef.current = window.setTimeout(() => {
          setBusyKey((curr) => (curr === pin.id ? null : curr));
          cooldownTimerRef.current = null;
        }, remaining);
      } else {
        setBusyKey((curr) => (curr === pin.id ? null : curr));
      }
    }
  }

  async function handleUndo() {
    if (!undoToast || undoToast.kind !== "undo" || undoing) return;
    const target = undoToast;
    setUndoing(true);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);

    try {
      const res = await fetch(`/api/transactions/${target.txId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        console.error("[QuickPinsBar] Undo delete error:", json);
        setUndoToast(null);
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: {
              text: toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chưa hoàn tác được, bạn thử xóa trong danh sách nhé."
              ),
            },
          })
        );
        return;
      }

      window.dispatchEvent(
        new CustomEvent("tingvi:tx-undone", {
          detail: {
            txId: target.txId,
            walletId: target.walletId,
            amount: target.amount,
            type: target.type,
          },
        })
      );
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));

      setUndoToast({ kind: "undone", message: "Đã hoàn tác" });
      undoTimerRef.current = window.setTimeout(() => {
        setUndoToast(null);
      }, 2200);
    } catch (err) {
      console.error("[QuickPinsBar] Undo network error:", err);
      setUndoToast(null);
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: {
            text: toFriendlyErrorMessage(
              err,
              "Chưa hoàn tác được lúc này, bạn thử lại nhé."
            ),
          },
        })
      );
    } finally {
      setUndoing(false);
    }
  }

  async function handleCreatePin(e: React.FormEvent) {
    e.preventDefault();
    setPinError(null);
    const amount = Math.round(Number(amountInput));
    if (!title.trim()) {
      setPinError("Nhập tên món cần ghim nhé!");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setPinError("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }

    setSavingPin(true);
    try {
      const res = await fetch("/api/quick-pins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          amount,
          category,
          type: "expense",
          emoji,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[QuickPinsBar] Create pin error:", json);
        setPinError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa tạo được nút ghim, bạn thử lại nhé."
          )
        );
        return;
      }
      setCustomPins((prev) => [...prev, json.pin as QuickPinItem]);
      setTitle("");
      setAmountInput("");
      playCoinTing();
    } catch (err) {
      console.error("[QuickPinsBar] Create pin network error:", err);
      setPinError(toFriendlyErrorMessage(err, "Chưa tạo được nút ghim, bạn thử lại nhé."));
    } finally {
      setSavingPin(false);
    }
  }

  async function handleDeletePin(id: string) {
    const previous = customPins;
    setCustomPins((prev) => prev.filter((p) => p.id !== id));
    try {
      const res = await fetch(`/api/quick-pins?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) setCustomPins(previous);
    } catch {
      setCustomPins(previous);
    }
  }

  if (!loaded && displayPins.length === 0) return null;

  return (
    <div data-tour="quick-add" className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <Pin className="size-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
          Ghi 1 chạm
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">
          Chạm để ghi ngay
        </span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        {displayPins.map((pin) => {
          const isBusy = busyKey === pin.id;
          return (
            <button
              key={pin.id}
              type="button"
              disabled={Boolean(busyKey)}
              onClick={() => void handleTapPin(pin)}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border border-slate-200/70 bg-white px-2.5 py-1.5 text-xs text-slate-900 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] whitespace-nowrap transition-all hover:border-emerald-300 active:scale-95 disabled:opacity-60 cursor-pointer dark:border-white/8 dark:bg-[#131A26] dark:text-slate-100 dark:shadow-none dark:hover:border-emerald-500/40"
              )}
            >
              {isBusy ? (
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <Loader2 className="size-3.5 animate-spin" />
                </span>
              ) : (
                <QuickPinIconBadge category={pin.category} title={pin.title} />
              )}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {pin.title}
              </span>
              <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                {formatShortCompactVnd(pin.amount)}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setManageOpen(true)}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl border border-slate-200/70 bg-slate-100/80 px-3 py-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap transition-all hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 cursor-pointer dark:border-white/8 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
        >
          <Plus className="size-3.5" />
          <span>Ghim</span>
        </button>
      </div>

      {/* Thanh Hoàn tác (Undo) nổi 4.5 giây ngay trên thanh điều hướng đáy */}
      {undoToast && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "fixed inset-x-3 bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] z-[82] mx-auto flex items-center justify-between gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-white shadow-xl animate-in fade-in-0 slide-in-from-bottom-2 duration-150 md:bottom-6",
            undoToast.kind === "undo"
              ? "max-w-md border-emerald-400/90 bg-[#18202C] dark:border-emerald-500/80 dark:bg-[#141A26]"
              : "w-fit max-w-xs border-emerald-400/80 bg-[#18202C] px-4 dark:bg-[#141A26]"
          )}
        >
          {undoToast.kind === "undo" ? (
            <>
              <p className="min-w-0 flex-1 text-xs font-extrabold leading-snug line-clamp-2">
                Đã ghi {undoToast.title} ·{" "}
                <span
                  className={cn(
                    "tabular-nums whitespace-nowrap",
                    undoToast.type === "income"
                      ? "text-emerald-300"
                      : "text-rose-300"
                  )}
                >
                  {undoToast.type === "income" ? "+" : "-"}
                  {formatVND(undoToast.amount)}
                </span>
                {formatWalletSuffix(undoToast.walletName) && (
                  <span className="ml-1 font-bold text-slate-300">
                    {formatWalletSuffix(undoToast.walletName)}
                  </span>
                )}
              </p>
              <button
                type="button"
                disabled={undoing}
                onClick={() => void handleUndo()}
                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl border border-amber-300/90 bg-amber-300 px-2.5 py-1 text-xs font-black text-amber-950 shadow-xs transition-transform hover:bg-amber-200 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                {undoing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="size-3.5" />
                )}
                <span>Hoàn tác</span>
              </button>
            </>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
              <Check className="size-3.5 shrink-0" />
              <span>{undoToast.message}</span>
            </p>
          )}
        </div>
      )}

      {/* Hộp thoại thêm / quản lý nút Ghim 1 chạm */}
      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-black">
                <Pin className="size-4.5 text-emerald-600 dark:text-emerald-400" />
                <span>Tùy chỉnh nút Ghi 1 chạm</span>
              </DialogTitle>
            </DialogHeader>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 px-4 pb-5 md:px-5">
            <form onSubmit={handleCreatePin} className="space-y-3 rounded-2xl border-2 border-border bg-muted/35 p-3">
              <div className="flex flex-wrap gap-1.5">
                {PIN_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-xl border-2 text-base transition-all cursor-pointer",
                      emoji === em
                        ? "border-emerald-500 bg-[#E8FBF3] scale-105 dark:bg-emerald-950/60"
                        : "border-border bg-card"
                    )}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Cà phê sữa"
                  maxLength={40}
                />
                <MoneyInput
                  value={amountInput}
                  onValueChange={setAmountInput}
                  placeholder="Số tiền (VD: 25.000)"
                  className="font-extrabold tabular-nums"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={cn(
                      "inline-flex min-h-8 shrink-0 items-center rounded-full border px-2.5 text-[11px] whitespace-nowrap transition-colors cursor-pointer",
                      category === cat.id
                        ? "border-emerald-600 bg-emerald-600 font-semibold text-white"
                        : "border-slate-200/80 bg-white font-medium text-slate-600 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-300"
                    )}
                  >
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>

              {pinError && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  {pinError}
                </p>
              )}

              <Button type="submit" size="sm" disabled={savingPin} className="w-full">
                {savingPin ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                Thêm nút ghim
              </Button>
            </form>

            <div className="space-y-2">
              <p className="text-xs font-black text-muted-foreground">
                {customPins.length > 0
                  ? `Nút ghim của bạn (${customPins.length}/12)`
                  : "Đang dùng 4 gợi ý mặc định — thêm nút riêng để thay thế!"}
              </p>
              {customPins.map((pin) => (
                <div
                  key={pin.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border-2 border-border bg-card px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg">{pin.emoji}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-foreground">
                        {pin.title}
                      </p>
                      <p className="text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatVND(pin.amount)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeletePin(pin.id)}
                    aria-label="Xóa nút ghim"
                    className="flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
