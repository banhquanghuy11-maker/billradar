"use client";

import * as React from "react";
import { AlertCircle, ArrowLeftRight, Loader2, Trash2 } from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { PRO_LIMIT_REACHED_CODE } from "@/src/lib/pro-entitlements";
import {
  getWalletVisual,
  WALLET_COLOR_OPTIONS,
  type WalletColorKey,
  type WalletDTO,
} from "@/src/lib/wallets";
import type { WalletType } from "@/types/database";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import { Switch } from "@/components/ui/switch";

const WALLET_TYPE_OPTIONS: Array<{
  value: WalletType;
  label: string;
  emoji: string;
}> = [
  { value: "cash", label: "Tiền mặt", emoji: "💵" },
  { value: "bank", label: "Ngân hàng", emoji: "🏦" },
  { value: "ewallet", label: "Ví điện tử", emoji: "📱" },
  { value: "other", label: "Khác", emoji: "🐷" },
];

const TRANSFER_PICKS = [100_000, 200_000, 500_000, 1_000_000];

interface WalletFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingWallet: WalletDTO | null;
  canDelete: boolean;
  onOptimisticSave: (wallet: WalletDTO, isEdit: boolean) => void;
  onOptimisticDelete: (walletId: string) => void;
  onSynced: () => void;
}

export function WalletFormDialog({
  open,
  onOpenChange,
  editingWallet,
  canDelete,
  onOptimisticSave,
  onOptimisticDelete,
  onSynced,
}: WalletFormDialogProps) {
  const { openUpsell } = usePro();
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<WalletType>("cash");
  const [balance, setBalance] = React.useState("0");
  const [color, setColor] = React.useState<WalletColorKey>("emerald");
  const [isDefault, setIsDefault] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingWallet) {
      setName(editingWallet.name);
      setType(editingWallet.type);
      setBalance(String(Math.round(editingWallet.balance)));
      setColor(editingWallet.color);
      setIsDefault(editingWallet.is_default);
    } else {
      setName("");
      setType("other");
      setBalance("0");
      setColor("amber");
      setIsDefault(false);
    }
  }, [open, editingWallet]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Nhập tên ví nhé!");
      return;
    }
    const bal = Math.round(Number(balance || "0"));
    if (!Number.isFinite(bal)) {
      setError("Số dư không hợp lệ.");
      return;
    }

    const nowIso = new Date().toISOString();
    if (editingWallet) {
      onOptimisticSave(
        {
          ...editingWallet,
          name: trimmed,
          type,
          balance: bal,
          color,
          is_default: isDefault,
          updated_at: nowIso,
        },
        true
      );
    }

    setSaving(true);
    try {
      const url = editingWallet
        ? `/api/wallets/${editingWallet.id}`
        : "/api/wallets";
      const res = await fetch(url, {
        method: editingWallet ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          type,
          balance: bal,
          color,
          is_default: isDefault,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403 && json.code === PRO_LIMIT_REACHED_CODE) {
          onOpenChange(false);
          openUpsell("wallets");
          return;
        }
        console.error("[WalletFormDialog] save error:", json);
        setError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa lưu được ví, bạn thử lại nhé."
          )
        );
        onSynced();
        return;
      }

      if (json.wallet) {
        onOptimisticSave(json.wallet as WalletDTO, Boolean(editingWallet));
      }
      playCoinTing();
      triggerSparkleBurst();
      onOpenChange(false);
      onSynced();
    } catch (err) {
      console.error("[WalletFormDialog] save network error:", err);
      setError(toFriendlyErrorMessage(err, "Chưa lưu được ví, bạn thử lại nhé."));
      onSynced();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingWallet) return;
    setDeleting(true);
    onOptimisticDelete(editingWallet.id);
    try {
      const res = await fetch(`/api/wallets/${editingWallet.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        console.error("[WalletFormDialog] delete error:", json);
        setError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa xóa được ví này, bạn thử lại nhé."
          )
        );
        onSynced();
        return;
      }
      onOpenChange(false);
      onSynced();
    } catch (err) {
      console.error("[WalletFormDialog] delete network error:", err);
      setError(toFriendlyErrorMessage(err, "Chưa xóa được ví, bạn thử lại nhé."));
      onSynced();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              {editingWallet ? "Chỉnh sửa ví" : "Thêm ví mới"}
            </DialogTitle>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
            {error && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1">
              <Label htmlFor="wallet-name" className="text-xs font-extrabold">
                Tên ví
              </Label>
              <Input
                id="wallet-name"
                autoComplete="off"
                placeholder="VD: MB Bank, MoMo, Tiền mặt..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                className="h-11 font-extrabold"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="wallet-bal" className="text-xs font-extrabold">
                Số dư hiện có (đ)
              </Label>
              <MoneyInput
                id="wallet-bal"
                autoComplete="off"
                value={balance}
                onValueChange={setBalance}
                placeholder="0"
                className="h-11 text-base font-black tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {WALLET_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setType(opt.value)}
                  className={cn(
                    "min-h-9 rounded-2xl border-2 px-2.5 text-xs font-extrabold cursor-pointer",
                    type === opt.value
                      ? "border-emerald-500 bg-[#E8FBF3] text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "border-border bg-card text-foreground"
                  )}
                >
                  {opt.emoji} {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {WALLET_COLOR_OPTIONS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-label={c.label}
                  onClick={() => setColor(c.key)}
                  className={cn(
                    "size-8 rounded-full border-2 transition-transform cursor-pointer",
                    c.swatchClass,
                    color === c.key
                      ? "scale-110 border-foreground ring-2 ring-emerald-400/50"
                      : "border-white dark:border-slate-800"
                  )}
                />
              ))}
            </div>

            <div className="flex items-center justify-between rounded-2xl border-2 border-border bg-muted/30 px-3 py-2">
              <Label htmlFor="wallet-default" className="text-xs font-extrabold">
                Đặt làm ví mặc định khi ghi chi
              </Label>
              <Switch
                id="wallet-default"
                checked={isDefault}
                onCheckedChange={setIsDefault}
              />
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
            {editingWallet && canDelete && (
              <Button
                type="button"
                variant="outline"
                disabled={deleting || saving}
                onClick={() => void handleDelete()}
                className="shrink-0 text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900"
              >
                {deleting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
              </Button>
            )}
            <Button type="submit" size="lg" disabled={saving} className="flex-1">
              {saving && <Loader2 className="size-4 animate-spin" />}
              {editingWallet ? "Lưu ví" : "Tạo ví mới"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface WalletTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: WalletDTO[];
  onOptimisticTransfer: (fromId: string, toId: string, amount: number) => void;
  onSynced: () => void;
}

export function WalletTransferDialog({
  open,
  onOpenChange,
  wallets,
  onOptimisticTransfer,
  onSynced,
}: WalletTransferDialogProps) {
  const [fromId, setFromId] = React.useState("");
  const [toId, setToId] = React.useState("");
  const [amountInput, setAmountInput] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || wallets.length < 2) return;
    setFromId(wallets[0].id);
    setToId(wallets[1].id);
    setAmountInput("");
    setError(null);
  }, [open, wallets]);

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const amount = Math.round(Number(amountInput));
    if (!fromId || !toId || fromId === toId) {
      setError("Chọn 2 ví khác nhau để chuyển nhé!");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }

    // Optimistic UI tức thì (<50ms)
    onOptimisticTransfer(fromId, toId, amount);
    playCoinTing();
    triggerSparkleBurst();
    onOpenChange(false);

    setSubmitting(true);
    try {
      const res = await fetch("/api/wallets/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_wallet_id: fromId,
          to_wallet_id: toId,
          amount,
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        console.error("[WalletTransferDialog] transfer error:", json);
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: {
              text: toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chuyển ví chưa thành công, đã hoàn lại số dư."
              ),
            },
          })
        );
      } else {
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: { text: `Đã chuyển ${formatVND(amount)} giữa 2 ví!` },
          })
        );
      }
      onSynced();
    } catch {
      onSynced();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <ArrowLeftRight className="size-4.5 text-emerald-600" />
              Chuyển tiền giữa các ví
            </DialogTitle>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleTransfer}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto space-y-3.5 px-4 pb-4 md:px-5">
            {error && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Từ ví</Label>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {wallets.map((w) => {
                  const vis = getWalletVisual(w.color, w.type);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setFromId(w.id)}
                      className={cn(
                        "min-h-9 shrink-0 rounded-full border px-3 text-xs whitespace-nowrap transition-colors cursor-pointer",
                        fromId === w.id
                          ? "border-emerald-600 bg-emerald-600 font-semibold text-white"
                          : "border-slate-200/80 bg-white font-medium text-foreground dark:border-white/10 dark:bg-slate-800/60"
                      )}
                    >
                      {vis.emoji} {w.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Sang ví</Label>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {wallets.map((w) => {
                  const vis = getWalletVisual(w.color, w.type);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setToId(w.id)}
                      className={cn(
                        "min-h-9 shrink-0 rounded-full border px-3 text-xs whitespace-nowrap transition-colors cursor-pointer",
                        toId === w.id
                          ? "border-emerald-600 bg-emerald-600 font-semibold text-white"
                          : "border-slate-200/80 bg-white font-medium text-foreground dark:border-white/10 dark:bg-slate-800/60"
                      )}
                    >
                      {vis.emoji} {w.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="transfer-amt" className="text-xs font-extrabold">
                Số tiền chuyển (đ)
              </Label>
              <MoneyInput
                id="transfer-amt"
                autoComplete="off"
                value={amountInput}
                onValueChange={setAmountInput}
                placeholder="VD: 500.000"
                className="h-12 text-lg font-black tabular-nums"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {TRANSFER_PICKS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className="min-h-8 rounded-xl border-2 border-border bg-muted/40 text-xs font-black tabular-nums hover:bg-muted cursor-pointer"
                  >
                    {val >= 1_000_000 ? `${val / 1_000_000}tr` : `${val / 1_000}k`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
            <Button type="submit" size="lg" disabled={submitting} className="w-full">
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Chuyển ngay
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
