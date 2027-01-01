"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { formatVND, getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { computeNextDueDate } from "@/src/lib/installments";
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
import type { InstallmentDTO } from "./installments-section";

const CATEGORIES = [
  { value: "vehicle", label: "🏍️ Mua xe" },
  { value: "phone", label: "📱 Điện thoại" },
  { value: "electronics", label: "💻 Laptop / Đồ điện tử" },
  { value: "credit_card", label: "💳 Thẻ tín dụng" },
  { value: "other", label: "🏦 Khoản góp khác" },
] as const;
const PERIOD_CHOICES = [6, 12, 18, 24, 36];

interface InstallmentFormDialogProps {
  open: boolean;
  installment?: InstallmentDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (installment: InstallmentDTO) => void;
}

export function InstallmentFormDialog({
  open,
  installment,
  onOpenChange,
  onSaved,
}: InstallmentFormDialogProps) {
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<(typeof CATEGORIES)[number]["value"]>("vehicle");
  const [creditorName, setCreditorName] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [totalPeriods, setTotalPeriods] = React.useState("12");
  const [paidPeriods, setPaidPeriods] = React.useState("0");
  const [dueDay, setDueDay] = React.useState("10");
  const [includeInDailyLimit, setIncludeInDailyLimit] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setName(installment?.name ?? "");
    setCategory(
      (CATEGORIES.find((item) => item.value === installment?.category)?.value ??
        "vehicle") as (typeof CATEGORIES)[number]["value"]
    );
    setCreditorName(installment?.creditor_name ?? "");
    setAmount(installment ? String(installment.amount) : "");
    setTotalPeriods(String(installment?.total_periods ?? 12));
    setPaidPeriods(String(installment?.paid_periods ?? 0));
    setDueDay(String(installment?.due_day ?? 10));
    setIncludeInDailyLimit(installment?.include_in_daily_limit ?? true);
    setErrorMessage(null);
  }, [open, installment]);

  const periodCount = Math.max(1, Number(totalPeriods) || 1);
  const alreadyPaid = Math.max(0, Math.min(periodCount, Number(paidPeriods) || 0));
  const periodAmount = Math.max(0, Number(amount) || 0);
  const remainingCount = Math.max(0, periodCount - alreadyPaid);
  const remainingAmount = remainingCount * periodAmount;
  const today = getTodayInHoChiMinh();
  const currentDay = Number(today.slice(8, 10));
  const firstDue = computeNextDueDate(
    Number(dueDay) || 1,
    today,
    Number(dueDay) < currentDay ? 1 : 0
  );
  const estimatedEnd = remainingCount
    ? computeNextDueDate(Number(dueDay) || 1, firstDue, remainingCount - 1)
    : null;
  const endLabel = estimatedEnd
    ? new Intl.DateTimeFormat("vi-VN", {
        month: "2-digit",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${estimatedEnd}T00:00:00Z`))
    : "đã hoàn tất";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    const parsedAmount = Math.round(Number(amount));
    const parsedTotal = Math.trunc(Number(totalPeriods));
    const parsedPaid = Math.trunc(Number(paidPeriods));
    const parsedDueDay = Math.trunc(Number(dueDay));
    if (!name.trim() || parsedAmount <= 0 || !Number.isFinite(parsedAmount)) {
      setErrorMessage("Vui lòng nhập tên khoản và số tiền mỗi kỳ hợp lệ.");
      return;
    }
    if (
      parsedTotal < 1 ||
      parsedTotal > 600 ||
      parsedPaid < 0 ||
      parsedPaid > parsedTotal ||
      parsedDueDay < 1 ||
      parsedDueDay > 31
    ) {
      setErrorMessage("Kiểm tra tổng kỳ, số kỳ đã đóng và ngày đóng (1–31).");
      return;
    }

    setSaving(true);
    try {
      const method = installment ? "PATCH" : "POST";
      const response = await fetch(
        installment ? `/api/installments/${installment.id}` : "/api/installments",
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(installment ? { id: installment.id } : {}),
            name: name.trim(),
            category,
            creditor_name: creditorName.trim() || null,
            amount: parsedAmount,
            total_periods: parsedTotal,
            paid_periods: parsedPaid,
            due_day: parsedDueDay,
            next_due_date:
              parsedPaid >= parsedTotal
                ? null
                : computeNextDueDate(
                    parsedDueDay,
                    today,
                    parsedDueDay < currentDay ? 1 : 0
                  ),
            include_in_daily_limit: includeInDailyLimit,
          }),
        }
      );
      const json = await response.json().catch(() => ({}));
      const saved = json.installment as InstallmentDTO | undefined;
      if (!response.ok || !saved) {
        console.error("[InstallmentFormDialog] save error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: response.status },
            "Chưa lưu được khoản trả góp, bạn thử lại nhé."
          )
        );
        return;
      }
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      console.error("[InstallmentFormDialog] save network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa lưu được khoản trả góp, bạn thử lại nhé.")
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] flex flex-col overflow-hidden p-0 md:max-w-lg">
        <div className="shrink-0 px-4 pb-3 pt-3 pr-14 md:px-5 md:pt-5">
          <DialogHeader>
            <DialogTitle>{installment ? "Sửa khoản góp" : "Thêm khoản góp"}</DialogTitle>
          </DialogHeader>
        </div>
        <form
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5"
        >
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setCategory(item.value)}
                className={`min-h-9 rounded-full border px-3 text-xs font-bold ${
                  category === item.value
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-border bg-muted/40 text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="installment-name">Tên khoản góp</Label>
              <Input
                id="installment-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Xe máy, iPhone..."
                maxLength={120}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="installment-creditor">Đơn vị nhận góp (tùy chọn)</Label>
              <Input
                id="installment-creditor"
                value={creditorName}
                onChange={(event) => setCreditorName(event.target.value)}
                placeholder="Tên cửa hàng / ngân hàng"
                maxLength={120}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="installment-amount">Số tiền mỗi kỳ</Label>
              <MoneyInput
                id="installment-amount"
                value={amount}
                onValueChange={setAmount}
                placeholder="2.350.000"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="installment-periods">Tổng số kỳ</Label>
              <Input
                id="installment-periods"
                type="number"
                min={1}
                max={600}
                value={totalPeriods}
                onChange={(event) => setTotalPeriods(event.target.value)}
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {PERIOD_CHOICES.map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setTotalPeriods(String(period))}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      Number(totalPeriods) === period
                        ? "border-emerald-500 text-emerald-700 dark:text-emerald-300"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="installment-paid">Đã đóng trước đó (kỳ)</Label>
              <Input
                id="installment-paid"
                type="number"
                min={0}
                max={periodCount}
                value={paidPeriods}
                onChange={(event) => setPaidPeriods(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="installment-due-day">Ngày đóng hằng tháng</Label>
              <Input
                id="installment-due-day"
                type="number"
                min={1}
                max={31}
                value={dueDay}
                onChange={(event) => setDueDay(event.target.value)}
                required
              />
            </div>
          </div>

          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={includeInDailyLimit}
              onChange={(event) => setIncludeInDailyLimit(event.target.checked)}
              className="size-4 accent-emerald-600"
            />
            Trừ sẵn vào Hôm nay được tiêu
          </label>

          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold leading-5 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
            Còn {remainingCount} kỳ · Tổng còn lại {formatVND(remainingAmount)} · Dự kiến xong {endLabel}
          </p>
          {errorMessage && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {errorMessage}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {installment ? "Lưu thay đổi" : "Tạo khoản góp"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
