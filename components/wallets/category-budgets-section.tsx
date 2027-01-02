"use client";

import * as React from "react";
import {
  AlertCircle,
  Car,
  Coffee,
  Crown,
  Gamepad2,
  HeartPulse,
  Home,
  Loader2,
  Pencil,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Trash2,
  Utensils,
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

function BudgetCategorySquircle({ category }: { category: string }) {
  switch (category) {
    case "food":
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
          <Utensils className="size-4" strokeWidth={1.9} />
        </span>
      );
    case "snack":
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
          <Coffee className="size-4" strokeWidth={1.9} />
        </span>
      );
    case "transport":
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
          <Car className="size-4" strokeWidth={1.9} />
        </span>
      );
    case "shopping":
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300">
          <ShoppingBag className="size-4" strokeWidth={1.9} />
        </span>
      );
    case "home":
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
          <Home className="size-4" strokeWidth={1.9} />
        </span>
      );
    case "entertainment":
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Gamepad2 className="size-4" strokeWidth={1.9} />
        </span>
      );
    case "health":
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
          <HeartPulse className="size-4" strokeWidth={1.9} />
        </span>
      );
    default:
      return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Tag className="size-4" strokeWidth={1.9} />
        </span>
      );
  }
}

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
      <CardContent className="p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <ShieldAlert className="size-4.5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm sm:text-base font-semibold tracking-tight text-foreground">
                Hạn mức chi tiêu
              </h2>
              {!isPro && (
                <p className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  Đang dùng {budgets.length}/{FREE_LIMITS.maxCategoryBudgets} hạn mức
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={openAddDialog}
            className={cn(
              "tactile-btn inline-flex h-9 shrink-0 items-center gap-1 px-3 text-xs font-black cursor-pointer",
              budgetLimitReached
                ? "border-[#D99B00] bg-[#FFC800] text-amber-950 hover:brightness-105"
                : "border-[#047857] bg-[#10B981] text-white hover:bg-[#059669]"
            )}
          >
            {budgetLimitReached ? (
              <>
                <Crown className="size-3.5" strokeWidth={2.4} />
                <span>Thêm hạn mức</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5 stroke-[2.6]" />
                <span>Đặt hạn mức</span>
              </>
            )}
          </button>
        </div>

        {loading ? (
          <div className="h-16 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/70" />
        ) : budgets.length === 0 ? (
          <button
            type="button"
            onClick={openAddDialog}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-3.5 text-left transition-colors hover:bg-slate-100/80 cursor-pointer dark:bg-slate-800/50 dark:hover:bg-slate-800"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-foreground">
                Chưa đặt hạn mức cho danh mục nào
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Đặt hạn mức Ăn vặt 500k, Ăn uống 2 triệu để TingVí nhắc khi sắp vượt.
              </p>
            </div>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <Plus className="size-4" />
            </span>
          </button>
        ) : (
          <div className="space-y-2.5">
            {budgets.map((row) => {
              const meta = getTxCategoryMeta(row.category, "expense");
              const spent = monthSpentByCategory[row.category] ?? 0;
              const limit = Math.max(1, row.monthly_limit);
              const pct = Math.round((spent / limit) * 100);
              const isDanger = pct > 90;
              const isWarn = !isDanger && pct >= 70;
              const isOver = spent > limit;
              const diff = Math.abs(limit - spent);

              const barClass = isDanger
                ? "bg-[#FF4B4B]"
                : isWarn
                  ? "bg-[#FFC800]"
                  : "bg-[#10B981]";

              const statusText = isOver
                ? `Vượt ${hideNumbers ? "••••" : formatShortCompactVnd(diff)}`
                : isDanger
                  ? "Gần chạm hạn mức"
                  : `Còn ${hideNumbers ? "••••" : formatShortCompactVnd(diff)}`;

              const statusColor = isDanger
                ? "text-[#FF4B4B]"
                : isWarn
                  ? "text-amber-600 dark:text-[#FFC800]"
                  : "text-[#10B981]";

              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => openEditDialog(row)}
                  className="tactile-chip w-full border-slate-200 bg-slate-50/70 p-3 text-left hover:border-emerald-400 cursor-pointer dark:border-[#2A3E48] dark:bg-[#162329] dark:hover:border-emerald-500/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BudgetCategorySquircle category={row.category} />
                      <div className="min-w-0">
                        <p className="truncate text-xs sm:text-sm font-extrabold text-foreground">
                          {meta.label}
                        </p>
                        <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                          {hideNumbers
                            ? "•••• / ••••"
                            : `${formatVND(spent)} / ${formatVND(limit)}`}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={cn(
                          "text-xs font-black whitespace-nowrap tabular-nums",
                          statusColor
                        )}
                      >
                        {statusText}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground tabular-nums">
                        <span>{pct}%</span>
                        <Pencil className="size-2.5" />
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 dark:bg-[#243640]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        barClass
                      )}
                      style={{ width: `${Math.min(100, Math.max(pct > 0 ? 5 : 0, pct))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Bottom Sheet Đặt / Sửa hạn mức danh mục */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">
                {editingBudgetId ? "Sửa hạn mức chi tiêu" : "Đặt hạn mức tháng"}
              </DialogTitle>
            </DialogHeader>
          </div>

          <form
            onSubmit={handleSave}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
              {formError && (
                <Alert variant="destructive" className="rounded-2xl border">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-medium">
                    {formError}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Chọn danh mục
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={cn(
                        "inline-flex min-h-8.5 items-center rounded-full border px-3 py-1 text-xs transition-all cursor-pointer",
                        selectedCategory === cat.id
                          ? "border-emerald-600 bg-emerald-600 font-semibold text-white"
                          : "border-slate-200/80 bg-white font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-200"
                      )}
                    >
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="cat-budget-limit"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Số tiền tối đa mỗi tháng (VNĐ)
                </Label>
                <MoneyInput
                  id="cat-budget-limit"
                  value={limitInput}
                  onValueChange={setLimitInput}
                  className="text-lg font-bold tabular-nums"
                  required
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {BUDGET_PRESETS.map((p) => (
                    <button
                      key={p.amount}
                      type="button"
                      onClick={() => setLimitInput(String(p.amount))}
                      className={cn(
                        "min-h-9 rounded-xl border text-xs font-semibold tabular-nums transition-all active:scale-95 cursor-pointer",
                        Number(limitInput) === p.amount
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-200"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-slate-200/70 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5 dark:border-white/8">
              {editingBudgetId && (
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  disabled={deleting || saving}
                  onClick={() => void handleDelete()}
                  aria-label="Xóa hạn mức"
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
                <span>Lưu hạn mức</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
