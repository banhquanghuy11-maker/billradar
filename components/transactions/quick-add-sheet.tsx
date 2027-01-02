"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  Copy,
  Loader2,
  Mic,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Zap,
} from "lucide-react";
import { cn } from "cn";
import {
  useVoiceInput,
  VOICE_UNSUPPORTED_MESSAGE,
} from "@/src/hooks/use-voice-input";
import { formatVND } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { getPersonaConfig } from "@/src/lib/persona-config";
import { parseQuickTransaction } from "@/src/lib/tx-quick-parse";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type TransactionDTO,
  type WalletDTO,
} from "@/src/lib/wallets";
import type { TransactionType } from "@/types/database";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { notifyCoinReward } from "@/components/mascot/mascot-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { SmartInputPanel, WalletSourceIcon } from "./smart-input-panel";

const QUICK_AMOUNT_PICKS = [
  { value: 20_000, label: "20k" },
  { value: 50_000, label: "50k" },
  { value: 100_000, label: "100k" },
  { value: 200_000, label: "200k" },
];

export interface QuickAddSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets?: WalletDTO[];
  editingTx?: TransactionDTO | null;
  initialDate?: string | null;
  onSwitchToRecurring?: () => void;
  onSaved?: (tx: TransactionDTO) => void;
}

/**
 * Bottom Sheet Chibi "Ghi chi tiêu / thu nhập 3 giây":
 * - 2 tab ở trên cùng: "Chi / Thu" (mặc định) và "Hóa đơn định kỳ"
 * - Ô nhập nhanh 1 dòng tự tách số tiền, loại Thu/Chi và gợi ý danh mục
 * - Chip danh mục emoji tròn dễ thương, chọn Ví 1 chạm, nút gợi ý 20k/50k/100k/200k
 * - Optimistic UI cập nhật giao diện tức thì + hiệu ứng lấp lánh
 */
export function QuickAddSheet({
  open,
  onOpenChange,
  wallets: externalWallets,
  editingTx = null,
  initialDate = null,
  onSwitchToRecurring,
  onSaved,
}: QuickAddSheetProps) {
  const { userPersona } = useUserPrefs();
  const personaIncomeSources = React.useMemo(
    () => getPersonaConfig(userPersona).incomeSources,
    [userPersona]
  );
  const [selectedIncomeSourceId, setSelectedIncomeSourceId] = React.useState<
    string | null
  >(null);
  const [wallets, setWallets] = React.useState<WalletDTO[]>(
    externalWallets ?? []
  );
  const [quickInput, setQuickInput] = React.useState("");
  const [txType, setTxType] = React.useState<TransactionType>("expense");
  const [amountInput, setAmountInput] = React.useState("");
  const [category, setCategory] = React.useState<string>("food");
  const [note, setNote] = React.useState("");
  const [walletId, setWalletId] = React.useState<string>("");
  const [dateInput, setDateInput] = React.useState<string>("");
  const [inputMode, setInputMode] = React.useState<"smart" | "manual">("smart");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [voiceFallbackHint, setVoiceFallbackHint] = React.useState(false);

  const manualTypeRef = React.useRef(false);
  const manualCategoryRef = React.useRef(false);

  const voice = useVoiceInput({
    onTranscript: (text, isFinal) => {
      setVoiceFallbackHint(false);
      setErrorMessage(null);
      if (isFinal) {
        handleQuickInputChange(text);
      } else {
        setQuickInput(text);
      }
    },
  });

  const {
    listening: voiceListening,
    stopListening: stopVoiceListening,
    clearError: clearVoiceError,
  } = voice;

  // Dừng ghi âm nếu đóng sheet
  React.useEffect(() => {
    if (!open) {
      if (voiceListening) stopVoiceListening();
      clearVoiceError();
      setVoiceFallbackHint(false);
    }
  }, [open, voiceListening, stopVoiceListening, clearVoiceError]);

  React.useEffect(() => {
    if (externalWallets && externalWallets.length > 0) {
      setWallets(externalWallets);
    }
  }, [externalWallets]);

  // Tải danh sách ví nếu chưa có sẵn khi mở sheet
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/wallets", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.wallets) return;
        const list = json.wallets as WalletDTO[];
        setWallets(list);
        setWalletId((prev) => {
          if (prev && list.some((w) => w.id === prev)) return prev;
          const def = list.find((w) => w.is_default) ?? list[0];
          return def?.id ?? "";
        });
      })
      .catch(() => {
        // Giữ nguyên danh sách hiện có
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Chỉ reset / điền dữ liệu khi sheet mở mới (không bao giờ xóa chữ khi wallets tải xong ở nền)
  const prevSheetKeyRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!open) {
      prevSheetKeyRef.current = "";
      return;
    }
    const sheetKey = `${editingTx?.id ?? "new"}|${initialDate ?? ""}`;
    if (prevSheetKeyRef.current === sheetKey) return;
    prevSheetKeyRef.current = sheetKey;

    setErrorMessage(null);
    manualTypeRef.current = Boolean(editingTx);
    manualCategoryRef.current = Boolean(editingTx);

    if (editingTx) {
      setInputMode("manual");
      setQuickInput("");
      setTxType(editingTx.type);
      setAmountInput(String(editingTx.amount));
      setCategory(editingTx.category);
      setNote(editingTx.note ?? "");
      setWalletId(editingTx.wallet_id ?? "");
      try {
        const dStr = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Ho_Chi_Minh",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(editingTx.occurred_at));
        setDateInput(dStr);
      } catch {
        setDateInput("");
      }
    } else {
      setQuickInput("");
      setTxType("expense");
      setAmountInput("");
      setCategory("food");
      setNote("");
      setSelectedIncomeSourceId(null);
      setDateInput(initialDate || "");
      setWalletId((prev) => {
        if (prev) return prev;
        const def = wallets.find((w) => w.is_default) ?? wallets[0];
        return def?.id ?? "";
      });
    }
  }, [open, editingTx, initialDate, wallets]);

  function handleQuickInputChange(value: string) {
    setQuickInput(value);
    setErrorMessage(null);

    const parsed = parseQuickTransaction(value);
    if (!manualTypeRef.current) {
      setTxType(parsed.type);
    }
    if (parsed.amount !== null) {
      setAmountInput(String(parsed.amount));
    }
    if (!manualCategoryRef.current) {
      const effectiveType = manualTypeRef.current ? txType : parsed.type;
      if (effectiveType === parsed.type) {
        setCategory(parsed.category);
      }
    }
    if (parsed.note) {
      setNote(parsed.note);
    } else if (!value.trim()) {
      setNote("");
    }
  }

  function handleSwitchType(nextType: TransactionType) {
    manualTypeRef.current = true;
    setTxType(nextType);
    const list =
      nextType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0].id);
    }
  }

  function resolveOccurredAtIso(): string {
    if (dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      const nowVn = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      if (dateInput === nowVn) {
        return new Date().toISOString();
      }
      return `${dateInput}T12:00:00+07:00`;
    }
    return new Date().toISOString();
  }

  async function handleDuplicateEditing() {
    if (!editingTx) return;
    const amount = Math.round(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMessage("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }
    const selectedWallet =
      wallets.find((w) => w.id === walletId) ??
      wallets.find((w) => w.is_default) ??
      wallets[0] ??
      null;

    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: txType,
          amount,
          category,
          note: note.trim(),
          wallet_id: selectedWallet?.id ?? null,
          occurred_at: new Date().toISOString(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.transaction) {
        console.error("[QuickAddSheet] duplicate error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa nhân bản được giao dịch, bạn thử lại nhé."
          )
        );
        return;
      }
      triggerSparkleBurst();
      if (json.coin_reward?.granted > 0) notifyCoinReward(json.coin_reward);
      onOpenChange(false);
      onSaved?.(json.transaction as TransactionDTO);
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
    } catch (err) {
      console.error("[QuickAddSheet] duplicate network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa nhân bản được giao dịch, bạn thử lại nhé.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEditing() {
    if (!editingTx) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/transactions/${editingTx.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        console.error("[QuickAddSheet] delete error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa xóa được giao dịch, bạn thử lại nhé."
          )
        );
        return;
      }
      onOpenChange(false);
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
    } catch (err) {
      console.error("[QuickAddSheet] delete network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa xóa được giao dịch, bạn thử lại nhé.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const amount = Math.round(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMessage("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }

    const selectedWallet =
      wallets.find((w) => w.id === walletId) ??
      wallets.find((w) => w.is_default) ??
      wallets[0] ??
      null;

    // Trường hợp SỬA giao dịch đã có
    if (editingTx) {
      setSaving(true);
      const occurredAtIso = resolveOccurredAtIso();
      try {
        const res = await fetch(`/api/transactions/${editingTx.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: txType,
            amount,
            category,
            note: note.trim(),
            wallet_id: selectedWallet?.id ?? null,
            occurred_at: occurredAtIso,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          console.error("[QuickAddSheet] patch error:", json);
          setErrorMessage(
            toFriendlyErrorMessage(
              json?.error ?? { status: res.status },
              "Chưa sửa được giao dịch, bạn thử lại nhé."
            )
          );
          return;
        }
        const updatedTx: TransactionDTO = {
          ...editingTx,
          type: txType,
          amount,
          category,
          note: note.trim(),
          wallet_id: selectedWallet?.id ?? null,
          wallet_name: selectedWallet?.name ?? null,
          wallet_color: selectedWallet?.color ?? null,
          occurred_at: occurredAtIso,
        };
        triggerSparkleBurst();
        onOpenChange(false);
        onSaved?.(updatedTx);
        window.dispatchEvent(
          new CustomEvent("tingvi:tx-changed", { detail: { tx: updatedTx } })
        );
      } catch (err) {
        console.error("[QuickAddSheet] patch network error:", err);
        setErrorMessage(
          toFriendlyErrorMessage(err, "Chưa sửa được giao dịch, bạn thử lại nhé.")
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    // Trường hợp THÊM MỚI -> Optimistic UI ngay lập tức trong 0ms!
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    const occurredAtIso = resolveOccurredAtIso();
    const optimisticTx: TransactionDTO = {
      id: tempId,
      user_id: "",
      wallet_id: selectedWallet?.id ?? null,
      wallet_name: selectedWallet?.name ?? null,
      wallet_color: selectedWallet?.color ?? null,
      type: txType,
      amount,
      category,
      note: note.trim(),
      occurred_at: occurredAtIso,
      created_at: nowIso,
    };

    // Đóng sheet & bung hiệu ứng lấp lánh ngay lập tức
    onOpenChange(false);
    triggerSparkleBurst();
    window.dispatchEvent(
      new CustomEvent("tingvi:tx-optimistic", {
        detail: { tx: optimisticTx },
      })
    );
    // Gửi lưu thật ở nền
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: txType,
          amount,
          category,
          note: note.trim(),
          wallet_id: selectedWallet?.id ?? null,
          occurred_at: occurredAtIso,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.transaction) {
        console.error("[QuickAddSheet] create error:", json);
        window.dispatchEvent(
          new CustomEvent("tingvi:tx-rollback", {
            detail: {
              tempId,
              error: toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chưa lưu được khoản vừa ghi, bạn thử lại nhé."
              ),
            },
          })
        );
        return;
      }

      const savedTx = json.transaction as TransactionDTO;
      if (json.coin_reward?.granted > 0) {
        notifyCoinReward(json.coin_reward);
      }
      if (json.budget_alert) {
        window.dispatchEvent(
          new CustomEvent("tingvi:budget-alert", { detail: json.budget_alert })
        );
      }
      window.dispatchEvent(new CustomEvent("tingvi:quest-refresh"));
      onSaved?.(savedTx);
      window.dispatchEvent(
        new CustomEvent("tingvi:tx-confirmed", {
          detail: { tempId, tx: savedTx, wallet: json.wallet ?? null },
        })
      );
    } catch (err) {
      console.error("[QuickAddSheet] create network error:", err);
      window.dispatchEvent(
        new CustomEvent("tingvi:tx-rollback", {
          detail: {
            tempId,
            error: toFriendlyErrorMessage(
              err,
              "Chưa lưu được khoản vừa ghi, bạn thử lại nhé."
            ),
          },
        })
      );
    }
  }

  const categories =
    txType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const numericAmount = Number(amountInput);
  const hasValidAmount = Number.isFinite(numericAmount) && numericAmount > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        {/* Đầu Bottom Sheet + thanh chọn chế độ 3 ô đều nhau */}
        <div className="shrink-0 space-y-2.5 px-4 pt-2 pb-2 md:px-5 md:pt-5">
          <DialogHeader className="pr-10">
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300">
                <Zap className="size-4" />
              </span>
              <span>{editingTx ? "Sửa giao dịch" : "Ghi nhanh 3 giây"}</span>
            </DialogTitle>
          </DialogHeader>

          {!editingTx && (
            <div
              role="tablist"
              aria-label="Chế độ ghi giao dịch"
              className={cn(
                "grid gap-1 rounded-xl border border-border/80 bg-muted/60 p-1",
                onSwitchToRecurring ? "grid-cols-3" : "grid-cols-2"
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={inputMode === "smart"}
                onClick={() => setInputMode("smart")}
                className={cn(
                  "inline-flex min-h-9 items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-bold whitespace-nowrap transition-all cursor-pointer",
                  inputMode === "smart"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Sparkles className="size-3.5 shrink-0" />
                <span>Ghi nhanh</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={inputMode === "manual"}
                onClick={() => setInputMode("manual")}
                className={cn(
                  "inline-flex min-h-9 items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-bold whitespace-nowrap transition-all cursor-pointer",
                  inputMode === "manual"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <SlidersHorizontal className="size-3.5 shrink-0" />
                <span>Thủ công</span>
              </button>
              {onSwitchToRecurring && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => {
                    onOpenChange(false);
                    onSwitchToRecurring();
                  }}
                  className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-bold text-muted-foreground whitespace-nowrap transition-all hover:bg-card/60 hover:text-foreground cursor-pointer"
                >
                  <CalendarClock className="size-3.5 shrink-0" />
                  <span>Định kỳ</span>
                </button>
              )}
            </div>
          )}
        </div>

        {!editingTx && inputMode === "smart" ? (
          <SmartInputPanel
            open={open}
            wallets={wallets}
            walletId={walletId}
            onSelectWallet={setWalletId}
            occurredAtIso={resolveOccurredAtIso()}
            onCloseSheet={() => onOpenChange(false)}
            onError={setErrorMessage}
          />
        ) : (
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {/* Ô nhập nhanh 1 dòng thông minh + Nút Micro giọng nói 1 chạm */}
            {!editingTx && (
              <div className="space-y-1.5">
                <div className="relative flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Sparkles className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400" />
                    <Input
                      value={quickInput}
                      onChange={(e) => handleQuickInputChange(e.target.value)}
                      placeholder="VD: cơm 35k, cà phê 25k, lương 5tr"
                      className={cn(
                        "h-11 rounded-xl border bg-card pl-9 text-sm font-semibold placeholder:font-normal focus-visible:border-emerald-500",
                        voice.listening
                          ? "border-rose-400 ring-2 ring-rose-400/25"
                          : "border-border/90"
                      )}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!voice.supported) {
                        setVoiceFallbackHint(true);
                        return;
                      }
                      setVoiceFallbackHint(false);
                      voice.toggleListening();
                    }}
                    aria-label={
                      voice.listening
                        ? "Dừng nghe giọng nói"
                        : "Nói để ghi chi tiêu"
                    }
                    title="Nói là ghi"
                    className={cn(
                      "relative inline-flex size-11 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 cursor-pointer",
                      voice.listening
                        ? "border-rose-600 bg-rose-500 text-white animate-pulse ring-4 ring-rose-500/25"
                        : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/80"
                    )}
                  >
                    {voice.listening ? (
                      <Square className="size-4 fill-current" />
                    ) : (
                      <Mic className="size-5" strokeWidth={1.9} />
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
              </div>
            )}

            {/* Gạt Chi tiêu / Thu nhập + Ô số tiền nổi bật */}
            <div className="grid grid-cols-[auto_1fr] items-center gap-2">
              <div className="flex rounded-2xl border-2 border-border bg-muted/50 p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchType("expense")}
                  className={cn(
                    "min-h-9 rounded-xl px-3 text-xs font-black transition-all cursor-pointer",
                    txType === "expense"
                      ? "bg-rose-500 text-white shadow-xs"
                      : "text-muted-foreground"
                  )}
                >
                  Chi
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchType("income")}
                  className={cn(
                    "min-h-9 rounded-xl px-3 text-xs font-black transition-all cursor-pointer",
                    txType === "income"
                      ? "bg-emerald-500 text-white shadow-xs"
                      : "text-muted-foreground"
                  )}
                >
                  Thu
                </button>
              </div>

              <div className="relative">
                <MoneyInput
                  placeholder="0"
                  value={amountInput}
                  onValueChange={setAmountInput}
                  className={cn(
                    "h-11 rounded-2xl border-2 pr-8 text-right text-lg font-black tabular-nums",
                    txType === "income"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  )}
                  required
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-black text-muted-foreground">
                  đ
                </span>
              </div>
            </div>

            {/* 4 nút chọn nhanh số tiền gợi ý */}
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_AMOUNT_PICKS.map((pick) => {
                const selected = Number(amountInput) === pick.value;
                return (
                  <button
                    key={pick.value}
                    type="button"
                    onClick={() => setAmountInput(String(pick.value))}
                    className={cn(
                      "min-h-9 rounded-full border-2 border-b-3 px-2 py-1 text-xs font-black tabular-nums transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                      selected
                        ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                        : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/60 dark:border-b-[#151A28]"
                    )}
                  >
                    {pick.label}
                  </button>
                );
              })}
            </div>

            {/* Dải chip nguồn thu theo đối tượng (khi chọn Thu) hoặc danh mục chi */}
            {txType === "income" ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                  Nguồn thu gợi ý
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {personaIncomeSources.map((src) => {
                    const active =
                      selectedIncomeSourceId === src.id ||
                      note.trim().toLowerCase() === src.label.toLowerCase();
                    return (
                      <button
                        key={src.id}
                        type="button"
                        onClick={() => {
                          manualCategoryRef.current = true;
                          setSelectedIncomeSourceId(src.id);
                          setCategory(src.txCategory);
                          setNote(src.label);
                        }}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-b-3 px-3 py-1 text-xs font-extrabold transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                          active
                            ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                            : "border-emerald-200 border-b-emerald-300 bg-[#E8FBF3] text-emerald-900 dark:border-emerald-800 dark:border-b-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200"
                        )}
                      >
                        <span>{src.emoji}</span>
                        <span>{src.label}</span>
                      </button>
                    );
                  })}
                  {INCOME_CATEGORIES.filter((c) => c.id === "other_income").map(
                    (cat) => {
                      const active =
                        selectedIncomeSourceId === null &&
                        category === cat.id &&
                        !personaIncomeSources.some(
                          (s) => s.label.toLowerCase() === note.trim().toLowerCase()
                        );
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            manualCategoryRef.current = true;
                            setSelectedIncomeSourceId(null);
                            setCategory(cat.id);
                          }}
                          className={cn(
                            "inline-flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-extrabold transition-all active:scale-95 cursor-pointer",
                            active
                              ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                              : "border-border bg-card text-foreground hover:bg-muted/50"
                          )}
                        >
                          <span>{cat.emoji}</span>
                          <span>{cat.label}</span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                  Danh mục
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          manualCategoryRef.current = true;
                          setCategory(cat.id);
                        }}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-extrabold transition-all active:scale-95 cursor-pointer",
                          active
                            ? "border-rose-400 bg-[#FFE4EC] text-rose-800 dark:border-rose-500 dark:bg-rose-950/70 dark:text-rose-200"
                            : "border-border bg-card text-foreground hover:bg-muted/50"
                        )}
                      >
                        <span>{cat.emoji}</span>
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Dải chọn Ví 1 chạm */}
            {wallets.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Chọn ví
                </p>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {wallets.map((w) => {
                    const active = walletId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWalletId(w.id)}
                        className={cn(
                          "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap transition-colors active:scale-95 cursor-pointer",
                          active
                            ? "border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/80 dark:bg-emerald-500/15 dark:text-emerald-200"
                            : "border-border/80 bg-card text-foreground hover:bg-muted/50"
                        )}
                      >
                        <WalletSourceIcon
                          type={w.type}
                          className={cn(
                            "size-3.5 shrink-0",
                            active
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground"
                          )}
                        />
                        <span>{w.name}</span>
                        {active && (
                          <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ô ghi chú gọn + chọn ngày */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú ngắn (không bắt buộc)..."
                maxLength={120}
                className="h-10 rounded-2xl border-2 text-base font-semibold md:text-sm"
              />
              <Input
                type="date"
                aria-label="Ngày giao dịch"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="h-10 rounded-2xl border-2 text-sm font-bold sm:w-40"
              />
            </div>
          </div>

          {/* Nút Lưu ngay (kèm Nhân bản & Xóa khi đang sửa) cố định dưới đáy */}
          <div className="sticky bottom-0 z-10 space-y-2 border-t border-border/80 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5">
            {editingTx && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void handleDuplicateEditing()}
                >
                  <Copy className="size-3.5" />
                  Nhân bản
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => void handleDeleteEditing()}
                >
                  <Trash2 className="size-3.5" />
                  Xóa khoản này
                </Button>
              </div>
            )}
            <button
              type="submit"
              disabled={saving || !hasValidAmount}
              className={cn(
                "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-all tabular-nums",
                hasValidAmount
                  ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700 active:scale-[0.99] cursor-pointer disabled:opacity-70 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  : "border border-slate-200/80 bg-slate-100 text-slate-400 cursor-not-allowed dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-500"
              )}
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              <span>
                {editingTx
                  ? "Lưu thay đổi"
                  : hasValidAmount
                    ? `Lưu khoản · ${txType === "income" ? "+" : "-"}${formatVND(numericAmount)}`
                    : "Nhập số tiền để lưu"}
              </span>
            </button>
          </div>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
