"use client";

import * as React from "react";
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react";
import { cn } from "cn";
import type { BillingCycle, ItemStatus, ItemType } from "@/types/database";
import {
  calculateSplitBreakdown,
  formatVND,
  getTodayInHoChiMinh,
} from "@/src/lib/billing-date";
import {
  CATEGORY_SUGGESTIONS,
  PAYMENT_SOURCE_SUGGESTIONS,
  STUDENT_PRESETS,
  type StudentPreset,
} from "@/src/lib/presets";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  BILLING_CYCLE_LABELS,
  ITEM_STATUS_LABELS,
  ITEM_TYPE_LABELS,
  type RecurringItemDTO,
} from "./types";

interface ItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem?: RecurringItemDTO | null;
  initialPreset?: StudentPreset | null;
  onSaved: () => void;
}

interface FormState {
  name: string;
  category: string;
  item_type: ItemType;
  amount: string;
  is_variable_amount: boolean;
  split_count: string;
  billing_cycle: BillingCycle;
  custom_interval_days: string;
  next_due_date: string;
  anchor_day: string;
  remind_before_days: string;
  payment_source: string;
  auto_renew: boolean;
  cancel_url: string;
  status: ItemStatus;
  notes: string;
}

function createInitialState(
  editingItem?: RecurringItemDTO | null,
  preset?: StudentPreset | null
): FormState {
  const today = getTodayInHoChiMinh();
  const defaultDay = String(Number(today.slice(8, 10)) || 1);

  if (editingItem) {
    return {
      name: editingItem.name,
      category: editingItem.category,
      item_type: editingItem.item_type,
      amount: String(editingItem.amount),
      is_variable_amount: editingItem.is_variable_amount,
      split_count: String(editingItem.split_count),
      billing_cycle: editingItem.billing_cycle,
      custom_interval_days: editingItem.custom_interval_days
        ? String(editingItem.custom_interval_days)
        : "",
      next_due_date: editingItem.next_due_date,
      anchor_day: String(editingItem.anchor_day),
      remind_before_days: String(editingItem.remind_before_days),
      payment_source: editingItem.payment_source ?? "",
      auto_renew: editingItem.auto_renew,
      cancel_url: editingItem.cancel_url ?? "",
      status: editingItem.status,
      notes: editingItem.notes ?? "",
    };
  }

  if (preset) {
    return {
      name: preset.name,
      category: preset.category,
      item_type: preset.item_type,
      amount: String(preset.suggested_amount),
      is_variable_amount: preset.is_variable_amount,
      split_count: String(preset.split_count),
      billing_cycle: preset.billing_cycle,
      custom_interval_days: "",
      next_due_date: today,
      anchor_day: defaultDay,
      remind_before_days: preset.item_type === "trial" ? "2" : "3",
      payment_source: preset.payment_source,
      auto_renew: true,
      cancel_url: preset.cancel_url ?? "",
      status: "active",
      notes: preset.notes ?? "",
    };
  }

  return {
    name: "",
    category: "Nhà ở",
    item_type: "fixed_bill",
    amount: "",
    is_variable_amount: false,
    split_count: "1",
    billing_cycle: "monthly",
    custom_interval_days: "",
    next_due_date: today,
    anchor_day: defaultDay,
    remind_before_days: "3",
    payment_source: "",
    auto_renew: true,
    cancel_url: "",
    status: "active",
    notes: "",
  };
}

export function ItemFormDialog({
  open,
  onOpenChange,
  editingItem,
  initialPreset,
  onSaved,
}: ItemFormDialogProps) {
  const isEditing = Boolean(editingItem);
  const [selectedPresetId, setSelectedPresetId] = React.useState<string | null>(
    initialPreset?.id ?? null
  );
  const [form, setForm] = React.useState<FormState>(() =>
    createInitialState(editingItem, initialPreset)
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setForm(createInitialState(editingItem, initialPreset));
      setSelectedPresetId(editingItem ? null : (initialPreset?.id ?? null));
      setErrorMessage(null);
    }
  }, [open, editingItem, initialPreset]);

  function applyPreset(preset: StudentPreset) {
    setSelectedPresetId(preset.id);
    setForm((prev) => ({
      ...prev,
      name: preset.name,
      category: preset.category,
      item_type: preset.item_type,
      amount: String(preset.suggested_amount),
      is_variable_amount: preset.is_variable_amount,
      split_count: String(preset.split_count),
      billing_cycle: preset.billing_cycle,
      remind_before_days: preset.item_type === "trial" ? "2" : "3",
      payment_source: preset.payment_source,
      cancel_url: preset.cancel_url ?? "",
      notes: preset.notes ?? "",
    }));
  }

  function handleDueDateChange(value: string) {
    const dayMatch = /^\d{4}-\d{2}-(\d{2})$/.exec(value);
    setForm((prev) => ({
      ...prev,
      next_due_date: value,
      anchor_day: dayMatch ? String(Number(dayMatch[1])) : prev.anchor_day,
    }));
  }

  const parsedAmount = Number(form.amount);
  const parsedSplit = Math.max(1, Math.trunc(Number(form.split_count) || 1));
  const splitPreview =
    Number.isFinite(parsedAmount) && parsedAmount > 0 && parsedSplit > 1
      ? calculateSplitBreakdown(parsedAmount, parsedSplit)
      : null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (!form.name.trim()) {
      setErrorMessage("Vui lòng nhập tên khoản chi.");
      return;
    }

    const amountNumber = Number(form.amount);
    if (!Number.isFinite(amountNumber) || amountNumber < 0) {
      setErrorMessage("Vui lòng nhập số tiền hợp lệ (>= 0).");
      return;
    }

    const splitCountNumber = Number(form.split_count);
    if (!Number.isInteger(splitCountNumber) || splitCountNumber < 1) {
      setErrorMessage("Số người chia phải là số nguyên >= 1.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category.trim() || "Khác",
      item_type: form.item_type,
      amount: amountNumber,
      currency: "VND",
      is_variable_amount: form.is_variable_amount,
      split_count: splitCountNumber,
      billing_cycle: form.billing_cycle,
      custom_interval_days:
        form.billing_cycle === "custom_days" &&
        form.custom_interval_days.trim() !== ""
          ? Number(form.custom_interval_days)
          : null,
      anchor_day: Number(form.anchor_day) || 1,
      next_due_date: form.next_due_date,
      remind_before_days:
        form.remind_before_days.trim() === ""
          ? 0
          : Number(form.remind_before_days),
      payment_source: form.payment_source.trim() || null,
      auto_renew: form.auto_renew,
      cancel_url: form.cancel_url.trim() || null,
      status: form.status,
      notes: form.notes.trim() || null,
    };

    setSubmitting(true);
    try {
      const url = editingItem
        ? `/api/items/${editingItem.id}`
        : "/api/items";
      const method = editingItem ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        const baseError =
          data.error || "Không thể lưu khoản chi. Vui lòng kiểm tra lại.";
        const extraDetails =
          data.details && !String(baseError).includes(String(data.details))
            ? ` — ${data.details}`
            : "";
        setErrorMessage(`${baseError}${extraDetails}`);
        return;
      }

      onOpenChange(false);
      onSaved();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Chỉnh sửa khoản chi" : "Thêm khoản chi định kỳ"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Cập nhật thông tin hóa đơn, chu kỳ hoặc số người chia."
              : "Chọn nhanh mẫu sinh viên bên dưới hoặc tự nhập khoản chi của bạn."}
          </DialogDescription>
        </DialogHeader>

        {!isEditing && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5 text-primary" />
              <span>Mẫu thêm nhanh (Student Presets)</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1.5">
              {STUDENT_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={cn(
                      "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted/40 text-foreground hover:bg-muted"
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Loại khoản chi */}
          <div className="space-y-1.5">
            <Label>Loại khoản chi</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["fixed_bill", "subscription", "trial"] as ItemType[]).map(
                (type) => {
                  const selected = form.item_type === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          item_type: type,
                          remind_before_days:
                            type === "trial" ? "2" : prev.remind_before_days,
                        }))
                      }
                      className={cn(
                        "rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
                        selected
                          ? type === "trial"
                            ? "border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                            : "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {ITEM_TYPE_LABELS[type]}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Tên & Danh mục */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-name">Tên khoản chi *</Label>
              <Input
                id="item-name"
                placeholder="VD: Tiền phòng trọ, Spotify..."
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="item-category">Danh mục *</Label>
              <Input
                id="item-category"
                list="billradar-categories"
                placeholder="VD: Nhà ở, Giải trí..."
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                required
              />
              <datalist id="billradar-categories">
                {CATEGORY_SUGGESTIONS.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Số tiền & Chia tiền */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-amount">Tổng số tiền (VNĐ) *</Label>
              <Input
                id="item-amount"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="VD: 3000000"
                value={form.amount}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, amount: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="item-split-count">Số người chia (Split Bill)</Label>
              <Input
                id="item-split-count"
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                value={form.split_count}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, split_count: e.target.value }))
                }
              />
            </div>
          </div>

          {splitPreview && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-primary">
                <Users className="size-3.5" />
                Phần của bạn: <strong>{formatVND(splitPreview.myShare)}</strong>
              </span>
              <span className="text-muted-foreground">
                Thu lại từ {splitPreview.friendsCount} bạn:{" "}
                <strong className="text-foreground">
                  {formatVND(splitPreview.amountToCollect)}
                </strong>
              </span>
            </div>
          )}

          {/* Cờ hóa đơn biến động */}
          <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
            <div className="space-y-0.5">
              <Label htmlFor="item-variable" className="text-sm">
                Hóa đơn biến động (VD: Điện & Nước)
              </Label>
              <p className="text-xs text-muted-foreground">
                Cho phép nhập lại số tiền thực tế mỗi khi bấm &ldquo;Đã đóng&rdquo;.
              </p>
            </div>
            <Switch
              id="item-variable"
              checked={form.is_variable_amount}
              onCheckedChange={(checked) =>
                setForm((prev) => ({ ...prev, is_variable_amount: checked }))
              }
            />
          </div>

          {/* Chu kỳ & Ngày đến hạn */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Chu kỳ thanh toán</Label>
              <Select
                value={form.billing_cycle}
                onValueChange={(value) => {
                  if (value) {
                    setForm((prev) => ({
                      ...prev,
                      billing_cycle: value as BillingCycle,
                    }));
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {BILLING_CYCLE_LABELS[form.billing_cycle]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(BILLING_CYCLE_LABELS) as BillingCycle[]).map(
                    (cycle) => (
                      <SelectItem key={cycle} value={cycle}>
                        {BILLING_CYCLE_LABELS[cycle]}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="item-due-date">Ngày đến hạn tiếp theo *</Label>
              <Input
                id="item-due-date"
                type="date"
                value={form.next_due_date}
                onChange={(e) => handleDueDateChange(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Chu kỳ tùy chỉnh / Ngày neo / Nhắc trước */}
          <div className="grid gap-3 sm:grid-cols-3">
            {form.billing_cycle === "custom_days" ? (
              <div className="space-y-1.5">
                <Label htmlFor="item-custom-days">Lặp lại mỗi (ngày) *</Label>
                <Input
                  id="item-custom-days"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={3650}
                  placeholder="VD: 30"
                  value={form.custom_interval_days}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      custom_interval_days: e.target.value,
                    }))
                  }
                  required
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="item-anchor-day">Ngày neo (1-31)</Label>
                <Input
                  id="item-anchor-day"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={31}
                  value={form.anchor_day}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, anchor_day: e.target.value }))
                  }
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="item-remind-days">Nhắc trước (ngày)</Label>
              <Input
                id="item-remind-days"
                type="number"
                inputMode="numeric"
                min={0}
                max={90}
                value={form.remind_before_days}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    remind_before_days: e.target.value,
                  }))
                }
              />
            </div>

            {isEditing && (
              <div className="space-y-1.5">
                <Label>Trạng thái</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => {
                    if (value) {
                      setForm((prev) => ({
                        ...prev,
                        status: value as ItemStatus,
                      }));
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {ITEM_STATUS_LABELS[form.status]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ITEM_STATUS_LABELS) as ItemStatus[]).map(
                      (st) => (
                        <SelectItem key={st} value={st}>
                          {ITEM_STATUS_LABELS[st]}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Nguồn thanh toán */}
          <div className="space-y-1.5">
            <Label htmlFor="item-payment-source">Nguồn thanh toán</Label>
            <Input
              id="item-payment-source"
              placeholder="VD: MoMo, Visa MB, Tiền mặt..."
              value={form.payment_source}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, payment_source: e.target.value }))
              }
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {PAYMENT_SOURCE_SUGGESTIONS.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, payment_source: src }))
                  }
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[11px] transition-colors",
                    form.payment_source === src
                      ? "border-primary bg-primary/10 text-primary font-medium"
                      : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>

          {/* Link hủy gói (ưu tiên nổi bật cho Free Trial) */}
          <div
            className={cn(
              "space-y-1.5 rounded-lg",
              form.item_type === "trial" &&
                "border border-amber-300 bg-amber-50/60 p-3 dark:border-amber-800 dark:bg-amber-950/20"
            )}
          >
            <Label
              htmlFor="item-cancel-url"
              className="flex items-center gap-1.5"
            >
              <ExternalLink className="size-3.5" />
              <span>
                {form.item_type === "trial"
                  ? "Link hủy gói dùng thử (khuyên nhập để hủy 1 chạm)"
                  : "Link quản lý / hủy gói (tùy chọn)"}
              </span>
            </Label>
            <Input
              id="item-cancel-url"
              type="url"
              placeholder="https://..."
              value={form.cancel_url}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, cancel_url: e.target.value }))
              }
            />
          </div>

          {/* Tự động gia hạn & Ghi chú */}
          <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
            <div className="space-y-0.5">
              <Label htmlFor="item-auto-renew" className="text-sm">
                Tự động gia hạn / trừ tiền
              </Label>
              <p className="text-xs text-muted-foreground">
                Bật nếu thẻ hoặc ví tự động trừ tiền khi đến hạn.
              </p>
            </div>
            <Switch
              id="item-auto-renew"
              checked={form.auto_renew}
              onCheckedChange={(checked) =>
                setForm((prev) => ({ ...prev, auto_renew: checked }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-notes">Ghi chú</Label>
            <Textarea
              id="item-notes"
              rows={2}
              placeholder="Thêm ghi chú về chủ trọ, nhóm chia tiền hoặc điều kiện hủy..."
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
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
              {isEditing ? "Lưu thay đổi" : "Thêm khoản chi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
