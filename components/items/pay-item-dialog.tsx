"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import {
  calculateMyShare,
  calculateNextDueDate,
  formatDisplayDate,
  formatVND,
} from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { getWalletVisual, type WalletDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import type { RecurringItemDTO } from "./types";

interface PayItemDialogProps {
  item: RecurringItemDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPaid: (summaryToast?: string) => void;
}

export function PayItemDialog({
  item,
  open,
  onOpenChange,
  onPaid,
}: PayItemDialogProps) {
  const [paidAmount, setPaidAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  const [wallets, setWallets] = React.useState<WalletDTO[]>([]);
  const [walletId, setWalletId] = React.useState<string>("");
  const [recordTx, setRecordTx] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open && item) {
      setPaidAmount(String(Math.round(Number(item.amount) || 0)));
      setNote("");
      setRecordTx(true);
      setErrorMessage(null);
      let active = true;
      fetch("/api/wallets", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active || !Array.isArray(json?.wallets)) return;
          const list = json.wallets as WalletDTO[];
          setWallets(list);
          const remembered = item.default_wallet_id
            ? list.find((w) => w.id === item.default_wallet_id)
            : null;
          const fallback =
            remembered ?? list.find((w) => w.is_default) ?? list[0];
          setWalletId(fallback?.id ?? "");
        })
        .catch(() => {
          // Bỏ qua lỗi phụ
        });
      return () => {
        active = false;
      };
    }
  }, [open, item]);

  if (!item) return null;

  const nextDuePreview = calculateNextDueDate(
    item.next_due_date,
    item.billing_cycle,
    item.anchor_day,
    item.custom_interval_days
  );

  const numericPaid = Number(paidAmount);
  const validPaid = Number.isFinite(numericPaid) && numericPaid >= 0;
  const mySharePreview = validPaid
    ? calculateMyShare(numericPaid, item.split_count)
    : item.my_share;

  const previousPaid =
    item.last_paid_amount !== null && item.last_paid_amount !== undefined
      ? Number(item.last_paid_amount)
      : null;

  async function handleConfirmPay(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!item) return;

    setErrorMessage(null);
    if (!validPaid) {
      setErrorMessage("Vui lòng nhập số tiền thực tế hợp lệ.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/items/${item.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paid_amount: Math.round(numericPaid),
          note: note.trim() || null,
          wallet_id: recordTx && walletId ? walletId : null,
          record_transaction: recordTx,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMessage(
          data.error || "Chưa chốt được khoản này. Bạn thử lại nhé!"
        );
        return;
      }

      const diffPrev =
        typeof data.diff_vs_previous === "number"
          ? data.diff_vs_previous
          : null;
      const diffEst =
        typeof data.diff_vs_estimate === "number"
          ? data.diff_vs_estimate
          : 0;

      let summaryToast = `Đã đóng ${item.name} · Đẩy lịch sang kỳ sau`;
      if (diffPrev !== null && diffPrev !== 0) {
        const sign = diffPrev > 0 ? "Tăng +" : "Giảm -";
        summaryToast = `Đã đóng · ${sign}${formatShortCompactVnd(Math.abs(diffPrev))} so với kỳ trước`;
      } else if (item.is_variable_amount && diffEst !== 0) {
        const sign = diffEst > 0 ? "Tăng +" : "Giảm -";
        summaryToast = `Đã đóng · ${sign}${formatShortCompactVnd(Math.abs(diffEst))} so với tạm tính`;
      }

      onOpenChange(false);
      playCoinTing();
      triggerSparkleBurst();

      window.dispatchEvent(
        new CustomEvent("tingvi:toast", { detail: { text: summaryToast } })
      );
      window.dispatchEvent(new CustomEvent("tingvi:quest-refresh"));
      window.dispatchEvent(new CustomEvent("tingvi:recurring-changed"));
      if (recordTx) {
        window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
      }
      onPaid(summaryToast);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Bạn thử lại nhé!");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-black">
              <CheckCircle2 className="size-5 text-primary shrink-0" />
              <span className="truncate">
                {item.group_id ? "Chốt hoàn tất cả kỳ" : `Chốt ${item.name}`}
              </span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              Chốt số tiền thực tế và đẩy lịch sang kỳ tiếp theo.
            </DialogDescription>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleConfirmPay}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-3 md:px-5">
            <div className="flex items-center justify-between rounded-2xl border-2 bg-muted/40 px-3.5 py-2 text-xs">
              <div>
                <p className="font-semibold text-muted-foreground">Kỳ này</p>
                <p className="font-black tabular-nums">
                  {formatDisplayDate(item.next_due_date)}
                </p>
              </div>
              <ArrowRight className="size-4 text-muted-foreground" />
              <div className="text-right">
                <p className="font-semibold text-muted-foreground">Kỳ sau</p>
                <p className="font-black text-primary tabular-nums">
                  {formatDisplayDate(nextDuePreview)}
                </p>
              </div>
            </div>

            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pay-amount" className="text-xs font-extrabold">
                  {item.is_variable_amount
                    ? "Số tiền thực tế kỳ này (đ)"
                    : "Số tiền đóng (đ)"}
                </Label>
                {item.is_variable_amount && (
                  <Badge
                    variant="secondary"
                    className="rounded-full bg-[#FEF3C7] text-amber-800 text-[10px] font-black dark:bg-amber-950/70 dark:text-amber-200"
                  >
                    Tạm tính → Chốt thực
                  </Badge>
                )}
              </div>
              <MoneyInput
                id="pay-amount"
                autoComplete="off"
                value={paidAmount}
                onValueChange={setPaidAmount}
                className="h-12 text-lg font-black tabular-nums"
                required
              />
              {previousPaid !== null && (
                <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                  Kỳ trước đã đóng:{" "}
                  <strong className="text-foreground">
                    {formatVND(previousPaid)}
                  </strong>
                </p>
              )}
              {item.split_count > 1 && (
                <p className="text-xs font-semibold text-muted-foreground">
                  Chia {item.split_count} người · Phần bạn:{" "}
                  <strong className="font-black text-foreground tabular-nums whitespace-nowrap">
                    {formatVND(mySharePreview)}
                  </strong>
                </p>
              )}
            </div>

            {/* Trừ ví & ghi vào sổ chi tiêu */}
            <div className="space-y-2 rounded-2xl border-2 border-emerald-200/80 bg-[#E8FBF3]/45 p-3 dark:border-emerald-900/70 dark:bg-emerald-950/25">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={recordTx}
                  onChange={(e) => setRecordTx(e.target.checked)}
                  className="size-4.5 accent-emerald-600 rounded"
                />
                <span className="flex items-center gap-1.5 text-xs font-black text-foreground">
                  <Wallet className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  Trừ ví &amp; ghi vào sổ chi tiêu
                </span>
              </label>

              {recordTx && wallets.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {wallets.map((w) => {
                    const selected = walletId === w.id;
                    const vis = getWalletVisual(w.color, w.type);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWalletId(w.id)}
                        className={cn(
                          "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer",
                          selected
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-border bg-card text-foreground hover:bg-muted/50"
                        )}
                      >
                        <span>{vis.emoji}</span>
                        <span>{w.name}</span>
                        {selected && <Check className="size-3" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="pay-note" className="text-xs font-extrabold">
                Ghi chú (không bắt buộc)
              </Label>
              <Textarea
                id="pay-note"
                rows={2}
                autoComplete="off"
                placeholder="VD: Chỉ số điện 120 kWh..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5 md:py-3">
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {item.group_id
                ? "Chốt hoàn tất cả kỳ"
                : `Xác nhận · ${validPaid ? formatVND(mySharePreview) : "0đ"}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
