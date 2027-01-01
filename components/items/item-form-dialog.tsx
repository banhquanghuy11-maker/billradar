"use client";

import * as React from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { cn } from "cn";
import type { BillingCycle } from "@/types/database";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import type { GroupDTO } from "@/src/lib/groups";
import type { QuickParsedItem } from "@/src/lib/quick-parse";
import type { StudentPreset } from "@/src/lib/presets";
import type { WalletDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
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
import {
  ItemFormMoreOptions,
  type ItemFormState,
} from "./item-form-more-options";
import { ItemFormPresets } from "./item-form-presets";
import type { RecurringItemDTO } from "./types";

const EMPTY_GROUPS: GroupDTO[] = [];

const CORE_CYCLES: Array<{ value: BillingCycle; label: string }> = [
  { value: "monthly", label: "Hàng tháng" },
  { value: "weekly", label: "Hàng tuần" },
  { value: "yearly", label: "Hàng năm" },
];

interface ItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem?: RecurringItemDTO | null;
  initialPreset?: StudentPreset | null;
  initialParsed?: QuickParsedItem | null;
  groups?: GroupDTO[];
  defaultGroupId?: string | null;
  onSaved: () => void;
}

interface FieldErrors {
  name?: string;
  amount?: string;
  next_due_date?: string;
}

function createInitialState(
  editingItem?: RecurringItemDTO | null,
  preset?: StudentPreset | null,
  parsed?: QuickParsedItem | null,
  groups: GroupDTO[] = EMPTY_GROUPS,
  defaultGroupId: string | null = null
): ItemFormState {
  const today = getTodayInHoChiMinh();
  const defaultDay = String(Number(today.slice(8, 10)) || 1);

  if (editingItem) {
    return {
      group_id: editingItem.group_id ?? null,
      default_wallet_id: editingItem.default_wallet_id ?? null,
      name: editingItem.name ?? "",
      category: editingItem.category || "Nhà ở",
      item_type: editingItem.item_type ?? "fixed_bill",
      amount: String(Math.round(Number(editingItem.amount) || 0)),
      is_variable_amount: Boolean(editingItem.is_variable_amount),
      split_count: String(Math.max(1, editingItem.split_count || 1)),
      billing_cycle: editingItem.billing_cycle ?? "monthly",
      custom_interval_days: editingItem.custom_interval_days
        ? String(editingItem.custom_interval_days)
        : "",
      next_due_date: editingItem.next_due_date || today,
      anchor_day: String(editingItem.anchor_day || Number(defaultDay)),
      remind_before_days: String(editingItem.remind_before_days ?? 3),
      payment_source: editingItem.payment_source ?? "",
      auto_renew: editingItem.auto_renew ?? true,
      cancel_url: editingItem.cancel_url ?? "",
      status: editingItem.status ?? "active",
      notes: editingItem.notes ?? "",
    };
  }

  const matchedGroup = defaultGroupId
    ? groups.find((g) => g.id === defaultGroupId) ?? null
    : null;
  const initialSplitFromGroup = matchedGroup
    ? String(Math.max(1, matchedGroup.member_count))
    : null;

  if (parsed) {
    return {
      group_id: matchedGroup?.id ?? null,
      default_wallet_id: null,
      name: parsed.name,
      category: parsed.category,
      item_type: parsed.item_type,
      amount:
        parsed.amount !== null
          ? String(parsed.amount)
          : parsed.isTrial
            ? "0"
            : "",
      is_variable_amount: false,
      split_count: parsed.hasSplit
        ? String(parsed.split_count)
        : (initialSplitFromGroup ?? String(parsed.split_count)),
      billing_cycle: parsed.billing_cycle,
      custom_interval_days: parsed.custom_interval_days
        ? String(parsed.custom_interval_days)
        : "",
      next_due_date: parsed.next_due_date,
      anchor_day: String(parsed.anchor_day),
      remind_before_days: String(parsed.remind_before_days),
      payment_source: "",
      auto_renew: true,
      cancel_url: "",
      status: "active",
      notes: "",
    };
  }

  if (preset) {
    return {
      group_id: matchedGroup?.id ?? null,
      default_wallet_id: null,
      name: preset.name,
      category: preset.category,
      item_type: preset.item_type,
      amount: String(preset.suggested_amount),
      is_variable_amount: preset.is_variable_amount,
      split_count: initialSplitFromGroup ?? String(preset.split_count),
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
    group_id: matchedGroup?.id ?? null,
    default_wallet_id: null,
    name: "",
    category: "Nhà ở",
    item_type: "fixed_bill",
    amount: "",
    is_variable_amount: false,
    split_count: initialSplitFromGroup ?? "1",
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
  editingItem = null,
  initialPreset = null,
  initialParsed = null,
  groups = EMPTY_GROUPS,
  defaultGroupId = null,
  onSaved,
}: ItemFormDialogProps) {
  const isEditing = Boolean(editingItem);

  const [selectedPresetId, setSelectedPresetId] = React.useState<string | null>(
    initialPreset?.id ?? null
  );
  const [form, setForm] = React.useState<ItemFormState>(() =>
    createInitialState(
      editingItem,
      initialPreset,
      initialParsed,
      groups,
      defaultGroupId
    )
  );
  const [wallets, setWallets] = React.useState<WalletDTO[]>([]);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [serverError, setServerError] = React.useState<string | null>(null);

  const nameInputRef = React.useRef<HTMLInputElement>(null);
  const amountWrapperRef = React.useRef<HTMLDivElement>(null);
  const dueDateInputRef = React.useRef<HTMLInputElement>(null);

  // Chỉ khởi tạo khi modal chuyển từ đóng -> mở (tránh reset mất chữ trên Mobile)
  const prevInitKeyRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!open) {
      prevInitKeyRef.current = "";
      return;
    }

    const initKey = `${editingItem?.id ?? "new"}|${initialPreset?.id ?? ""}|${initialParsed?.name ?? ""}|${defaultGroupId ?? ""}`;
    if (prevInitKeyRef.current === initKey) return;
    prevInitKeyRef.current = initKey;

    setForm(
      createInitialState(
        editingItem,
        initialPreset,
        initialParsed,
        groups,
        defaultGroupId
      )
    );
    setSelectedPresetId(
      editingItem || initialParsed ? null : (initialPreset?.id ?? null)
    );
    setMoreOpen(false);
    setFieldErrors({});
    setServerError(null);
  }, [open, editingItem, initialPreset, initialParsed, groups, defaultGroupId]);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/wallets", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.wallets)) return;
        setWallets(json.wallets as WalletDTO[]);
      })
      .catch(() => {
        // Bỏ qua lỗi phụ
      });
    return () => {
      active = false;
    };
  }, [open]);

  function applyPreset(preset: StudentPreset) {
    setSelectedPresetId(preset.id);
    setFieldErrors({});
    setServerError(null);
    setForm((prev) => {
      const currentGroup = prev.group_id
        ? groups.find((g) => g.id === prev.group_id)
        : null;
      return {
        ...prev,
        name: preset.name,
        category: preset.category,
        item_type: preset.item_type,
        amount: String(preset.suggested_amount),
        is_variable_amount: preset.is_variable_amount,
        split_count: currentGroup
          ? String(Math.max(1, currentGroup.member_count))
          : String(preset.split_count),
        billing_cycle: preset.billing_cycle,
        remind_before_days: preset.item_type === "trial" ? "2" : "3",
        payment_source: preset.payment_source,
        cancel_url: preset.cancel_url ?? "",
        notes: preset.notes ?? "",
      };
    });
  }

  function handleSelectSpace(nextGroupId: string | null) {
    if (!nextGroupId) {
      setForm((prev) => ({
        ...prev,
        group_id: null,
        split_count: !isEditing ? "1" : prev.split_count,
      }));
      return;
    }
    const targetGroup = groups.find((g) => g.id === nextGroupId);
    setForm((prev) => ({
      ...prev,
      group_id: nextGroupId,
      split_count: targetGroup
        ? String(Math.max(1, targetGroup.member_count))
        : prev.split_count,
    }));
  }

  function handleDueDateChange(value: string) {
    const dayMatch = /^\d{4}-\d{2}-(\d{2})$/.exec(value);
    setFieldErrors((prev) => ({ ...prev, next_due_date: undefined }));
    setForm((prev) => ({
      ...prev,
      next_due_date: value,
      anchor_day: dayMatch ? String(Number(dayMatch[1])) : prev.anchor_day,
    }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const nextErrors: FieldErrors = {};
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      nextErrors.name = "Vui lòng nhập tên hóa đơn.";
    }

    const amountStr = form.amount.trim();
    const amountNum = Number(amountStr);
    const isTrial = form.item_type === "trial";
    if (
      amountStr === "" ||
      !Number.isFinite(amountNum) ||
      amountNum < 0 ||
      (!isTrial && amountNum <= 0)
    ) {
      nextErrors.amount = isTrial
        ? "Nhập số tiền hợp lệ (có thể nhập 0 cho gói dùng thử)."
        : "Vui lòng nhập số tiền lớn hơn 0.";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.next_due_date)) {
      nextErrors.next_due_date = "Vui lòng chọn ngày đóng hợp lệ.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (nextErrors.name && nameInputRef.current) {
        nameInputRef.current.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        nameInputRef.current.focus();
      } else if (nextErrors.amount && amountWrapperRef.current) {
        amountWrapperRef.current.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        amountWrapperRef.current.querySelector("input")?.focus();
      } else if (nextErrors.next_due_date && dueDateInputRef.current) {
        dueDateInputRef.current.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        dueDateInputRef.current.focus();
      }
      return;
    }

    setFieldErrors({});
    const splitCountNumber = Math.max(
      1,
      Math.min(50, Math.trunc(Number(form.split_count) || 1))
    );

    const payload = {
      group_id: form.group_id ?? null,
      default_wallet_id: form.default_wallet_id ?? null,
      name: trimmedName,
      category: form.category.trim() || "Khác",
      item_type: form.item_type,
      amount: Math.round(amountNum),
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
          ? 3
          : Math.max(
              0,
              Math.min(90, Math.trunc(Number(form.remind_before_days) || 0))
            ),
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

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const baseError =
          data.error || "Chưa lưu được hóa đơn. Vui lòng kiểm tra lại.";
        const extraDetails =
          data.details && !String(baseError).includes(String(data.details))
            ? ` — ${data.details}`
            : "";
        setServerError(`${baseError}${extraDetails}`);
        if (
          data.fieldErrors?.cancel_url ||
          data.fieldErrors?.custom_interval_days
        ) {
          setMoreOpen(true);
        }
        return;
      }

      triggerSparkleBurst();
      onOpenChange(false);
      onSaved();
    } catch {
      setServerError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-5 md:pt-4">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-black text-foreground">
              {isEditing ? "Sửa hóa đơn định kỳ" : "Thêm hóa đơn định kỳ"}
            </DialogTitle>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-3 md:px-5">
            {!isEditing && (
              <ItemFormPresets
                selectedPresetId={selectedPresetId}
                onSelect={applyPreset}
              />
            )}

            {serverError && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {serverError}
                </AlertDescription>
              </Alert>
            )}

            {/* 1. Tên hóa đơn */}
            <div className="space-y-1">
              <Label
                htmlFor="item-name"
                className="text-xs font-extrabold text-foreground"
              >
                Tên hóa đơn
              </Label>
              <Input
                ref={nameInputRef}
                id="item-name"
                type="text"
                autoComplete="off"
                placeholder="VD: Tiền phòng trọ"
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.name)}
                className="h-11 text-base font-extrabold"
              />
              {fieldErrors.name && (
                <p className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            {/* 2. Hàng 2 cột: Số tiền (đ) + Ngày đóng */}
            <div className="grid grid-cols-2 gap-2.5">
              <div ref={amountWrapperRef} className="space-y-1">
                <Label
                  htmlFor="item-amount"
                  className="text-xs font-extrabold text-foreground"
                >
                  {form.is_variable_amount
                    ? "Tạm tính (đ)"
                    : "Số tiền (đ)"}
                </Label>
                <MoneyInput
                  id="item-amount"
                  placeholder="3.000.000"
                  value={form.amount}
                  onValueChange={(val) => {
                    setForm((prev) => ({ ...prev, amount: val }));
                    if (fieldErrors.amount) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        amount: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.amount)}
                  className="h-11 text-base font-black tabular-nums"
                />
                {fieldErrors.amount && (
                  <p className="text-[11px] font-extrabold text-rose-600 dark:text-rose-400 leading-snug">
                    {fieldErrors.amount}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="item-due-date"
                  className="text-xs font-extrabold text-foreground"
                >
                  Ngày đóng
                </Label>
                <Input
                  ref={dueDateInputRef}
                  id="item-due-date"
                  type="date"
                  autoComplete="off"
                  value={form.next_due_date}
                  onChange={(e) => handleDueDateChange(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.next_due_date)}
                  className="h-11 text-sm font-extrabold"
                />
                {fieldErrors.next_due_date && (
                  <p className="text-[11px] font-extrabold text-rose-600 dark:text-rose-400 leading-snug">
                    {fieldErrors.next_due_date}
                  </p>
                )}
              </div>
            </div>

            {/* 3. Kiểu số tiền: Cố định | Thay đổi theo tháng */}
            <div className="space-y-1">
              <Label className="text-xs font-extrabold text-foreground">
                Mức tiền mỗi kỳ
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, is_variable_amount: false }))
                  }
                  className={cn(
                    "min-h-10 rounded-2xl border-2 border-b-3 px-3 py-1.5 text-xs font-black transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    !form.is_variable_amount
                      ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                      : "border-border border-b-[#DCD3C4] bg-card text-muted-foreground hover:text-foreground dark:border-b-[#151A24]"
                  )}
                >
                  Cố định
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, is_variable_amount: true }))
                  }
                  className={cn(
                    "min-h-10 rounded-2xl border-2 border-b-3 px-3 py-1.5 text-xs font-black transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    form.is_variable_amount
                      ? "border-amber-500 border-b-amber-600 bg-amber-400 text-amber-950"
                      : "border-border border-b-[#DCD3C4] bg-card text-muted-foreground hover:text-foreground dark:border-b-[#151A24]"
                  )}
                >
                  Thay đổi theo tháng
                </button>
              </div>
            </div>

            {/* 4. Lặp lại: 3 chip gọn 1 hàng */}
            <div className="space-y-1">
              <Label className="text-xs font-extrabold text-foreground">
                Lặp lại
              </Label>
              <div className="grid grid-cols-3 gap-1.5">
                {CORE_CYCLES.map((cycle) => {
                  const selected = form.billing_cycle === cycle.value;
                  return (
                    <button
                      key={cycle.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          billing_cycle: cycle.value,
                        }))
                      }
                      className={cn(
                        "min-h-10 rounded-2xl border-2 border-b-3 px-2 py-1.5 text-xs font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                        selected
                          ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                          : "border-border border-b-[#DCD3C4] bg-card text-muted-foreground hover:text-foreground dark:border-b-[#151A24]"
                      )}
                    >
                      {cycle.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* + Tùy chọn thêm (mặc định đóng) */}
            <ItemFormMoreOptions
              open={moreOpen}
              onToggle={() => setMoreOpen((prev) => !prev)}
              isEditing={isEditing}
              form={form}
              setForm={setForm}
              wallets={wallets}
              groups={groups}
              onSelectSpace={handleSelectSpace}
            />
          </div>

          {/* 1 nút chính duy nhất nổi 3D ở đáy */}
          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5 md:py-3">
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              <span>{isEditing ? "Lưu thay đổi" : "Lưu hóa đơn"}</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
