"use client";

import * as React from "react";
import {
  Banknote,
  Check,
  Landmark,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "cn";
import {
  useVoiceInput,
  VOICE_UNSUPPORTED_MESSAGE,
} from "@/src/hooks/use-voice-input";
import { formatVND } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  parseSmartInput,
  type SmartParsedItem,
} from "@/src/lib/smart-expense-parser";
import {
  EXPENSE_CATEGORIES,
  getTxCategoryMeta,
  INCOME_CATEGORIES,
  type TransactionDTO,
  type WalletDTO,
} from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";

const QUICK_TRY_SAMPLES = [
  "cơm 35k",
  "cà phê 25k, xăng 50k",
  "lương 5tr",
] as const;

export function WalletSourceIcon({
  type,
  className = "size-3.5 shrink-0",
}: {
  type: WalletDTO["type"];
  className?: string;
}) {
  if (type === "cash") {
    return <Banknote className={className} strokeWidth={1.9} />;
  }
  if (type === "bank") {
    return <Landmark className={className} strokeWidth={1.9} />;
  }
  return <Wallet className={className} strokeWidth={1.9} />;
}

export function WalletSourcePicker({
  wallets,
  walletId,
  onSelectWallet,
}: {
  wallets: WalletDTO[];
  walletId: string;
  onSelectWallet: (id: string) => void;
}) {
  if (wallets.length === 0) return null;
  const useThreeColGrid = wallets.length <= 3;

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Nguồn tiền
      </p>
      <div
        className={cn(
          useThreeColGrid
            ? "grid grid-cols-3 gap-2"
            : "flex gap-2 overflow-x-auto no-scrollbar pb-0.5"
        )}
      >
        {wallets.map((w) => {
          const active = walletId === w.id;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => onSelectWallet(w.id)}
              className={cn(
                "relative flex min-h-11 items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition-all active:scale-[0.98] cursor-pointer",
                !useThreeColGrid && "shrink-0 min-w-[112px]",
                active
                  ? "border-emerald-600 bg-emerald-50/80 text-emerald-950 ring-1 ring-emerald-600/20 dark:border-emerald-500 dark:bg-emerald-500/12 dark:text-emerald-100"
                  : "border-slate-200/80 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/70 dark:border-white/8 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-xl",
                  active
                    ? "bg-emerald-600/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-700/70 dark:text-slate-300"
                )}
              >
                <WalletSourceIcon type={w.type} className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                {w.name}
              </span>
              {active && (
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500">
                  <Check className="size-2.5 stroke-[3]" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface SmartInputPanelProps {
  open: boolean;
  wallets: WalletDTO[];
  walletId: string;
  onSelectWallet: (id: string) => void;
  occurredAtIso: string;
  onCloseSheet: () => void;
  onError: (msg: string | null) => void;
}

export function SmartInputPanel({
  open,
  wallets,
  walletId,
  onSelectWallet,
  occurredAtIso,
  onCloseSheet,
  onError,
}: SmartInputPanelProps) {
  const [rawText, setRawText] = React.useState("");
  const [items, setItems] = React.useState<SmartParsedItem[]>([]);
  const [voiceFallbackHint, setVoiceFallbackHint] = React.useState(false);
  const [voiceNoAmountHint, setVoiceNoAmountHint] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const voice = useVoiceInput({
    onTranscript: (text, isFinal) => {
      onError(null);
      setVoiceFallbackHint(false);
      setRawText(text);
      if (isFinal) {
        // Chỉ đổ kết quả đã tách ra preview khi nhận kết quả cuối (không bao giờ tự lưu)
        const parsed = parseSmartInput(text);
        setItems(parsed);
        setVoiceNoAmountHint(parsed.length === 0 && text.trim().length > 0);
      } else {
        setVoiceNoAmountHint(false);
      }
    },
  });

  const {
    listening: voiceListening,
    stopListening: stopVoiceListening,
    clearError: clearVoiceError,
  } = voice;

  React.useEffect(() => {
    if (!open) {
      if (voiceListening) stopVoiceListening();
      clearVoiceError();
      setRawText("");
      setItems([]);
      setVoiceFallbackHint(false);
      setVoiceNoAmountHint(false);
    }
  }, [open, voiceListening, stopVoiceListening, clearVoiceError]);

  function handleRawChange(nextText: string) {
    setRawText(nextText);
    onError(null);
    setVoiceNoAmountHint(false);
    setItems(parseSmartInput(nextText));
  }

  function handleMicClick() {
    if (!voice.supported) {
      setVoiceFallbackHint(true);
      return;
    }
    setVoiceFallbackHint(false);
    setVoiceNoAmountHint(false);
    voice.toggleListening();
  }

  function updateItem(id: string, patch: Partial<SmartParsedItem>) {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  const validItems = items.filter((it) => it.amount > 0 && it.title.trim().length > 0);
  const totalAmount = validItems.reduce((s, it) => s + it.amount, 0);

  async function handleSaveBatch() {
    if (validItems.length === 0 || saving) return;
    onError(null);
    setSaving(true);

    const selectedWallet =
      wallets.find((w) => w.id === walletId) ??
      wallets.find((w) => w.is_default) ??
      wallets[0] ??
      null;

    // Optimistic UI ngay lập tức cho từng khoản
    const nowIso = new Date().toISOString();
    const tempIds: string[] = [];
    for (let i = 0; i < validItems.length; i += 1) {
      const it = validItems[i];
      const tempId = `temp-batch-${Date.now()}-${i}`;
      tempIds.push(tempId);
      const optimisticTx: TransactionDTO = {
        id: tempId,
        user_id: "",
        wallet_id: selectedWallet?.id ?? null,
        wallet_name: selectedWallet?.name ?? null,
        wallet_color: selectedWallet?.color ?? null,
        type: it.type,
        amount: it.amount,
        category: it.category,
        note: it.title,
        occurred_at: occurredAtIso,
        created_at: nowIso,
      };
      window.dispatchEvent(
        new CustomEvent("tingvi:tx-optimistic", { detail: { tx: optimisticTx } })
      );
    }

    triggerSparkleBurst();
    onCloseSheet();

    try {
      const res = await fetch("/api/transactions/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_id: selectedWallet?.id ?? null,
          occurred_at: occurredAtIso,
          items: validItems.map((it) => ({
            title: it.title.trim(),
            amount: it.amount,
            type: it.type,
            category: it.category,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[SmartInputPanel] batch error:", json);
        const friendly = toFriendlyErrorMessage(
          json?.error ?? { status: res.status },
          "Chưa lưu được danh sách, bạn thử lại nhé."
        );
        for (const tempId of tempIds) {
          window.dispatchEvent(
            new CustomEvent("tingvi:tx-rollback", {
              detail: { tempId, error: friendly },
            })
          );
        }
        return;
      }

      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: {
            text: `Đã lưu ${validItems.length} khoản · ${formatVND(totalAmount)}`,
          },
        })
      );
      window.dispatchEvent(new CustomEvent("tingvi:quest-refresh"));
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
    } catch (err) {
      console.error("[SmartInputPanel] batch network error:", err);
      const friendly = toFriendlyErrorMessage(
        err,
        "Chưa lưu được danh sách, bạn thử lại nhé."
      );
      for (const tempId of tempIds) {
        window.dispatchEvent(
          new CustomEvent("tingvi:tx-rollback", {
            detail: { tempId, error: friendly },
          })
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
        {/* Ô nhập filled gọn đẹp tích hợp Micro ở góc phải */}
        <div className="space-y-2">
          <div
            className={cn(
              "relative flex items-center rounded-2xl border bg-slate-100/80 transition-all dark:bg-slate-800/70",
              voice.listening
                ? "border-rose-500 bg-white ring-2 ring-rose-500/20 dark:bg-slate-800"
                : "border-transparent focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/15 dark:focus-within:border-emerald-500 dark:focus-within:bg-slate-800"
            )}
          >
            <Sparkles className="pointer-events-none absolute left-3.5 size-4 text-emerald-600 dark:text-emerald-400" />
            <input
              autoFocus
              autoComplete="off"
              value={rawText}
              onChange={(e) => handleRawChange(e.target.value)}
              placeholder="VD: cơm 35k, cà phê 25k, lương 5tr"
              className="h-12 w-full bg-transparent pl-10 pr-12 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none dark:text-slate-50 dark:placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={handleMicClick}
              aria-label={voice.listening ? "Dừng ghi âm" : "Nói nhiều khoản"}
              className={cn(
                "absolute right-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl transition-all active:scale-95 cursor-pointer",
                voice.listening
                  ? "bg-rose-500 text-white animate-pulse shadow-sm shadow-rose-500/35"
                  : "bg-white text-slate-500 shadow-2xs hover:text-slate-900 dark:bg-slate-700/90 dark:text-slate-300 dark:hover:text-white"
              )}
            >
              {voice.listening ? (
                <Square className="size-3.5 fill-current" />
              ) : (
                <Mic className="size-4" strokeWidth={2} />
              )}
            </button>
          </div>

          {voice.listening && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-200"
            >
              <span
                aria-hidden="true"
                className="flex h-3.5 items-end gap-0.5 shrink-0"
              >
                <span className="w-0.5 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span className="w-0.5 h-3.5 rounded-full bg-rose-500 animate-pulse [animation-delay:120ms]" />
                <span className="w-0.5 h-2.5 rounded-full bg-rose-500 animate-pulse [animation-delay:240ms]" />
                <span className="w-0.5 h-3 rounded-full bg-rose-500 animate-pulse [animation-delay:360ms]" />
              </span>
              <span className="truncate">
                Đang nghe... (VD: cơm 35k, cà phê 25k)
              </span>
            </div>
          )}

          {voiceFallbackHint && (
            <p className="px-1 text-xs font-medium text-amber-700 dark:text-amber-300">
              {VOICE_UNSUPPORTED_MESSAGE}
            </p>
          )}

          {voice.error && !voice.listening && (
            <p className="px-1 text-xs font-medium text-rose-600 dark:text-rose-400">
              {voice.error}
            </p>
          )}

          {voiceNoAmountHint && !voice.listening && !voice.error && (
            <p className="px-1 text-xs font-medium text-amber-700 dark:text-amber-300">
              Chưa thấy số tiền trong câu vừa nói — bạn thêm số tiền (VD: 35k) hoặc bấm Mic nói lại nhé.
            </p>
          )}

          {/* Hàng chip thử nhanh siêu gọn ngay sát dưới ô nhập (ẩn ngay khi đã tách khoản) */}
          {items.length === 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                VD thử nhanh:
              </span>
              {QUICK_TRY_SAMPLES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handleRawChange(sample)}
                  className="inline-flex h-7 items-center rounded-full bg-slate-100 px-2.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 cursor-pointer dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
                >
                  {sample}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3 thẻ chọn nguồn tiền đều nhau */}
        <WalletSourcePicker
          wallets={wallets}
          walletId={walletId}
          onSelectWallet={onSelectWallet}
        />

        {/* Danh sách preview các khoản đã tách sắc nét */}
        {items.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Đã tách {items.length} khoản — chạm để chỉnh nhanh trước khi lưu
            </p>
            {items.map((item) => {
              const catList =
                item.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              const meta = getTxCategoryMeta(item.category, item.type);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] space-y-2.5 dark:border-white/8 dark:bg-slate-800/50 dark:shadow-none"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nextType =
                          item.type === "income" ? "expense" : "income";
                        const nextCat =
                          nextType === "income" ? "salary" : "food";
                        updateItem(item.id, { type: nextType, category: nextCat });
                      }}
                      className={cn(
                        "h-8 shrink-0 rounded-xl px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
                        item.type === "income"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                      )}
                    >
                      {item.type === "income" ? "Thu" : "Chi"}
                    </button>

                    <Input
                      value={item.title}
                      onChange={(e) =>
                        updateItem(item.id, { title: e.target.value })
                      }
                      className="h-8 flex-1 rounded-xl px-2.5 text-xs font-semibold"
                    />

                    <MoneyInput
                      value={String(item.amount)}
                      onValueChange={(v) =>
                        updateItem(item.id, {
                          amount: Math.max(0, Math.round(Number(v) || 0)),
                        })
                      }
                      className="h-8 w-24 rounded-xl px-2.5 text-right text-xs font-bold tabular-nums"
                    />

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Bỏ khoản này"
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>

                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {catList.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => updateItem(item.id, { category: c.id })}
                        className={cn(
                          "inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-[11px] font-medium transition-colors cursor-pointer",
                          item.category === c.id
                            ? "bg-emerald-600 text-white font-semibold"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-700/60 dark:text-slate-300"
                        )}
                      >
                        <span>{c.label}</span>
                      </button>
                    ))}
                    <span className="sr-only">{meta.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Nút CTA cao h-12 cố định dưới đáy */}
      <div className="sticky bottom-0 z-10 border-t border-slate-200/70 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5 dark:border-white/8">
        <button
          type="button"
          disabled={saving || validItems.length === 0}
          onClick={() => void handleSaveBatch()}
          className={cn(
            "inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-all tabular-nums",
            validItems.length > 0
              ? "bg-emerald-600 text-white shadow-[0_8px_20px_-6px_rgba(5,150,105,0.5)] hover:bg-emerald-700 active:scale-[0.99] cursor-pointer disabled:opacity-70 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              : "bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500"
          )}
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>
            {validItems.length > 0
              ? `Lưu ${validItems.length} khoản · ${formatVND(totalAmount)}`
              : "Nhập hoặc nói để tách khoản"}
          </span>
        </button>
      </div>
    </div>
  );
}
