"use client";

import * as React from "react";
import {
  Check,
  ChevronDown,
  ExternalLink,
  Plus,
  User,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import type { BillingCycle, ItemStatus, ItemType } from "@/types/database";
import { calculateSplitBreakdown, formatVND } from "@/src/lib/billing-date";
import type { GroupDTO } from "@/src/lib/groups";
import { CATEGORY_SUGGESTIONS } from "@/src/lib/presets";
import { getWalletVisual, type WalletDTO } from "@/src/lib/wallets";
import { GroupIconGlyph } from "@/components/groups/group-icon";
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
import { BILLING_CYCLE_LABELS, ITEM_STATUS_LABELS } from "./types";

export interface ItemFormState {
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

interface ItemFormMoreOptionsProps {
  open: boolean;
  onToggle: () => void;
  isEditing: boolean;
  form: ItemFormState;
  setForm: React.Dispatch<React.SetStateAction<ItemFormState>>;
  wallets: WalletDTO[];
  groups: GroupDTO[];
  onSelectSpace: (groupId: string | null) => void;
}

export function ItemFormMoreOptions({
  open,
  onToggle,
  isEditing,
  form,
  setForm,
  wallets,
  groups,
  onSelectSpace,
}: ItemFormMoreOptionsProps) {
  const parsedAmount = Number(form.amount);
  const parsedSplit = Math.max(1, Math.trunc(Number(form.split_count) || 1));
  const hasValidAmount =
    form.amount.trim() !== "" &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= 0;
  const splitBreakdown = hasValidAmount
    ? calculateSplitBreakdown(parsedAmount, parsedSplit)
    : null;

  const hasCustomizedMore =
    form.item_type === "trial" ||
    parsedSplit > 1 ||
    Boolean(form.default_wallet_id) ||
    Boolean(form.group_id);

  return (
    <div className="rounded-2xl border-2 border-dashed border-border bg-muted/25">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-xs font-extrabold text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Plus
            className={cn(
              "size-3.5 text-primary transition-transform",
              open && "rotate-45"
            )}
          />
          <span>Tùy chọn thêm</span>
          {hasCustomizedMore && (
            <span className="rounded-full bg-[#E8FBF3] px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              Đã chỉnh
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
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
                    setForm((prev) => ({ ...prev, default_wallet_id: null }))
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
                  onClick={() => onSelectSpace(null)}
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
                      onClick={() => onSelectSpace(g.id)}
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
            <Label htmlFor="item-split-count" className="text-xs font-extrabold">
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
                      setForm((prev) => ({ ...prev, split_count: String(num) }))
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
                  setForm((prev) => ({ ...prev, split_count: e.target.value }))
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
              <Label htmlFor="item-category" className="text-xs font-extrabold">
                Danh mục
              </Label>
              <Input
                id="item-category"
                list="tingvi-categories"
                autoComplete="off"
                placeholder="Nhà ở, Giải trí..."
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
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

          {/* Chu kỳ mở rộng & Trạng thái */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-extrabold">Chu kỳ khác</Label>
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
                <Label className="text-xs font-extrabold">Trạng thái</Label>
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
                    <SelectValue>{ITEM_STATUS_LABELS[form.status]}</SelectValue>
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
                  setForm((prev) => ({ ...prev, cancel_url: e.target.value }))
                }
                className="h-10 text-sm"
              />
            </div>
          )}

          {/* Hóa đơn biến động */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card px-3 py-2">
            <Label htmlFor="item-variable" className="text-xs font-extrabold">
              Số tiền thay đổi mỗi tháng (Điện/Nước)
            </Label>
            <Switch
              id="item-variable"
              checked={form.is_variable_amount}
              onCheckedChange={(checked) =>
                setForm((prev) => ({ ...prev, is_variable_amount: checked }))
              }
            />
          </div>

          {/* Ghi chú */}
          <div className="space-y-1">
            <Label htmlFor="item-notes" className="text-xs font-extrabold">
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
  );
}
