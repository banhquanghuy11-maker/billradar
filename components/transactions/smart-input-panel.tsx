"use client";

import * as React from "react";
import { Check, Loader2, Mic, Sparkles, Square, X } from "lucide-react";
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
  getWalletVisual,
  INCOME_CATEGORIES,
  type TransactionDTO,
  type WalletDTO,
} from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";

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
            text: `Đã lưu nhanh ${validItems.length} khoản (${formatVND(totalAmount)}) ✨`,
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
      <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-3 md:px-5">
        {/* Ô nhập 1 dòng + Nút Mic */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Sparkles className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-amber-500" />
              <Input
                autoFocus
                autoComplete="off"
                value={rawText}
                onChange={(e) => handleRawChange(e.target.value)}
                placeholder="VD: cơm 35k, cà phê 25k, đổ xăng 50k"
                className={cn(
                  "h-11 rounded-2xl border-2 bg-[#FFFDF7] pl-9 text-sm font-bold dark:bg-[#171C2A]",
                  voice.listening
                    ? "border-rose-400 ring-2 ring-rose-300/40"
                    : "border-amber-200 dark:border-amber-900/70"
                )}
              />
            </div>

            <button
              type="button"
              onClick={handleMicClick}
              aria-label={voice.listening ? "Dừng ghi âm" : "Nói nhiều khoản"}
              className={cn(
                "inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-b-4 transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
                voice.listening
                  ? "border-rose-600 border-b-rose-700 bg-rose-500 text-white animate-pulse"
                  : "border-rose-200 border-b-rose-300 bg-[#FFE4EC] text-rose-600 dark:border-rose-800 dark:border-b-rose-950 dark:bg-rose-950/60 dark:text-rose-300"
              )}
            >
              {voice.listening ? (
                <Square className="size-4 fill-current" />
              ) : (
                <Mic className="size-5" />
              )}
            </button>
          </div>

          {voice.listening && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50/75 px-2.5 py-1.5 text-xs font-extrabold text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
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
              <span className="truncate">Đang nghe... (VD: Cơm 35k)</span>
            </div>
          )}

          {voiceFallbackHint && (
            <p className="px-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              {VOICE_UNSUPPORTED_MESSAGE}
            </p>
          )}

          {voice.error && !voice.listening && (
            <p className="px-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
              {voice.error}
            </p>
          )}

          {voiceNoAmountHint && !voice.listening && !voice.error && (
            <p className="px-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              Chưa thấy số tiền trong câu vừa nói — bạn thêm số tiền (VD: 35k) hoặc bấm Mic nói lại nhé.
            </p>
          )}
        </div>

        {/* Ví thanh toán 1 chạm */}
        {wallets.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {wallets.map((w) => {
              const active = walletId === w.id;
              const vis = getWalletVisual(w.color, w.type);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWallet(w.id)}
                  className={cn(
                    "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                    active
                      ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                      : "border-border bg-card text-foreground"
                  )}
                >
                  <span>{vis.emoji}</span>
                  <span>{w.name}</span>
                  {active && <Check className="size-3 text-emerald-600" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Xem trước trực tiếp các khoản vừa tách (luôn chờ xác nhận, không tự lưu) */}
        {items.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-border bg-muted/25 px-3.5 py-5 text-center space-y-1.5">
            <p className="text-xs font-black text-foreground">
              {voice.listening
                ? "Đang nhận diện giọng nói của bạn..."
                : "Gõ hoặc nói liền nhiều khoản 1 lúc — TingVí tự tách tức thì!"}
            </p>
            <p className="text-[11px] font-semibold text-muted-foreground">
              Hỗ trợ: 35 ca, năm chục, hai lăm nghìn, một trăm rưỡi, 2 xị, hai triệu rưỡi...
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] font-black text-muted-foreground">
              Đã tách được {items.length} khoản — xem nhanh hoặc chạm để sửa trước khi lưu:
            </p>
            {items.map((item) => {
              const catList =
                item.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              const meta = getTxCategoryMeta(item.category, item.type);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border-2 border-border bg-card p-2.5 space-y-2"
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
                        "shrink-0 rounded-xl px-2 py-1 text-[10px] font-black cursor-pointer",
                        item.type === "income"
                          ? "bg-emerald-500 text-white"
                          : "bg-rose-500 text-white"
                      )}
                    >
                      {item.type === "income" ? "Thu" : "Chi"}
                    </button>

                    <Input
                      value={item.title}
                      onChange={(e) =>
                        updateItem(item.id, { title: e.target.value })
                      }
                      className="h-8 flex-1 rounded-xl border px-2 text-xs font-extrabold"
                    />

                    <MoneyInput
                      value={String(item.amount)}
                      onValueChange={(v) =>
                        updateItem(item.id, {
                          amount: Math.max(0, Math.round(Number(v) || 0)),
                        })
                      }
                      className="h-8 w-24 rounded-xl border px-2 text-right text-xs font-black tabular-nums"
                    />

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Bỏ khoản này"
                      className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>

                  <div className="flex gap-1 overflow-x-auto no-scrollbar">
                    {catList.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => updateItem(item.id, { category: c.id })}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold cursor-pointer",
                          item.category === c.id
                            ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                            : "border-border bg-muted/30 text-muted-foreground"
                        )}
                      >
                        <span>{c.emoji}</span>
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

      {/* Nút Lưu X khoản cố định dưới đáy */}
      <div className="sticky bottom-0 z-10 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5">
        <Button
          type="button"
          size="lg"
          disabled={saving || validItems.length === 0}
          onClick={() => void handleSaveBatch()}
          className="w-full"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>
            {validItems.length > 0
              ? `Lưu ${validItems.length} khoản (Tổng ${formatVND(totalAmount)})`
              : "Nhập hoặc nói để tách khoản"}
          </span>
        </Button>
      </div>
    </div>
  );
}
