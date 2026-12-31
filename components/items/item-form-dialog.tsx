"use client";

import * as React from "react";
import {
  AlertCircle,
  ChevronDown,
  ExternalLink,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { cn } from "cn";
import type { BillingCycle, ItemStatus, ItemType } from "@/types/database";
import {
  calculateSplitBreakdown,
  formatVND,
  getTodayInHoChiMinh,
} from "@/src/lib/billing-date";
import type { GroupDTO } from "@/src/lib/groups";
import type { QuickParsedItem } from "@/src/lib/quick-parse";
import {
  CATEGORY_SUGGESTIONS,
  PAYMENT_SOURCE_SUGGESTIONS,
  STUDENT_PRESETS,
  type StudentPreset,
} from "@/src/lib/presets";
import { getServiceVisualByKey } from "@/src/lib/service-icons";
import { GroupIconGlyph } from "@/components/groups/group-icon";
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
  type RecurringItemDTO,
} from "./types";
import { QuickAddBar } from "./quick-add-bar";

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

interface FormState {
  group_id: string | null;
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

const QUICK_TYPES: Array<{
  value: ItemType;
  label: string;
  activeClass: string;
}> = [
  {
    value: "fixed_bill",
    label: "Hóa đơn",
    activeClass:
      "bg-emerald-500 text-white border-emerald-600 border-b-emerald-700",
  },
  {
    value: "subscription",
    label: "Gói đăng ký",
    activeClass:
      "bg-pink-500 text-white border-pink-600 border-b-pink-700",
  },
  {
    value: "trial",
    label: "Dùng thử",
    activeClass:
      "bg-amber-500 text-white border-amber-600 border-b-amber-700",
  },
];

const QUICK_SPLITS = [1, 2, 3, 4];

function createInitialState(
  editingItem?: RecurringItemDTO | null,
  preset?: StudentPreset | null,
  parsed?: QuickParsedItem | null,
  groups: GroupDTO[] = [],
  defaultGroupId: string | null = null
): FormState {
  const today = getTodayInHoChiMinh();
  const defaultDay = String(Number(today.slice(8, 10)) || 1);

  if (editingItem) {
    return {
      group_id: editingItem.group_id ?? null,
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

  const matchedGroup = defaultGroupId
    ? groups.find((g) => g.id === defaultGroupId) ?? null
    : null;
  const initialSplitFromGroup = matchedGroup
    ? String(Math.max(1, matchedGroup.member_count))
    : null;

  if (parsed) {
    return {
      group_id: matchedGroup?.id ?? null,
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
  editingItem,
  initialPreset,
  initialParsed,
  groups = [],
  defaultGroupId = null,
  onSaved,
}: ItemFormDialogProps) {
  const isEditing = Boolean(editingItem);
  const [selectedPresetId, setSelectedPresetId] = React.useState<string | null>(
    initialPreset?.id ?? null
  );
  const [form, setForm] = React.useState<FormState>(() =>
    createInitialState(
      editingItem,
      initialPreset,
      initialParsed,
      groups,
      defaultGroupId
    )
  );
  const [advancedOpen, setAdvancedOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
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
      setAdvancedOpen(false);
      setErrorMessage(null);
    }
  }, [open, editingItem, initialPreset, initialParsed, groups, defaultGroupId]);

  function applyQuickParsed(parsed: QuickParsedItem) {
    setSelectedPresetId(null);
    setErrorMessage(null);
    setForm((prev) => ({
      ...prev,
      name: parsed.name,
      category: parsed.category,
      item_type: parsed.item_type,
      amount:
        parsed.amount !== null
          ? String(parsed.amount)
          : parsed.isTrial
            ? "0"
            : prev.amount,
      split_count: parsed.hasSplit
        ? String(parsed.split_count)
        : prev.split_count,
      billing_cycle: parsed.billing_cycle,
      custom_interval_days: parsed.custom_interval_days
        ? String(parsed.custom_interval_days)
        : "",
      next_due_date: parsed.next_due_date,
      anchor_day: String(parsed.anchor_day),
      remind_before_days: String(parsed.remind_before_days),
    }));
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
      // Tự động gợi ý số người chia bằng số thành viên hiện tại của nhóm (vẫn cho chỉnh tay)
      split_count: targetGroup
        ? String(Math.max(1, targetGroup.member_count))
        : prev.split_count,
    }));
  }

  function applyPreset(preset: StudentPreset) {
    setSelectedPresetId(preset.id);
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
  const hasValidAmount =
    form.amount.trim() !== "" && Number.isFinite(parsedAmount) && parsedAmount >= 0;
  const splitBreakdown = hasValidAmount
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
    if (form.amount.trim() === "" || !Number.isFinite(amountNumber) || amountNumber < 0) {
      setErrorMessage("Vui lòng nhập số tiền hợp lệ (>= 0).");
      return;
    }

    const splitCountNumber = Number(form.split_count);
    if (!Number.isInteger(splitCountNumber) || splitCountNumber < 1) {
      setErrorMessage("Số người chia phải là số nguyên >= 1.");
      return;
    }

    const payload = {
      group_id: form.group_id ?? null,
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
        if (
          data.fieldErrors?.cancel_url ||
          data.fieldErrors?.custom_interval_days
        ) {
          setAdvancedOpen(true);
        }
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
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">
              {isEditing ? "Chỉnh sửa khoản chi" : "Thêm khoản chi trong 5 giây"}
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              {isEditing
                ? "Cập nhật nhanh số tiền, hạn đóng hoặc số người chia."
                : "Chạm 1 mẫu bên dưới hoặc điền nhanh 5 ô cốt lõi là xong!"}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 pb-4 md:px-6">
            {/* Thanh Nhập nhanh 1 dòng ngay đầu form thêm mới */}
            {!isEditing && (
              <QuickAddBar
                compact
                buttonLabel="Thêm nhanh"
                onApply={applyQuickParsed}
              />
            )}

            {/* Hàng Quick Presets kèm icon màu sắc vui mắt */}
            {!isEditing && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground">
                  <Sparkles className="size-3.5 text-amber-500" />
                  <span>Chọn nhanh mẫu phổ biến</span>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1.5 -mx-1 px-1">
                  {STUDENT_PRESETS.map((preset) => {
                    const active = selectedPresetId === preset.id;
                    const visual = getServiceVisualByKey(preset.serviceKey);
                    const PresetIcon = visual.icon;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={cn(
                          "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                          active
                            ? "border-emerald-500 border-b-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                            : "border-slate-200 border-b-slate-300 bg-white text-foreground hover:bg-slate-50 dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-6 items-center justify-center rounded-lg",
                            visual.bgClass
                          )}
                        >
                          <PresetIcon className="size-3.5" />
                        </span>
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="font-semibold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {/* Chọn Không gian: Cá nhân hoặc Nhóm chung */}
            {groups.length > 0 && (
              <div className="space-y-1.5">
                <Label className="font-extrabold">Không gian</Label>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                  <button
                    type="button"
                    onClick={() => handleSelectSpace(null)}
                    className={cn(
                      "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                      form.group_id === null
                        ? "border-sky-600 border-b-sky-700 bg-sky-500 text-white"
                        : "border-slate-200 border-b-slate-300 bg-white text-muted-foreground hover:text-foreground dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                    )}
                  >
                    <User className="size-3.5" />
                    <span>Cá nhân</span>
                  </button>

                  {groups.map((g) => {
                    const active = form.group_id === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => handleSelectSpace(g.id)}
                        className={cn(
                          "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                          active
                            ? "border-pink-600 border-b-pink-700 bg-pink-500 text-white"
                            : "border-slate-200 border-b-slate-300 bg-white text-muted-foreground hover:text-foreground dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                        )}
                      >
                        <GroupIconGlyph icon={g.icon} className="size-3.5" />
                        <span>{g.name}</span>
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none",
                            active
                              ? "bg-white/25 text-white"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {g.member_count} người
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          {/* 1. Tên khoản chi */}
          <div className="space-y-1.5">
            <Label htmlFor="item-name" className="font-extrabold">
              1. Tên khoản chi *
            </Label>
            <Input
              id="item-name"
              placeholder="VD: Tiền phòng trọ, Spotify, ChatGPT..."
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
              required
            />
          </div>

          {/* 2. Tổng số tiền (VNĐ) */}
          <div className="space-y-1.5">
            <Label htmlFor="item-amount" className="font-extrabold">
              2. Tổng số tiền (VNĐ) *
            </Label>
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
              className="text-base font-extrabold"
              required
            />
          </div>

          {/* 3. Loại: 3 nút bấm nổi khối */}
          <div className="space-y-1.5">
            <Label className="font-extrabold">3. Loại khoản chi</Label>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_TYPES.map((typeOption) => {
                const selected = form.item_type === typeOption.value;
                return (
                  <button
                    key={typeOption.value}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        item_type: typeOption.value,
                        remind_before_days:
                          typeOption.value === "trial"
                            ? "2"
                            : prev.remind_before_days,
                      }))
                    }
                    className={cn(
                      "rounded-2xl border-2 border-b-4 px-2 py-2.5 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                      selected
                        ? typeOption.activeClass
                        : "border-slate-200 border-b-slate-300 bg-white text-muted-foreground hover:text-foreground dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                    )}
                  >
                    {typeOption.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Ngày đến hạn tiếp theo */}
          <div className="space-y-1.5">
            <Label htmlFor="item-due-date" className="font-extrabold">
              4. Ngày đến hạn tiếp theo *
            </Label>
            <Input
              id="item-due-date"
              type="date"
              value={form.next_due_date}
              onChange={(e) => handleDueDateChange(e.target.value)}
              required
            />
          </div>

          {/* 5. Số người chia: nút nhanh 1, 2, 3, 4 + ô tự nhập + tự tính Phần của bạn */}
          <div className="space-y-2">
            <Label htmlFor="item-split-count" className="font-extrabold">
              5. Số người chia
            </Label>
            <div className="grid grid-cols-5 gap-2">
              {QUICK_SPLITS.map((num) => {
                const selected = parsedSplit === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, split_count: String(num) }))
                    }
                    className={cn(
                      "h-10 rounded-xl border-2 border-b-4 text-sm font-black transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                      selected
                        ? num > 1
                          ? "border-pink-600 border-b-pink-700 bg-pink-500 text-white"
                          : "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                        : "border-slate-200 border-b-slate-300 bg-white text-foreground hover:bg-slate-50 dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                    )}
                  >
                    {num}
                  </button>
                );
              })}
              <Input
                id="item-split-count"
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                aria-label="Tự nhập số người chia"
                placeholder="Khác"
                value={form.split_count}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, split_count: e.target.value }))
                }
                className="text-center font-extrabold px-1.5"
              />
            </div>

            {splitBreakdown && (
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-xs font-bold",
                  splitBreakdown.splitCount > 1
                    ? "border-pink-200 bg-pink-50/70 text-pink-900 dark:border-pink-900/60 dark:bg-pink-950/30 dark:text-pink-200"
                    : "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" />
                  Phần của bạn:{" "}
                  <strong className="text-sm font-black">
                    {formatVND(splitBreakdown.myShare)}
                  </strong>
                </span>
                {splitBreakdown.splitCount > 1 && (
                  <span>
                    Thu lại {splitBreakdown.friendsCount} bạn:{" "}
                    <strong className="font-black">
                      {formatVND(splitBreakdown.amountToCollect)}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Mục thu gọn "Tùy chọn nâng cao ▾" mặc định ĐANG ĐÓNG */}
          <div className="rounded-2xl border-2 border-dashed border-border bg-muted/20">
            <button
              type="button"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-extrabold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="size-3.5 text-primary" />
                Tùy chọn nâng cao
                <span className="font-semibold text-[11px] opacity-80">
                  (Chu kỳ, nguồn tiền, link hủy, ghi chú...)
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "size-4 transition-transform duration-200",
                  advancedOpen && "rotate-180"
                )}
              />
            </button>

            {advancedOpen && (
              <div className="space-y-3.5 border-t px-3.5 py-3.5">
                {/* Danh mục & Chu kỳ */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="item-category" className="text-xs font-bold">
                      Danh mục
                    </Label>
                    <Input
                      id="item-category"
                      list="tingvi-categories"
                      placeholder="VD: Nhà ở, Giải trí..."
                      value={form.category}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, category: e.target.value }))
                      }
                    />
                    <datalist id="tingvi-categories">
                      {CATEGORY_SUGGESTIONS.map((cat) => (
                        <option key={cat} value={cat} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">Chu kỳ thanh toán</Label>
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
                      <SelectTrigger className="w-full h-10 rounded-xl border-2 bg-white dark:bg-card">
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
                </div>

                {/* Ngày neo / Số ngày tùy chỉnh / Nhắc trước */}
                <div className="grid gap-3 sm:grid-cols-3">
                  {form.billing_cycle === "custom_days" ? (
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="item-custom-days"
                        className="text-xs font-bold"
                      >
                        Lặp mỗi (ngày) *
                      </Label>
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
                      <Label
                        htmlFor="item-anchor-day"
                        className="text-xs font-bold"
                      >
                        Ngày neo (1-31)
                      </Label>
                      <Input
                        id="item-anchor-day"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={31}
                        value={form.anchor_day}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            anchor_day: e.target.value,
                          }))
                        }
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="item-remind-days"
                      className="text-xs font-bold"
                    >
                      Nhắc trước (ngày)
                    </Label>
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
                      <Label className="text-xs font-bold">Trạng thái</Label>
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
                        <SelectTrigger className="w-full h-10 rounded-xl border-2 bg-white dark:bg-card">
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
                  <Label
                    htmlFor="item-payment-source"
                    className="text-xs font-bold"
                  >
                    Nguồn tiền thanh toán
                  </Label>
                  <Input
                    id="item-payment-source"
                    placeholder="VD: MoMo, Visa MB, Tiền mặt..."
                    value={form.payment_source}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        payment_source: e.target.value,
                      }))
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
                          "rounded-lg border px-2 py-0.5 text-[11px] font-bold transition-colors",
                          form.payment_source === src
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-white text-muted-foreground hover:bg-muted dark:bg-card"
                        )}
                      >
                        {src}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Link hủy gói */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="item-cancel-url"
                    className="flex items-center gap-1.5 text-xs font-bold"
                  >
                    <ExternalLink className="size-3.5" />
                    <span>Link hủy gói (dành cho gói dùng thử / đăng ký)</span>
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

                {/* Hóa đơn biến động & Tự động gia hạn */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2 dark:bg-card">
                    <div>
                      <Label
                        htmlFor="item-variable"
                        className="text-xs font-bold"
                      >
                        Hóa đơn biến động (VD: Điện &amp; Nước)
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Cho phép sửa số tiền thực tế khi bấm &ldquo;Đã đóng&rdquo;.
                      </p>
                    </div>
                    <Switch
                      id="item-variable"
                      checked={form.is_variable_amount}
                      onCheckedChange={(checked) =>
                        setForm((prev) => ({
                          ...prev,
                          is_variable_amount: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2 dark:bg-card">
                    <div>
                      <Label
                        htmlFor="item-auto-renew"
                        className="text-xs font-bold"
                      >
                        Tự động gia hạn / trừ tiền
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Bật nếu thẻ hoặc ví tự trừ khi tới hạn.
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
                </div>

                {/* Ghi chú */}
                <div className="space-y-1.5">
                  <Label htmlFor="item-notes" className="text-xs font-bold">
                    Ghi chú
                  </Label>
                  <Textarea
                    id="item-notes"
                    rows={2}
                    placeholder="Ghi chú thêm về chủ trọ, nhóm chia tiền..."
                    value={form.notes}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    className="rounded-xl border-2 bg-white dark:bg-card"
                  />
                </div>
              </div>
            )}
          </div>

          </div>

          {/* Cụm nút hành động chính cố định ở đáy Bottom Sheet */}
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
              {isEditing ? "Lưu thay đổi" : "Thêm khoản chi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
