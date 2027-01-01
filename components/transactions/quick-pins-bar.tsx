"use client";

import * as React from "react";
import { Loader2, Pin, Plus, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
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

  // Toast 5 giây kèm nút Hoàn tác (Undo)
  const [undoToast, setUndoToast] = React.useState<{
    txId: string | null;
    tempId: string;
    label: string;
    amount: number;
  } | null>(null);
  const undoTimerRef = React.useRef<number | null>(null);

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

    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoToast({
      txId: null,
      tempId,
      label: `${pin.emoji} ${pin.title}`,
      amount: pin.amount,
    });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
    }, 5200);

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
        window.dispatchEvent(
          new CustomEvent("tingvi:tx-rollback", {
            detail: { tempId, error: json.error || "Chưa ghi được khoản này." },
          })
        );
        setUndoToast(null);
        return;
      }

      const savedTx = json.transaction as TransactionDTO;
      setUndoToast((prev) =>
        prev && prev.tempId === tempId ? { ...prev, txId: savedTx.id } : prev
      );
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
    } catch {
      window.dispatchEvent(
        new CustomEvent("tingvi:tx-rollback", {
          detail: { tempId, error: "Lỗi mạng, chưa ghi được khoản vừa bấm." },
        })
      );
      setUndoToast(null);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUndo() {
    if (!undoToast) return;
    const target = undoToast;
    setUndoToast(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);

    if (!target.txId) {
      window.dispatchEvent(
        new CustomEvent("tingvi:tx-rollback", { detail: { tempId: target.tempId } })
      );
      return;
    }

    try {
      await fetch(`/api/transactions/${target.txId}`, { method: "DELETE" });
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
    } catch {
      // Bỏ qua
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
        setPinError(json.error || "Chưa tạo được nút ghim.");
        return;
      }
      setCustomPins((prev) => [...prev, json.pin as QuickPinItem]);
      setTitle("");
      setAmountInput("");
      playCoinTing();
    } catch {
      setPinError("Lỗi kết nối, thử lại nhé!");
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
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-muted-foreground">
          <Pin className="size-3 text-rose-500" />
          Ghi 1 chạm
        </span>
        <span className="text-[11px] font-bold text-muted-foreground">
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
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-[#EAE4DA] border-b-4 border-b-[#DCD3C4] bg-card px-3 py-1.5 text-xs font-extrabold text-foreground whitespace-nowrap transition-all hover:bg-[#FFF8EE] active:border-b-0 active:translate-y-[3px] disabled:opacity-60 cursor-pointer dark:border-[#2C3547] dark:border-b-[#151A24] dark:hover:bg-[#222938]"
              )}
            >
              {isBusy ? (
                <Loader2 className="size-3.5 animate-spin text-emerald-500" />
              ) : (
                <span className="text-sm leading-none">{pin.emoji}</span>
              )}
              <span>{pin.title}</span>
              <span className="rounded-full bg-[#FFE4EC] px-1.5 py-0.5 text-[10px] font-black text-rose-700 tabular-nums dark:bg-rose-950/70 dark:text-rose-200">
                {formatShortCompactVnd(pin.amount)}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setManageOpen(true)}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-2xl border-2 border-dashed border-emerald-300 bg-[#E8FBF3]/60 px-3 py-1.5 text-xs font-black text-emerald-700 whitespace-nowrap transition-all hover:bg-[#E8FBF3] active:scale-95 cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-300"
        >
          <Plus className="size-3.5" />
          <span>Ghim</span>
        </button>
      </div>

      {/* Thanh Hoàn tác (Undo) nổi 5 giây sau khi bấm ghim */}
      {undoToast && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] z-[82] mx-auto flex max-w-md items-center justify-between gap-2.5 rounded-2xl border-2 border-emerald-400 bg-[#1A202B] px-3.5 py-2.5 text-white shadow-xl animate-in fade-in-0 slide-in-from-bottom-2 duration-150 md:bottom-6"
        >
          <p className="truncate text-xs font-extrabold">
            Đã ghi {undoToast.label} ·{" "}
            <span className="text-rose-300 tabular-nums">
              -{formatVND(undoToast.amount)}
            </span>
          </p>
          <button
            type="button"
            onClick={() => void handleUndo()}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-amber-400 border-b-3 border-b-amber-500 bg-amber-300 px-2.5 py-1 text-xs font-black text-amber-950 active:border-b-0 active:translate-y-0.5 cursor-pointer"
          >
            <RotateCcw className="size-3.5" />
            Hoàn tác
          </button>
        </div>
      )}

      {/* Hộp thoại thêm / quản lý nút Ghim 1 chạm */}
      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-black">
                <Pin className="size-4.5 text-rose-500" />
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
                      "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 px-2.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer",
                      category === cat.id
                        ? "border-rose-400 bg-[#FFE4EC] text-rose-800 dark:bg-rose-950/70 dark:text-rose-200"
                        : "border-border bg-card text-muted-foreground"
                    )}
                  >
                    <span>{cat.emoji}</span>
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
