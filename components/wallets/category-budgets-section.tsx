"use client";

import * as React from "react";
import {
  AlertCircle,
  Crown,
  Loader2,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import {
  FREE_LIMITS,
  PRO_LIMIT_REACHED_CODE,
} from "@/src/lib/pro-entitlements";
import {
  EXPENSE_CATEGORIES,
  getTxCategoryMeta,
} from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";

export interface CategoryBudgetRow {
  id: string;
  category: string;
  monthly_limit: number;
}

const BUDGET_PRESETS = [
  { amount: 500_000, label: "500k" },
  { amount: 1_000_000, label: "1tr" },
  { amount: 2_000_000, label: "2tr" },
  { amount: 3_000_000, label: "3tr" },
];

interface CategoryBudgetsSectionProps {
  monthSpentByCategory: Record<string, number>;
  hideNumbers?: boolean;
}

export function CategoryBudgetsSection({
  monthSpentByCategory,
  hideNumbers = false,
}: CategoryBudgetsSectionProps) {
  const { isPro, openUpsell } = usePro();
  const [budgets, setBudgets] = React.useState<CategoryBudgetRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [selectedCategory, setSelectedCategory] = React.useState("food");
  const [limitInput, setLimitInput] = React.useState("1000000");
  const [editingBudgetId, setEditingBudgetId] = React.useState<string | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const fetchBudgets = React.useCallback(async () => {
    try {
      const res = await fetch("/api/category-budgets", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setBudgets((json.budgets ?? []) as CategoryBudgetRow[]);
    } catch {
      // Bỏ qua lỗi mạng nền
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchBudgets();
  }, [fetchBudgets]);

  const budgetLimitReached =
    !isPro && budgets.length >= (FREE_LIMITS.maxCategoryBudgets ?? 3);

  function openAddDialog() {
    if (budgetLimitReached) {
      openUpsell("budgets");
      return;
    }
    const existingCats = new Set(budgets.map((b) => b.category));
    const firstUnused =
      EXPENSE_CATEGORIES.find((c) => !existingCats.has(c.id)) ??
      EXPENSE_CATEGORIES[0];
    setSelectedCategory(firstUnused.id);
    setLimitInput("1000000");
    setEditingBudgetId(null);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEditDialog(row: CategoryBudgetRow) {
    setSelectedCategory(row.category);
    setLimitInput(String(row.monthly_limit));
    setEditingBudgetId(row.id);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const num = Math.round(Number(limitInput));
    if (!Number.isFinite(num) || num <= 0) {
      setFormError("Nhập mức trần lớn hơn 0 nhé!");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/category-budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: selectedCategory,
          monthly_limit: num,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403 && json.code === PRO_LIMIT_REACHED_CODE) {
          setDialogOpen(false);
          openUpsell("budgets");
          return;
        }
        console.error("[CategoryBudgetsSection] save error:", json);
        setFormError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa lưu được mức trần, bạn thử lại nhé."
          )
        );
        return;
      }

      setDialogOpen(false);
      playCoinTing();
      triggerSparkleBurst();
      await fetchBudgets();
    } catch (err) {
      console.error("[CategoryBudgetsSection] save network error:", err);
      setFormError(
        toFriendlyErrorMessage(err, "Chưa lưu được mức trần, bạn thử lại nhé.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingBudgetId) return;
    setDeleting(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/category-budgets?id=${editingBudgetId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        console.error("[CategoryBudgetsSection] delete error:", json);
        setFormError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa xóa được mức trần, bạn thử lại nhé."
          )
        );
        return;
      }
      setBudgets((prev) => prev.filter((b) => b.id !== editingBudgetId));
      setDialogOpen(false);
    } catch (err) {
      console.error("[CategoryBudgetsSection] delete network error:", err);
      setFormError(
        toFriendlyErrorMessage(err, "Chưa xóa được mức trần, bạn thử lại nhé.")
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
              <ShieldAlert className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm sm:text-base font-black tracking-tight">
                Giới hạn chi tiêu
              </h2>
              {!isPro && (
                <p className="text-[10px] font-extrabold text-muted-foreground tabular-nums">
                  Đang dùng {budgets.length}/{FREE_LIMITS.maxCategoryBudgets} hũ
                </p>
              )}
            </div>
          </div>

          <Button
            type="button"
            size="xs"
            variant="secondary"
            onClick={openAddDialog}
            className="shrink-0"
          >
            {budgetLimitReached ? (
              <>
                <Crown className="size-3 text-amber-500" />
                <span>Thêm hũ</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Đặt mức trần</span>
              </>
            )}
          </Button>
        </div>

        {loading ? (
          <div className="h-14 animate-pulse rounded-2xl bg-muted/50" />
        ) : budgets.length === 0 ? (
          <button
            type="button"
            onClick={openAddDialog}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-border bg-muted/25 px-3.5 py-3 text-left transition-colors hover:bg-muted/45 cursor-pointer"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-foreground">
                Chưa đặt mức trần cho danh mục nào
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground">
                Đặt hạn mức Ăn vặt 500k, Ăn uống 2 triệu để TingVí nhắc khi sắp vượt.
              </p>
            </div>
            <Plus className="size-4 shrink-0 text-primary" />
          </button>
        ) : (
          <div className="space-y-2.5">
            {budgets.map((row) => {
              const meta = getTxCategoryMeta(row.category, "expense");
              const spent = monthSpentByCategory[row.category] ?? 0;
              const limit = Math.max(1, row.monthly_limit);
              const pct = Math.round((spent / limit) * 100);
              const isOver = spent >= limit;
              const isWarn = !isOver && pct >= 80;
              const diff = Math.abs(limit - spent);

              const barClass = isOver
                ? "bg-gradient-to-r from-rose-400 to-rose-500"
                : isWarn
                  ? "bg-gradient-to-r from-amber-400 to-orange-400"
                  : "bg-gradient-to-r from-emerald-400 to-emerald-500";

              const statusText = isOver
                ? `Vượt ${hideNumbers ? "••••" : formatShortCompactVnd(diff)} rồi nha`
                : isWarn
                  ? "Sắp chạm trần!"
                  : `Còn dư ${hideNumbers ? "••••" : formatShortCompactVnd(diff)}`;

              const statusColor = isOver
                ? "text-rose-600 dark:text-rose-400"
                : isWarn
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400";

              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => openEditDialog(row)}
                  className={cn(
                    "w-full rounded-2xl border-2 p-3 text-left transition-all active:scale-[0.99] cursor-pointer",
                    isOver
                      ? "border-rose-200 bg-[#FFE4EC]/55 dark:border-rose-900/70 dark:bg-rose-950/30"
                      : isWarn
                        ? "border-amber-200 bg-[#FEF3C7]/55 dark:border-amber-900/70 dark:bg-amber-950/30"
                        : "border-border bg-card hover:bg-muted/30"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl text-base",
                          meta.softBgClass
                        )}
                      >
                        {meta.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs sm:text-sm font-black text-foreground">
                          {meta.label}
                        </p>
                        <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                          {hideNumbers
                            ? "•••• / ••••"
                            : `${formatVND(spent)} / ${formatVND(limit)}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isOver && (
                        <TingViMascot
                          variant="alarm"
                          equipped={null}
                          className="size-8 shrink-0"
                        />
                      )}
                      <div className="text-right">
                        <p
                          className={cn(
                            "text-xs font-black whitespace-nowrap",
                            statusColor
                          )}
                        >
                          {statusText}
                        </p>
                        <p className="text-[10px] font-bold text-muted-foreground tabular-nums inline-flex items-center gap-0.5">
                          <span>{pct}%</span>
                          <Pencil className="size-2.5" />
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/90 dark:bg-[#131722]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        barClass
                      )}
                      style={{ width: `${Math.min(100, Math.max(3, pct))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Bottom Sheet Đặt / Sửa mức trần danh mục */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="text-base font-black">
                {editingBudgetId ? "Sửa mức trần chi tiêu" : "Đặt mức trần tháng"}
              </DialogTitle>
            </DialogHeader>
          </div>

          <form
            onSubmit={handleSave}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
              {formError && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-bold">
                    {formError}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-extrabold">Chọn danh mục</Label>
                <div className="flex flex-wrap gap-1.5">
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-extrabold transition-all cursor-pointer",
                        selectedCategory === cat.id
                          ? "border-rose-400 bg-[#FFE4EC] text-rose-800 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200"
                          : "border-border bg-card text-foreground"
                      )}
                    >
                      <span>{cat.emoji}</span>
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cat-budget-limit" className="text-xs font-extrabold">
                  Số tiền tối đa mỗi tháng (VNĐ)
                </Label>
                <MoneyInput
                  id="cat-budget-limit"
                  value={limitInput}
                  onValueChange={setLimitInput}
                  className="text-lg font-black tabular-nums"
                  required
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {BUDGET_PRESETS.map((p) => (
                    <button
                      key={p.amount}
                      type="button"
                      onClick={() => setLimitInput(String(p.amount))}
                      className={cn(
                        "min-h-9 rounded-full border-2 border-b-3 text-xs font-black tabular-nums active:border-b-0 active:translate-y-0.5 cursor-pointer",
                        Number(limitInput) === p.amount
                          ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                          : "border-border border-b-[#DCD3C4] bg-card text-foreground dark:border-b-[#151A28]"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
              {editingBudgetId && (
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  disabled={deleting || saving}
                  onClick={() => void handleDelete()}
                  aria-label="Xóa mức trần"
                >
                  {deleting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                disabled={saving || deleting}
                className="flex-1"
              >
                {saving && <Loader2 className="size-4 animate-spin" />}
                <span>Lưu mức trần</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
