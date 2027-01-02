"use client";

import * as React from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import {
  getTxCategoryMeta,
  getVnDateKey,
  type TransactionDTO,
} from "@/src/lib/wallets";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface HomeJournalListProps {
  transactions: TransactionDTO[];
  todayKey: string;
  searchOpen: boolean;
  onCloseSearch: () => void;
  onDeleteTx: (tx: TransactionDTO) => void;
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

export function HomeJournalList({
  transactions,
  todayKey,
  searchOpen,
  onCloseSearch,
  onDeleteTx,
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
        <div className="relative flex items-center gap-1.5">
          <Input
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm món chi, ví, ghi chú..."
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

      {grouped.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-border bg-card/60 px-4 py-7 text-center space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-black text-foreground">
              {query.trim()
                ? "Không tìm thấy khoản nào khớp"
                : "Chưa có giao dịch"}
            </p>
            <p className="mx-auto max-w-xs text-xs font-medium leading-relaxed text-muted-foreground">
              {query.trim()
                ? "Thử nhập từ khóa khác hoặc xóa bộ lọc tìm kiếm."
                : "Ghi các khoản ăn uống, đi lại mỗi ngày để TingVí tính ngay hôm nay bạn được tiêu bao nhiêu."}
            </p>
          </div>
          {!query.trim() && (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"))
              }
              className="rounded-xl font-bold"
            >
              <Plus className="size-4" />
              <span>Ghi thử khoản đầu tiên</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {grouped.map(([dateKey, rows]) => {
            const dayExpense = rows
              .filter((r) => r.type === "expense")
              .reduce((s, r) => s + r.amount, 0);

            return (
              <div key={dateKey} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-black text-muted-foreground">
                    {formatDayHeader(dateKey, todayKey)}
                  </span>
                  {dayExpense > 0 && (
                    <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                      {hideAmounts ? "••••" : `-${formatVND(dayExpense)}`}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {rows.map((tx) => {
                    const meta = getTxCategoryMeta(tx.category, tx.type);
                    const isIncome = tx.type === "income";
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-border bg-card px-3 py-2.5 transition-colors hover:border-emerald-200 dark:hover:border-emerald-900/70"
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
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                        >
                          <span
                            className={cn(
                              "flex size-9 shrink-0 items-center justify-center rounded-xl text-base",
                              meta.softBgClass
                            )}
                          >
                            {meta.emoji}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-extrabold text-foreground">
                              {tx.note === "Sửa tiền thật"
                                ? "Điều chỉnh số dư"
                                : tx.note || meta.label}
                            </span>
                            <span className="block truncate text-[11px] font-bold text-muted-foreground">
                              {meta.label}
                              {tx.wallet_name ? ` · ${tx.wallet_name}` : ""}
                              {` · ${formatTimeOnly(tx.occurred_at)}`}
                            </span>
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={cn(
                              "text-sm font-black tabular-nums whitespace-nowrap",
                              isIncome
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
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
                            className="hidden sm:flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                          </button>

                          <button
                            type="button"
                            aria-label="Xóa giao dịch"
                            onClick={() => onDeleteTx(tx)}
                            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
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
