"use client";

import * as React from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import {
  calculateMyShare,
  calculateNextDueDate,
  formatDisplayDate,
  formatVND,
} from "@/src/lib/billing-date";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { notifyCoinReward } from "@/components/mascot/mascot-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { RecurringItemDTO } from "./types";

interface PayItemDialogProps {
  item: RecurringItemDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPaid: () => void;
}

export function PayItemDialog({
  item,
  open,
  onOpenChange,
  onPaid,
}: PayItemDialogProps) {
  const [paidAmount, setPaidAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open && item) {
      setPaidAmount(String(item.amount));
      setNote("");
      setErrorMessage(null);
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

  async function handleConfirmPay(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!item) return;

    setErrorMessage(null);
    if (!validPaid) {
      setErrorMessage("Vui lòng nhập số tiền thực tế hợp lệ (>= 0).");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/items/${item.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paid_amount: numericPaid,
          note: note.trim() || null,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(
          data.error || "Không thể xác nhận thanh toán. Vui lòng thử lại."
        );
        return;
      }

      onOpenChange(false);
      triggerSparkleBurst();
      if (data.coin_reward?.granted > 0) {
        notifyCoinReward(data.coin_reward);
      }
      onPaid();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <CheckCircle2 className="size-5 text-primary" />
              <span>
                {item.group_id
                  ? "Chốt hoàn tất cả kỳ"
                  : "Xác nhận đã đóng tiền"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              {item.group_id
                ? `Ghi nhận đã hoàn tất kỳ này cho khoản "${item.name}" (${item.group_name ?? "Nhóm chung"}) và đẩy lịch sang chu kỳ tiếp theo đồng bộ cho cả nhóm.`
                : `Ghi nhận thanh toán cho "${item.name}" và tự động tịnh tiến lịch sang kỳ tiếp theo.`}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleConfirmPay}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 pb-4 md:px-6">
            <div className="flex items-center justify-between rounded-2xl border-2 bg-muted/40 px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-semibold text-muted-foreground">Kỳ hiện tại</p>
                <p className="font-black tabular-nums">
                  {formatDisplayDate(item.next_due_date)}
                </p>
              </div>
              <ArrowRight className="size-4 text-muted-foreground" />
              <div className="text-right">
                <p className="font-semibold text-muted-foreground">Kỳ tiếp theo</p>
                <p className="font-black text-primary tabular-nums">
                  {formatDisplayDate(nextDuePreview)}
                </p>
              </div>
            </div>

            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pay-amount" className="font-extrabold">
                  Số tiền thực tế kỳ này (VNĐ)
                </Label>
                {item.is_variable_amount && (
                  <Badge variant="secondary" className="rounded-full text-[11px] font-bold">
                    Hóa đơn biến động
                  </Badge>
                )}
              </div>
              <Input
                id="pay-amount"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="text-base font-extrabold tabular-nums"
                required
              />
              {item.split_count > 1 && (
                <p className="text-xs font-semibold text-muted-foreground">
                  Chia {item.split_count} người — Phần cá nhân ghi nhận:{" "}
                  <strong className="font-black text-foreground tabular-nums whitespace-nowrap">
                    {formatVND(mySharePreview)}
                  </strong>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-note" className="font-extrabold">
                Ghi chú kỳ này (tùy chọn)
              </Label>
              <Textarea
                id="pay-note"
                rows={2}
                placeholder="VD: Chỉ số điện 120 kWh, đã chuyển khoản chủ trọ..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {item.group_id ? "Chốt hoàn tất cả kỳ" : "Xác nhận đã đóng"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
