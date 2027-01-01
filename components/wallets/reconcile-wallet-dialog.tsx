"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Scale } from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { invalidateClientCache } from "@/src/lib/client-cache";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  computeReconcilePlan,
  getWalletVisual,
  type WalletDTO,
} from "@/src/lib/wallets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";

interface ReconcileWalletDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: WalletDTO[];
  initialWalletId?: string | null;
  onReconciled?: (updatedWallet: WalletDTO, delta: number) => void;
}

export function ReconcileWalletDialog({
  open,
  onOpenChange,
  wallets,
  initialWalletId,
  onReconciled,
}: ReconcileWalletDialogProps) {
  const [selectedWalletId, setSelectedWalletId] = React.useState<string>("");
  const [actualInput, setActualInput] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const selectedWallet = React.useMemo(
    () =>
      wallets.find((w) => w.id === selectedWalletId) ??
      wallets.find((w) => w.is_default) ??
      wallets[0] ??
      null,
    [wallets, selectedWalletId]
  );

  React.useEffect(() => {
    if (!open) return;
    const picked =
      wallets.find((w) => w.id === initialWalletId) ??
      wallets.find((w) => w.is_default) ??
      wallets[0] ??
      null;
    setSelectedWalletId(picked?.id ?? "");
    setActualInput(
      picked ? String(Math.max(0, Math.round(picked.balance))) : ""
    );
    setErrorMessage(null);
  }, [open, initialWalletId, wallets]);

  function handleSelectWallet(wallet: WalletDTO) {
    setSelectedWalletId(wallet.id);
    setActualInput(String(Math.max(0, Math.round(wallet.balance))));
    setErrorMessage(null);
  }

  const parsedActual =
    actualInput.trim() === "" ? null : Math.round(Number(actualInput));
  const plan =
    selectedWallet && parsedActual !== null && Number.isFinite(parsedActual)
      ? computeReconcilePlan(selectedWallet.balance, parsedActual)
      : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWallet || saving) return;
    if (parsedActual === null || !Number.isFinite(parsedActual)) {
      setErrorMessage("Nhập đúng số tiền đang có trong ví/ngân hàng nhé!");
      return;
    }

    setErrorMessage(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/wallets/${selectedWallet.id}/reconcile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actualBalance: parsedActual }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.wallet) {
        console.error("[ReconcileWalletDialog] reconcile error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa sửa được số tiền lúc này, bạn thử lại nhé."
          )
        );
        return;
      }

      const updatedWallet = json.wallet as WalletDTO;
      const delta = Number(json.delta ?? 0);

      invalidateClientCache("tingvi:");
      playCoinTing();
      onReconciled?.(updatedWallet, delta);
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: {
            text:
              delta === 0
                ? `Đã cập nhật số dư cho ví ${updatedWallet.name}!`
                : `Đã cập nhật số dư cho ví ${updatedWallet.name} (${delta > 0 ? "+" : "-"}${formatVND(Math.abs(delta))})`,
          },
        })
      );
      onOpenChange(false);
    } catch (err) {
      console.error("[ReconcileWalletDialog] reconcile network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa cập nhật được số dư lúc này, bạn thử lại nhé.")
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-sm max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Scale className="size-4" />
              </span>
              <span>Cập nhật số dư</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold text-muted-foreground">
              Nhập số tiền thực tế hiện có để cập nhật lại ví.
            </DialogDescription>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {/* Chọn nhanh Ví nếu có nhiều hơn 1 ví */}
            {wallets.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {wallets.map((w) => {
                  const vis = getWalletVisual(w.color, w.type);
                  const active = selectedWallet?.id === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => handleSelectWallet(w)}
                      className={cn(
                        "min-h-8 shrink-0 rounded-full border-2 px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                        active
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-border bg-card text-foreground"
                      )}
                    >
                      {vis.emoji} {w.name}
                    </button>
                  );
                })}
              </div>
            )}

            {selectedWallet && (
              <div className="flex items-center justify-between rounded-2xl border-2 border-border bg-muted/35 px-3.5 py-2.5 text-xs">
                <span className="font-bold text-muted-foreground">
                  Số dư đang hiện trên app
                </span>
                <span className="font-black text-foreground tabular-nums">
                  {formatVND(selectedWallet.balance)}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label
                htmlFor="reconcile-actual-balance"
                className="text-xs font-extrabold"
              >
                Số dư thực tế hiện có (đ)
              </Label>
              <MoneyInput
                id="reconcile-actual-balance"
                autoComplete="off"
                value={actualInput}
                onValueChange={setActualInput}
                placeholder="VD: 1.420.000"
                className="h-12 text-lg font-black tabular-nums"
              />
            </div>

            {plan && (
              <div
                className={cn(
                  "rounded-2xl border-2 px-3 py-2 text-xs font-extrabold",
                  !plan.needsAdjustment
                    ? "border-emerald-200 bg-[#E8FBF3]/60 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "border-sky-200 bg-[#E0F2FE]/60 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200"
                )}
              >
                {plan.needsAdjustment
                  ? `Tự điều chỉnh ${plan.delta > 0 ? "+" : "-"}${formatVND(plan.absDelta)} · Không làm lệch biểu đồ`
                  : "Số dư đang khớp chính xác 100%"}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
            <Button
              type="submit"
              size="lg"
              disabled={saving || !selectedWallet || parsedActual === null}
              className="w-full"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              <span>Cập nhật số dư</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
