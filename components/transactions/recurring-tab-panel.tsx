"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "cn";
import type { BillingCycle } from "@/types/database";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GroupDTO } from "@/src/lib/groups";
import type { StudentPreset } from "@/src/lib/presets";
import type { WalletDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import {
  ItemFormMoreOptions,
  type ItemFormState,
} from "@/components/items/item-form-more-options";
import { ItemFormPresets } from "@/components/items/item-form-presets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";

const CORE_CYCLES: Array<{ value: BillingCycle; label: string }> = [
  { value: "monthly", label: "Hàng tháng" },
  { value: "weekly", label: "Hàng tuần" },
  { value: "yearly", label: "Hàng năm" },
];

interface RecurringTabPanelProps {
  open: boolean;
  wallets: WalletDTO[];
  initialDate?: string | null;
  onCloseSheet: () => void;
  onSaved?: () => void;
}

interface FieldErrors {
  name?: string;
  amount?: string;
  next_due_date?: string;
}

function createDefaultRecurringState(initialDate?: string | null): ItemFormState {
  const dateStr =
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
      ? initialDate
      : getTodayInHoChiMinh();
  const defaultDay = String(Number(dateStr.slice(8, 10)) || 1);

  return {
    group_id: null,
    default_wallet_id: null,
    name: "",
    category: "Nhà ở",
    item_type: "fixed_bill",
    amount: "",
    is_variable_amount: false,
    split_count: "1",
    billing_cycle: "monthly",
    custom_interval_days: "",
    next_due_date: dateStr,
    anchor_day: defaultDay,
    remind_before_days: "3",
    payment_source: "",
    auto_renew: true,
    cancel_url: "",
    status: "active",
    notes: "",
  };
}

/**
 * Tab "Định kỳ" tích hợp trực tiếp trong QuickAddSheet:
 * Giữ nguyên 100% logic POST /api/items, không đóng modal, chuyển qua lại mượt giữa 3 tab.
 */
export function RecurringTabPanel({
  open,
  wallets,
  initialDate = null,
  onCloseSheet,
  onSaved,
}: RecurringTabPanelProps) {
  const [selectedPresetId, setSelectedPresetId] = React.useState<string | null>(
    null
  );
  const [form, setForm] = React.useState<ItemFormState>(() =>
    createDefaultRecurringState(initialDate)
  );
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [serverError, setServerError] = React.useState<string | null>(null);

  const nameInputRef = React.useRef<HTMLInputElement>(null);
  const amountWrapperRef = React.useRef<HTMLDivElement>(null);
  const dueDateInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) {
      setForm(createDefaultRecurringState(initialDate));
      setSelectedPresetId(null);
      setMoreOpen(false);
      setFieldErrors({});
      setServerError(null);
      return;
    }
    let active = true;
    fetch("/api/groups", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.groups)) return;
        setGroups(json.groups as GroupDTO[]);
      })
      .catch(() => {
        // Bỏ qua lỗi phụ tải nhóm
      });
    return () => {
      active = false;
    };
  }, [open, initialDate]);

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
      setForm((prev) => ({ ...prev, group_id: null, split_count: "1" }));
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
        nameInputRef.current.focus();
      } else if (nextErrors.amount && amountWrapperRef.current) {
        amountWrapperRef.current.querySelector("input")?.focus();
      } else if (nextErrors.next_due_date && dueDateInputRef.current) {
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
      const response = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setServerError(
          toFriendlyErrorMessage(
            data?.error ?? { status: response.status },
            "Chưa lưu được hóa đơn. Vui lòng kiểm tra lại."
          )
        );
        if (
          data.fieldErrors?.cancel_url ||
          data.fieldErrors?.custom_interval_days
        ) {
          setMoreOpen(true);
        }
        return;
      }

      triggerSparkleBurst();
      window.dispatchEvent(new CustomEvent("tingvi:recurring-changed"));
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: { text: `Đã lưu hóa đơn định kỳ · ${trimmedName}` },
        })
      );
      onSaved?.();
      onCloseSheet();
    } catch (err) {
      setServerError(
        toFriendlyErrorMessage(err, "Chưa kết nối được máy chủ, bạn thử lại nhé.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    form.name.trim().length > 0 &&
    (form.item_type === "trial"
      ? form.amount.trim() !== "" && Number(form.amount) >= 0
      : Number(form.amount) > 0);

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
        <ItemFormPresets
          selectedPresetId={selectedPresetId}
          onSelect={applyPreset}
        />

        {serverError && (
          <Alert variant="destructive" className="rounded-2xl border">
            <AlertCircle className="size-4" />
            <AlertDescription className="text-xs font-medium">
              {serverError}
            </AlertDescription>
          </Alert>
        )}

        {/* 1. Tên hóa đơn */}
        <div className="space-y-1.5">
          <Label
            htmlFor="quick-recurring-name"
            className="text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Tên hóa đơn
          </Label>
          <Input
            ref={nameInputRef}
            id="quick-recurring-name"
            type="text"
            autoComplete="off"
            placeholder="VD: Tiền phòng trọ, Internet, Netflix"
            value={form.name}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, name: e.target.value }));
              if (fieldErrors.name) {
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.name)}
            className="h-11 rounded-2xl text-sm font-medium"
          />
          {fieldErrors.name && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {fieldErrors.name}
            </p>
          )}
        </div>

        {/* 2. Số tiền + Ngày đóng */}
        <div className="grid grid-cols-2 gap-2.5">
          <div ref={amountWrapperRef} className="space-y-1.5">
            <Label
              htmlFor="quick-recurring-amount"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {form.is_variable_amount ? "Tạm tính (đ)" : "Số tiền (đ)"}
            </Label>
            <MoneyInput
              id="quick-recurring-amount"
              placeholder="3.000.000"
              value={form.amount}
              onValueChange={(val) => {
                setForm((prev) => ({ ...prev, amount: val }));
                if (fieldErrors.amount) {
                  setFieldErrors((prev) => ({ ...prev, amount: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.amount)}
              className="h-11 rounded-2xl text-sm font-semibold tabular-nums"
            />
            {fieldErrors.amount && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-snug">
                {fieldErrors.amount}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="quick-recurring-due-date"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Ngày đóng
            </Label>
            <Input
              ref={dueDateInputRef}
              id="quick-recurring-due-date"
              type="date"
              autoComplete="off"
              value={form.next_due_date}
              onChange={(e) => handleDueDateChange(e.target.value)}
              aria-invalid={Boolean(fieldErrors.next_due_date)}
              className="h-11 rounded-2xl text-sm font-medium"
            />
            {fieldErrors.next_due_date && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-snug">
                {fieldErrors.next_due_date}
              </p>
            )}
          </div>
        </div>

        {/* 3. Mức tiền mỗi kỳ */}
        <div className="space-y-1.5">
          <Label className="text-xs font-extrabold text-muted-foreground">
            Mức tiền mỗi kỳ
          </Label>
          <div className="grid grid-cols-2 gap-1 rounded-2xl border-2 border-slate-200 bg-slate-100 p-1 dark:border-[#2A3E48] dark:bg-[#162329]">
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, is_variable_amount: false }))
              }
              className={cn(
                "min-h-9 rounded-xl px-3 text-xs whitespace-nowrap transition-all cursor-pointer",
                !form.is_variable_amount
                  ? "tactile-chip border-slate-200 bg-white font-black text-slate-900 dark:border-[#344C59] dark:bg-[#243640] dark:text-white"
                  : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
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
                "min-h-9 rounded-xl px-3 text-xs whitespace-nowrap transition-all cursor-pointer",
                form.is_variable_amount
                  ? "tactile-chip border-[#D99B00] bg-[#FFC800] font-black text-amber-950"
                  : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              )}
            >
              Thay đổi theo tháng
            </button>
          </div>
        </div>

        {/* 4. Chu kỳ lặp lại */}
        <div className="space-y-1.5">
          <Label className="text-xs font-extrabold text-muted-foreground">
            Lặp lại
          </Label>
          <div className="grid grid-cols-3 gap-1 rounded-2xl border-2 border-slate-200 bg-slate-100 p-1 dark:border-[#2A3E48] dark:bg-[#162329]">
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
                    "min-h-9 rounded-xl px-2 text-xs whitespace-nowrap transition-all cursor-pointer",
                    selected
                      ? "tactile-chip border-[#6D28D9] bg-[#8B5CF6] font-black text-white"
                      : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  )}
                >
                  {cycle.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tùy chọn thêm */}
        <ItemFormMoreOptions
          open={moreOpen}
          onToggle={() => setMoreOpen((prev) => !prev)}
          isEditing={false}
          form={form}
          setForm={setForm}
          wallets={wallets}
          groups={groups}
          onSelectSpace={handleSelectSpace}
        />
      </div>

      {/* CTA đáy Tactile 3D đồng bộ 3 tab */}
      <div className="shrink-0 border-t-2 border-slate-200 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5 dark:border-[#2A3E48]">
        <button
          type="submit"
          disabled={submitting || !canSubmit}
          className={cn(
            "inline-flex h-12 w-full items-center justify-center gap-2 px-4 text-sm font-black tabular-nums",
            canSubmit
              ? "tactile-btn border-[#6D28D9] bg-[#8B5CF6] text-white hover:brightness-105 cursor-pointer disabled:opacity-70"
              : "rounded-2xl border-2 border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed dark:border-[#2A3E48] dark:bg-[#22333D] dark:text-slate-500"
          )}
        >
          {submitting && <Loader2 className="size-4 animate-spin" />}
          <span>Lưu hóa đơn định kỳ</span>
        </button>
      </div>
    </form>
  );
}
