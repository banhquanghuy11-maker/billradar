"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import { STUDENT_PRESETS, type StudentPreset } from "@/src/lib/presets";
import { BillCard } from "@/components/items/bill-card";
import type { RecurringItemDTO } from "@/components/items/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface HomeBillsListProps {
  items: RecurringItemDTO[];
  searchOpen: boolean;
  onCloseSearch: () => void;
  togglingItemId: string | null;
  onAddNew: (preset?: StudentPreset | null) => void;
  onOpenDetail: (item: RecurringItemDTO) => void;
  onPay: (item: RecurringItemDTO) => void;
  onToggleContribution: (item: RecurringItemDTO) => void;
  onOpenQR: (item: RecurringItemDTO) => void;
  onEdit: (item: RecurringItemDTO) => void;
  onUpdateStatus: (item: RecurringItemDTO, nextStatus: ItemStatus) => void;
  onDelete: (item: RecurringItemDTO) => void;
}

const STARTER_PRESET_IDS = ["rent", "utilities", "telecom"];

export function HomeBillsList({
  items,
  searchOpen,
  onCloseSearch,
  togglingItemId,
  onAddNew,
  onOpenDetail,
  onPay,
  onToggleContribution,
  onOpenQR,
  onEdit,
  onUpdateStatus,
  onDelete,
}: HomeBillsListProps) {
  const [filterMode, setFilterMode] = React.useState<"upcoming" | "all">(
    "upcoming"
  );
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    if (!searchOpen) setQuery("");
  }, [searchOpen]);

  const displayed = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => {
        if (filterMode === "upcoming" && i.days_left > 14) return false;
        if (q) {
          return (
            i.name.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q) ||
            (i.group_name || "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.days_left - b.days_left);
  }, [items, filterMode, query]);

  const starterPresets = React.useMemo(
    () =>
      STARTER_PRESET_IDS.map((id) =>
        STUDENT_PRESETS.find((p) => p.id === id)
      ).filter((p): p is StudentPreset => Boolean(p)),
    []
  );

  return (
    <div className="space-y-3">
      {searchOpen && (
        <div className="relative flex items-center gap-1.5">
          <Input
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên hóa đơn, nhóm..."
            className="h-10 rounded-2xl border-2 pr-9 text-sm font-bold"
          />
          <button
            type="button"
            onClick={onCloseSearch}
            aria-label="Đóng tìm kiếm"
            className="absolute right-2 flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Hàng lọc nhỏ + nút + Thêm hóa đơn */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex gap-1 rounded-2xl border-2 border-slate-200 bg-slate-100 p-1 dark:border-[#2A3E48] dark:bg-[#162329]">
          {(
            [
              { id: "upcoming" as const, label: "Sắp đến hạn" },
              { id: "all" as const, label: `Tất cả (${items.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={cn(
                "rounded-xl px-3 py-1 text-xs whitespace-nowrap transition-all cursor-pointer",
                filterMode === tab.id
                  ? "tactile-chip border-slate-200 bg-white font-black text-slate-900 dark:border-[#344C59] dark:bg-[#243640] dark:text-white"
                  : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onAddNew(null)}
          className="tactile-chip inline-flex h-9 items-center gap-1 border-[#6D28D9] bg-[#8B5CF6] px-3 text-xs font-black text-white hover:brightness-105 cursor-pointer"
        >
          <Plus className="size-3.5 stroke-[2.5]" />
          <span>Hóa đơn</span>
        </button>
      </div>

      {displayed.length === 0 ? (
        <div className="tactile-card px-5 py-7 text-center space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              {items.length === 0
                ? "Chưa có khoản nào"
                : filterMode === "upcoming"
                  ? "Không có khoản sắp đến hạn trong 14 ngày"
                  : "Không tìm thấy hóa đơn khớp"}
            </p>
            {items.length === 0 && (
              <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
                Lưu tiền nhà, điện nước hay gói dùng thử để TingVí nhắc sớm trước ngày đóng.
              </p>
            )}
          </div>

          {items.length === 0 && (
            <div className="space-y-2.5">
              <Button
                type="button"
                size="sm"
                onClick={() => onAddNew(null)}
                className="rounded-xl font-semibold"
              >
                <Plus className="size-4" />
                <span>Thêm hóa đơn đầu tiên</span>
              </Button>
              <div className="flex flex-wrap justify-center gap-1.5">
                {starterPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onAddNew(preset)}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-slate-100 px-3 text-[11px] font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
                  >
                    <span>+ {preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {items.length > 0 && filterMode === "upcoming" && (
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer dark:text-emerald-400"
            >
              Xem tất cả {items.length} hóa đơn →
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {displayed.map((item) => (
            <BillCard
              key={item.id}
              item={item}
              togglingContribution={togglingItemId === item.id}
              onOpenDetail={onOpenDetail}
              onPay={onPay}
              onToggleContribution={onToggleContribution}
              onOpenQR={onOpenQR}
              onEdit={onEdit}
              onUpdateStatus={onUpdateStatus}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
