"use client";

import * as React from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import {
  calculateMyShare,
  calculateNextDueDate,
  formatDisplayDate,
  formatVND,
} from "@/src/lib/billing-date";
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
      onPaid();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-primary" />
            <span>Xác nhận đã đóng tiền</span>
          </DialogTitle>
          <DialogDescription>
            Ghi nhận thanh toán cho <strong>{item.name}</strong> và tự động
            tịnh tiến lịch sang kỳ tiếp theo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2.5 text-xs">
          <div>
            <p className="text-muted-foreground">Kỳ hiện tại</p>
            <p className="font-semibold">
              {formatDisplayDate(item.next_due_date)}
            </p>
          </div>
          <ArrowRight className="size-4 text-muted-foreground" />
          <div className="text-right">
            <p className="text-muted-foreground">Kỳ tiếp theo</p>
            <p className="font-semibold text-primary">
              {formatDisplayDate(nextDuePreview)}
            </p>
          </div>
        </div>

        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleConfirmPay} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pay-amount">Số tiền thực tế kỳ này (VNĐ)</Label>
              {item.is_variable_amount && (
                <Badge variant="secondary" className="text-[11px]">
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
              required
            />
            {item.split_count > 1 && (
              <p className="text-xs text-muted-foreground">
                Chia {item.split_count} người — Phần cá nhân ghi nhận:{" "}
                <strong className="text-foreground">
                  {formatVND(mySharePreview)}
                </strong>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-note">Ghi chú kỳ này (tùy chọn)</Label>
            <Textarea
              id="pay-note"
              rows={2}
              placeholder="VD: Chỉ số điện 120 kWh, đã chuyển khoản chủ trọ..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Xác nhận đã đóng
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
