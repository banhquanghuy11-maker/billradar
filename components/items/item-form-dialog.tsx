"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ExternalLink,
  Loader2,
  Plus,
  Sparkles,
  User,
  Users,
  Wallet,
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
  STUDENT_PRESETS,
  type StudentPreset,
} from "@/src/lib/presets";
import { getServiceVisualByKey } from "@/src/lib/service-icons";
import { getWalletVisual, type WalletDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { GroupIconGlyph } from "@/components/groups/group-icon";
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

const EMPTY_GROUPS: GroupDTO[] = [];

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
  default_wallet_id: string | null;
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

interface FieldErrors {
  name?: string;
  amount?: string;
  next_due_date?: string;
}

const CORE_CYCLES: Array<{ value: BillingCycle; label: string }> = [
  { value: "monthly", label: "Hàng tháng" },
  { value: "weekly", label: "Hàng tuần" },
  { value: "yearly", label: "Hàng năm" },
];

const QUICK_TYPES: Array<{
  value: ItemType;
  label: string;
  activeClass: string;
}> = [
  {
    value: "fixed_bill",
    label: "Hóa đơn",
    activeClass:
      "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white",
  },
  {
    value: "subscription",
    label: "Gói đăng ký",
    activeClass: "border-rose-600 border-b-rose-700 bg-rose-500 text-white",
  },
  {
    value: "trial",
    label: "Dùng thử",
    activeClass: "border-amber-600 border-b-amber-700 bg-amber-500 text-white",
  },
];

const QUICK_SPLITS = [1, 2, 3, 4];

function createInitialState(
  editingItem?: RecurringItemDTO | null,
  preset?: StudentPreset | null,
  parsed?: QuickParsedItem | null,
  groups: GroupDTO[] = EMPTY_GROUPS,
  defaultGroupId: string | null = null
): FormState {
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
  const [form, setForm] = React.useState<FormState>(() =>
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

  // Chỉ khởi tạo lại form khi modal chuyển từ đóng -> mở (hoặc đổi khoản đang sửa),
  // TUYỆT ĐỐI không reset khi component cha re-render hay bàn phím Android đổi kích thước viewport!
  const prevInitKeyRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!open) {
      prevInitKeyRef.current = "";
      return;
    }

    const initKey = `${editingItem?.id ?? "new"}|${initialPreset?.id ?? ""}|${initialParsed?.name ?? ""}|${defaultGroupId ?? ""}`;
    if (prevInitKeyRef.current === initKey) {
      return;
    }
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

  // Tải danh sách Ví ở nền để chọn Ví trừ tiền mặc định trong Tùy chọn thêm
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
        // Bỏ qua lỗi mạng phụ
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

  const parsedAmount = Number(form.amount);
  const parsedSplit = Math.max(1, Math.trunc(Number(form.split_count) || 1));
  const hasValidAmount =
    form.amount.trim() !== "" &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= 0;
  const splitBreakdown = hasValidAmount
    ? calculateSplitBreakdown(parsedAmount, parsedSplit)
    : null;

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
      // Tự cuộn mượt tới ô đầu tiên bị thiếu và focus ngay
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
        const inputEl = amountWrapperRef.current.querySelector("input");
        inputEl?.focus();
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
          : Math.max(0, Math.min(90, Math.trunc(Number(form.remind_before_days) || 0))),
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
        {/* Đầu Modal siêu gọn 1 hàng (đã có nút × góc trên phải) */}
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
          {/* Vùng cuộn mượt thích ứng chiều cao khi bàn phím Android/iOS bật */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-3 md:px-5">
            {/* Dải mẫu chọn nhanh 1 chạm */}
            {!isEditing && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 -mx-0.5 px-0.5">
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
                        "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-b-3 px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                        active
                          ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] text-emerald-800 ring-2 ring-emerald-400/35 dark:border-emerald-500 dark:bg-emerald-950/70 dark:text-emerald-200"
                          : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/50 dark:border-b-[#151A24]"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-lg",
                          visual.bgClass
                        )}
                      >
                        <PresetIcon className="size-3" />
                      </span>
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {serverError && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {serverError}
                </AlertDescription>
              </Alert>
            )}

            {/* Ô CỐT LÕI 1: Tên hóa đơn */}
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

            {/* Ô CỐT LÕI 2: Hàng 2 cột gọn gàng — Số tiền (đ) + Ngày đóng */}
            <div className="grid grid-cols-2 gap-2.5">
              <div ref={amountWrapperRef} className="space-y-1">
                <Label
                  htmlFor="item-amount"
                  className="text-xs font-extrabold text-foreground"
                >
                  Số tiền (đ)
                </Label>
                <MoneyInput
                  id="item-amount"
                  placeholder="3.000.000"
                  value={form.amount}
                  onValueChange={(val) => {
                    setForm((prev) => ({ ...prev, amount: val }));
                    if (fieldErrors.amount) {
                      setFieldErrors((prev) => ({ ...prev, amount: undefined }));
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

            {/* Ô CỐT LÕI 3: Lặp lại (3 chip nhỏ gọn 1 hàng) */}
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

            {/* 1 DÒNG THU GỌN "+ Tùy chọn thêm" (mặc định ĐÓNG) */}
            <div className="rounded-2xl border-2 border-dashed border-border bg-muted/25">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((prev) => !prev)}
                className="flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-xs font-extrabold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Plus
                    className={cn(
                      "size-3.5 text-primary transition-transform",
                      moreOpen && "rotate-45"
                    )}
                  />
                  <span>Tùy chọn thêm</span>
                  {(form.item_type === "trial" ||
                    parsedSplit > 1 ||
                    Boolean(form.default_wallet_id)) && (
                    <span className="rounded-full bg-[#E8FBF3] px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      Đã chỉnh
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 transition-transform duration-200",
                    moreOpen && "rotate-180"
                  )}
                />
              </button>

              {moreOpen && (
                <div className="space-y-3 border-t-2 border-border/70 px-3 py-3">
                  {/* Loại: Hóa đơn / Gói đăng ký / Dùng thử */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-extrabold">Loại</Label>
                    <div className="grid grid-cols-3 gap-1.5">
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
                              "min-h-9 rounded-2xl border-2 border-b-3 px-2 py-1 text-xs font-extrabold transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                              selected
                                ? typeOption.activeClass
                                : "border-border border-b-[#DCD3C4] bg-card text-muted-foreground dark:border-b-[#151A24]"
                            )}
                          >
                            {typeOption.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ví trừ tiền mặc định */}
                  {wallets.length > 0 && (
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5 text-xs font-extrabold">
                        <Wallet className="size-3.5 text-emerald-500" />
                        <span>Ví trừ tiền mặc định</span>
                      </Label>
                      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              default_wallet_id: null,
                            }))
                          }
                          className={cn(
                            "min-h-8 shrink-0 rounded-full border-2 px-2.5 text-xs font-extrabold cursor-pointer",
                            form.default_wallet_id === null
                              ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                              : "border-border bg-card text-muted-foreground"
                          )}
                        >
                          Tự chọn khi đóng
                        </button>
                        {wallets.map((w) => {
                          const selected = form.default_wallet_id === w.id;
                          const vis = getWalletVisual(w.color, w.type);
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  default_wallet_id: w.id,
                                }))
                              }
                              className={cn(
                                "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                                selected
                                  ? "border-emerald-500 bg-emerald-500 text-white"
                                  : "border-border bg-card text-foreground"
                              )}
                            >
                              <span>{vis.emoji}</span>
                              <span>{w.name}</span>
                              {selected && <Check className="size-3" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Không gian Cá nhân / Nhóm chung */}
                  {groups.length > 0 && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-extrabold">Không gian</Label>
                      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        <button
                          type="button"
                          onClick={() => handleSelectSpace(null)}
                          className={cn(
                            "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 px-2.5 text-xs font-extrabold cursor-pointer",
                            form.group_id === null
                              ? "border-sky-500 bg-sky-500 text-white"
                              : "border-border bg-card text-muted-foreground"
                          )}
                        >
                          <User className="size-3" />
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
                                "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                                active
                                  ? "border-rose-500 bg-rose-500 text-white"
                                  : "border-border bg-card text-muted-foreground"
                              )}
                            >
                              <GroupIconGlyph icon={g.icon} className="size-3" />
                              <span>{g.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Số người chia */}
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="item-split-count"
                      className="text-xs font-extrabold"
                    >
                      Chia nhóm (số người)
                    </Label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {QUICK_SPLITS.map((num) => {
                        const selected = parsedSplit === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                split_count: String(num),
                              }))
                            }
                            className={cn(
                              "h-9 rounded-xl border-2 text-xs font-black cursor-pointer",
                              selected
                                ? "border-rose-500 bg-rose-500 text-white"
                                : "border-border bg-card text-foreground"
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
                        step={1}
                        autoComplete="off"
                        value={form.split_count}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            split_count: e.target.value,
                          }))
                        }
                        className="h-9 px-1 text-center text-xs font-black"
                      />
                    </div>
                    {splitBreakdown && splitBreakdown.splitCount > 1 && (
                      <p className="flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-300">
                        <Users className="size-3.5" />
                        Phần bạn:{" "}
                        <strong className="font-black">
                          {formatVND(splitBreakdown.myShare)}
                        </strong>{" "}
                        · Thu lại:{" "}
                        <strong className="font-black">
                          {formatVND(splitBreakdown.amountToCollect)}
                        </strong>
                      </p>
                    )}
                  </div>

                  {/* Nhắc trước + Danh mục */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label
                        htmlFor="item-remind-days"
                        className="text-xs font-extrabold"
                      >
                        Nhắc trước (ngày)
                      </Label>
                      <Input
                        id="item-remind-days"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={90}
                        step={1}
                        autoComplete="off"
                        value={form.remind_before_days}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            remind_before_days: e.target.value,
                          }))
                        }
                        className="h-10 text-sm font-bold"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label
                        htmlFor="item-category"
                        className="text-xs font-extrabold"
                      >
                        Danh mục
                      </Label>
                      <Input
                        id="item-category"
                        list="tingvi-categories"
                        autoComplete="off"
                        placeholder="Nhà ở, Giải trí..."
                        value={form.category}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            category: e.target.value,
                          }))
                        }
                        className="h-10 text-sm font-bold"
                      />
                      <datalist id="tingvi-categories">
                        {CATEGORY_SUGGESTIONS.map((cat) => (
                          <option key={cat} value={cat} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  {/* Chu kỳ mở rộng (Theo quý / Tùy chỉnh) & Trạng thái khi sửa */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs font-extrabold">
                        Chu kỳ khác
                      </Label>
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
                        <SelectTrigger className="h-10 w-full rounded-2xl border-2">
                          <SelectValue>
                            {BILLING_CYCLE_LABELS[form.billing_cycle]}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {(
                            Object.keys(BILLING_CYCLE_LABELS) as BillingCycle[]
                          ).map((cycle) => (
                            <SelectItem key={cycle} value={cycle}>
                              {BILLING_CYCLE_LABELS[cycle]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {form.billing_cycle === "custom_days" && (
                      <div className="space-y-1">
                        <Label
                          htmlFor="item-custom-days"
                          className="text-xs font-extrabold"
                        >
                          Lặp mỗi (ngày)
                        </Label>
                        <Input
                          id="item-custom-days"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={3650}
                          step={1}
                          autoComplete="off"
                          placeholder="VD: 30"
                          value={form.custom_interval_days}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              custom_interval_days: e.target.value,
                            }))
                          }
                          className="h-10 text-sm font-bold"
                        />
                      </div>
                    )}

                    {isEditing && (
                      <div className="space-y-1">
                        <Label className="text-xs font-extrabold">
                          Trạng thái
                        </Label>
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
                          <SelectTrigger className="h-10 w-full rounded-2xl border-2">
                            <SelectValue>
                              {ITEM_STATUS_LABELS[form.status]}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {(
                              Object.keys(ITEM_STATUS_LABELS) as ItemStatus[]
                            ).map((st) => (
                              <SelectItem key={st} value={st}>
                                {ITEM_STATUS_LABELS[st]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>

                  {/* Link hủy gói cho gói dùng thử / đăng ký */}
                  {(form.item_type === "trial" ||
                    form.item_type === "subscription") && (
                    <div className="space-y-1">
                      <Label
                        htmlFor="item-cancel-url"
                        className="flex items-center gap-1.5 text-xs font-extrabold"
                      >
                        <ExternalLink className="size-3.5 text-rose-500" />
                        <span>Link hủy gói (tùy chọn)</span>
                      </Label>
                      <Input
                        id="item-cancel-url"
                        type="url"
                        autoComplete="off"
                        placeholder="https://..."
                        value={form.cancel_url}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            cancel_url: e.target.value,
                          }))
                        }
                        className="h-10 text-sm"
                      />
                    </div>
                  )}

                  {/* Hóa đơn biến động */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card px-3 py-2">
                    <Label
                      htmlFor="item-variable"
                      className="text-xs font-extrabold"
                    >
                      Số tiền thay đổi mỗi tháng (Điện/Nước)
                    </Label>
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

                  {/* Ghi chú */}
                  <div className="space-y-1">
                    <Label
                      htmlFor="item-notes"
                      className="text-xs font-extrabold"
                    >
                      Ghi chú
                    </Label>
                    <Textarea
                      id="item-notes"
                      rows={2}
                      autoComplete="off"
                      placeholder="VD: Chuyển khoản chủ trọ trước ngày 5..."
                      value={form.notes}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, notes: e.target.value }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Chân modal siêu gọn: CHỈ 1 nút 3D màu xanh ngọc "Lưu hóa đơn" */}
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
