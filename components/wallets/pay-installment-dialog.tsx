"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { formatVND } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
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
import type { WalletDTO } from "@/src/lib/wallets";
import type { InstallmentDTO } from "./installments-section";

interface PayInstallmentDialogProps {
  installment: InstallmentDTO | null;
  wallets: WalletDTO[];
  onOpenChange: (open: boolean) => void;
  onPaid: (installment: InstallmentDTO, wallet: WalletDTO | null) => void;
}

export function PayInstallmentDialog({
  installment,
  wallets,
  onOpenChange,
  onPaid,
}: PayInstallmentDialogProps) {
  const [mode, setMode] = React.useState<"single" | "multi" | "settle_all">("single");
  const [periodsCount, setPeriodsCount] = React.useState("2");
  const [actualAmount, setActualAmount] = React.useState("");
  const [walletId, setWalletId] = React.useState("");
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!installment) return;
    setMode("single");
    setPeriodsCount("2");
    setActualAmount("");
    setWalletId(wallets.find((wallet) => wallet.is_default)?.id ?? "");
    setNote("");
    setErrorMessage(null);
  }, [installment, wallets]);

  const installmentToPay = installment;
  if (!installmentToPay) return null;
  const installmentId = installmentToPay.id;
  const remainingPeriods = Math.max(
    0,
    installmentToPay.total_periods - installmentToPay.paid_periods
  );
  const count =
    mode === "settle_all"
      ? remainingPeriods
      : mode === "single"
        ? 1
        : Math.min(remainingPeriods, Math.max(1, Number(periodsCount) || 1));
  const estimatedAmount = count * installmentToPay.amount;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSaving(true);
    try {
      const response = await fetch(`/api/installments/${installmentId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          periodsCount: count,
          actualAmount: actualAmount ? Number(actualAmount) : null,
          walletId: walletId || null,
          note: note.trim(),
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.installment) {
        console.error("[PayInstallmentDialog] pay error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: response.status },
            "Chưa ghi nhận được thanh toán, bạn thử lại nhé."
          )
        );
        return;
      }
      onPaid(json.installment as InstallmentDTO, (json.wallet as WalletDTO) ?? null);
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
      onOpenChange(false);
    } catch (err) {
      console.error("[PayInstallmentDialog] pay network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa ghi nhận được thanh toán, bạn thử lại nhé.")
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={Boolean(installment)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] flex flex-col overflow-hidden p-0 md:max-w-md">
        <div className="shrink-0 px-4 pb-3 pt-3 pr-14 md:px-5 md:pt-5">
          <DialogHeader>
            <DialogTitle>Thanh toán · {installment.name}</DialogTitle>
          </DialogHeader>
        </div>
        <form
          onSubmit={submit}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5"
        >
          <div className="grid grid-cols-3 gap-2">
            {([
              ["single", "Đóng 1 kỳ"],
              ["multi", "Đóng gộp"],
              ["settle_all", "Trả hết"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                className={`min-h-10 rounded-xl border px-2 text-xs font-bold ${
                  mode === value
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-border bg-muted/40 text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "multi" && (
            <div className="space-y-1.5">
              <Label htmlFor="installment-periods-to-pay">Số kỳ đóng gộp</Label>
              <Input
                id="installment-periods-to-pay"
                type="number"
                min={2}
                max={remainingPeriods}
                value={periodsCount}
                onChange={(event) => setPeriodsCount(event.target.value)}
              />
            </div>
          )}

          <p className="rounded-xl bg-muted/50 px-3 py-2 text-sm">
            {count} kỳ · Dự kiến {formatVND(estimatedAmount)}
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="installment-actual-amount">Thực trả (để trống nếu đúng dự kiến)</Label>
            <MoneyInput
              id="installment-actual-amount"
              value={actualAmount}
              onValueChange={setActualAmount}
              placeholder={formatVND(estimatedAmount)}
            />
          </div>
          {wallets.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="installment-wallet">Trừ từ Ví (không bắt buộc)</Label>
              <select
                id="installment-wallet"
                value={walletId}
                onChange={(event) => setWalletId(event.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">Không cập nhật Ví</option>
                {wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="installment-payment-note">Ghi chú (tùy chọn)</Label>
            <Input
              id="installment-payment-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={240}
            />
          </div>
          {errorMessage && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {errorMessage}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={saving || !count}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            Xác nhận đã đóng
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
