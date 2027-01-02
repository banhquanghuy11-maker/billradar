"use client";

import * as React from "react";
import {
  ArrowDownLeft,
  Briefcase,
  Car,
  Coffee,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Pencil,
  Plus,
  Receipt,
  Scale,
  ShoppingBag,
  Tag,
  Trash2,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import {
  getTxCategoryMeta,
  getVnDateKey,
  isBalanceAdjustmentCategory,
  type TransactionDTO,
} from "@/src/lib/wallets";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { Input } from "@/components/ui/input";

interface HomeJournalListProps {
  transactions: TransactionDTO[];
  todayKey: string;
  searchOpen: boolean;
  onCloseSearch: () => void;
  onDeleteTx: (tx: TransactionDTO) => void;
  emptyMode?: "today" | "all";
  onSwitchToAll?: () => void;
  totalAllCount?: number;
}

function formatTimeOnly(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function formatDayHeader(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return "Hôm nay";
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const y = new Date(Date.UTC(ty, tm - 1, td - 1));
  const yKey = `${y.getUTCFullYear()}-${String(y.getUTCMonth() + 1).padStart(2, "0")}-${String(y.getUTCDate()).padStart(2, "0")}`;
  if (dateKey === yKey) return "Hôm qua";
  const [, m, d] = dateKey.split("-");
  return `${d}/${m}`;
}

function TransactionCategoryBadge({
  category,
  type,
}: {
  category: string;
  type: TransactionDTO["type"];
}) {
  if (isBalanceAdjustmentCategory(category)) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <Scale className="size-4.5" strokeWidth={1.9} />
      </span>
    );
  }

  if (type === "income") {
    if (category === "salary") {
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
          <Briefcase className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    }
    if (category === "bonus" || category === "gift" || category === "allowance") {
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
          <Gift className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    }
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
        <ArrowDownLeft className="size-4.5" strokeWidth={2} />
      </span>
    );
  }

  switch (category) {
    case "food":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
          <Utensils className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    case "snack":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
          <Coffee className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    case "transport":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
          <Car className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    case "shopping":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300">
          <ShoppingBag className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    case "home":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
          <Home className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    case "entertainment":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Gamepad2 className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    case "health":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
          <HeartPulse className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    case "bills":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
          <Receipt className="size-4.5" strokeWidth={1.9} />
        </span>
      );
    default:
      return (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Tag className="size-4.5" strokeWidth={1.9} />
        </span>
      );
  }
}

export function HomeJournalList({
  transactions,
  todayKey,
  searchOpen,
  onCloseSearch,
  onDeleteTx,
  emptyMode = "all",
  onSwitchToAll,
  totalAllCount = 0,
}: HomeJournalListProps) {
  const { hideAmounts } = usePrivacy();
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    if (!searchOpen) setQuery("");
  }, [searchOpen]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) => {
      const meta = getTxCategoryMeta(tx.category, tx.type);
      return (
        (tx.note || "").toLowerCase().includes(q) ||
        meta.label.toLowerCase().includes(q) ||
        (tx.wallet_name || "").toLowerCase().includes(q)
      );
    });
  }, [transactions, query]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, TransactionDTO[]>();
    for (const tx of filtered.slice(0, 60)) {
      const key = getVnDateKey(tx.occurred_at);
      const list = map.get(key) ?? [];
      list.push(tx);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-3">
      {searchOpen && (
        <div className="relative flex items-center">
          <Input
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm món chi, ví, ghi chú..."
            className="h-10 rounded-2xl pr-9 text-sm font-medium"
          />
          <button
            type="button"
            onClick={onCloseSearch}
            aria-label="Đóng tìm kiếm"
            className="absolute right-2 flex size-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white px-5 py-8 text-center shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] space-y-3.5 dark:border-white/8 dark:bg-[#131A26] dark:shadow-none">
          <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Wallet className="size-5" strokeWidth={1.8} />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              {query.trim()
                ? "Không tìm thấy giao dịch khớp"
                : emptyMode === "today"
                  ? "Hôm nay chưa có giao dịch"
                  : "Chưa có giao dịch"}
            </p>
            <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
              {query.trim()
                ? "Thử nhập từ khóa khác hoặc xóa bộ lọc tìm kiếm."
                : emptyMode === "today" && totalAllCount > 0
                  ? "Các khoản ngày trước vẫn lưu đầy đủ ở mục Tất cả."
                  : "Ghi các khoản ăn uống, đi lại mỗi ngày để TingVí tính ngay hôm nay bạn được tiêu bao nhiêu."}
            </p>
          </div>
          {!query.trim() && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"))
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition-all hover:bg-emerald-700 active:scale-[0.98] cursor-pointer dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Plus className="size-4" />
                <span>
                  {emptyMode === "today" && totalAllCount > 0
                    ? "Ghi khoản mới"
                    : "Ghi khoản đầu tiên"}
                </span>
              </button>
              {emptyMode === "today" && totalAllCount > 0 && onSwitchToAll && (
                <button
                  type="button"
                  onClick={onSwitchToAll}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200/80 active:scale-[0.98] cursor-pointer dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Xem tất cả ({totalAllCount})
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([dateKey, rows]) => {
            const dayExpense = rows
              .filter(
                (r) =>
                  r.type === "expense" &&
                  !isBalanceAdjustmentCategory(r.category)
              )
              .reduce((s, r) => s + r.amount, 0);

            return (
              <div key={dateKey} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {formatDayHeader(dateKey, todayKey)}
                  </span>
                  {dayExpense > 0 && (
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {hideAmounts ? "••••" : `-${formatVND(dayExpense)}`}
                    </span>
                  )}
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] divide-y divide-slate-100 dark:border-white/8 dark:bg-[#131A26] dark:divide-white/6 dark:shadow-none">
                  {rows.map((tx) => {
                    const meta = getTxCategoryMeta(tx.category, tx.type);
                    const isIncome = tx.type === "income";
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-2.5 px-3.5 py-3 transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.025]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            window.dispatchEvent(
                              new CustomEvent("tingvi:open-quick-add", {
                                detail: { tx },
                              })
                            )
                          }
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          <TransactionCategoryBadge
                            category={tx.category}
                            type={tx.type}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {tx.note === "Sửa tiền thật"
                                ? "Điều chỉnh số dư"
                                : tx.note || meta.label}
                            </span>
                            <span className="mt-0.5 block truncate text-xs font-normal text-slate-500 dark:text-slate-400">
                              {meta.label}
                              {tx.wallet_name ? ` · ${tx.wallet_name}` : ""}
                              {` · ${formatTimeOnly(tx.occurred_at)}`}
                            </span>
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <span
                            className={cn(
                              "text-sm font-semibold tabular-nums whitespace-nowrap",
                              isIncome
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-700 dark:text-rose-400"
                            )}
                          >
                            {hideAmounts
                              ? "••••"
                              : `${isIncome ? "+" : "-"}${formatVND(tx.amount)}`}
                          </span>

                          <button
                            type="button"
                            aria-label="Sửa giao dịch"
                            onClick={() =>
                              window.dispatchEvent(
                                new CustomEvent("tingvi:open-quick-add", {
                                  detail: { tx },
                                })
                              )
                            }
                            className="hidden sm:flex size-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                          </button>

                          <button
                            type="button"
                            aria-label="Xóa giao dịch"
                            onClick={() => onDeleteTx(tx)}
                            className="flex size-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
