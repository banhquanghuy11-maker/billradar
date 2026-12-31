"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import {
  calculateSinkingFundPlan,
  formatCompactVND,
  isSinkingFundEligible,
} from "@/src/lib/calendar-sinking";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import { GroupIconGlyph } from "@/components/groups/group-icon";
import type { RecurringItemDTO } from "@/components/items/types";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SinkingFundSectionProps {
  items: RecurringItemDTO[];
  onItemUpdated: (updated: RecurringItemDTO) => void;
  onOpenAddLongTerm?: () => void;
  onToast?: (msg: string) => void;
}

export function SinkingFundSection({
  items,
  onItemUpdated,
  onOpenAddLongTerm,
  onToast,
}: SinkingFundSectionProps) {
  const { isPro, openUpgradeModal } = usePro();
  const [hintCollapsed, setHintCollapsed] = React.useState(false);
  const [savingItemId, setSavingItemId] = React.useState<string | null>(null);
  const [editingItem, setEditingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [customAmount, setCustomAmount] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const eligibleEntries = React.useMemo(() => {
    return items
      .filter((item) => isSinkingFundEligible(item))
      .map((item) => ({
        item,
        plan: calculateSinkingFundPlan(item),
      }))
      .sort((a, b) => a.plan.daysLeft - b.plan.daysLeft);
  }, [items]);

  const totalMonthlyRecommended = React.useMemo(
    () =>
      eligibleEntries.reduce(
        (sum, entry) =>
          sum + (entry.plan.isCompleted ? 0 : entry.plan.monthlySuggested),
        0
      ),
    [eligibleEntries]
  );

  async function saveSinkingAmount(
    item: RecurringItemDTO,
    nextSavedAmount: number,
    successMsg: string
  ) {
    if (!isPro) {
      openUpgradeModal("sinking_quick_add");
      return false;
    }
    setErrorMessage(null);
    setSavingItemId(item.id);
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sinking_saved_amount: Math.max(0, Math.round(nextSavedAmount)),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.code === "PRO_REQUIRED") {
        openUpgradeModal("sinking_quick_add");
        return false;
      }
      if (!res.ok || !data.item) {
        setErrorMessage(
          data.error || "Không thể cập nhật số tiền đã gom. Vui lòng thử lại."
        );
        return false;
      }

      onItemUpdated(data.item as RecurringItemDTO);
      onToast?.(successMsg);
      return true;
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi lưu Quỹ gom dài kỳ.");
      return false;
    } finally {
      setSavingItemId(null);
    }
  }

  function openEditDialog(item: RecurringItemDTO) {
    if (!isPro) {
      openUpgradeModal("sinking_quick_add");
      return;
    }
    setEditingItem(item);
    setCustomAmount(String(Math.round(item.sinking_saved_amount ?? 0)));
    setErrorMessage(null);
  }

  async function handleEditSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingItem) return;
    const numeric = Number(customAmount);
    if (!Number.isFinite(numeric) || numeric < 0) {
      setErrorMessage("Vui lòng nhập số tiền hợp lệ (>= 0).");
      return;
    }

    const ok = await saveSinkingAmount(
      editingItem,
      numeric,
      `Đã cập nhật số tiền gom cho "${editingItem.name}" thành ${formatVND(numeric)}!`
    );
    if (ok) {
      setEditingItem(null);
    }
  }

  // Trường hợp chưa có khoản dài kỳ nào -> hiện thẻ gợi ý gọn có thể thu gọn
  if (eligibleEntries.length === 0) {
    return (
      <Card className="border-dashed border-teal-200/90 bg-teal-50/35 dark:border-teal-900/60 dark:bg-teal-950/15">
        <CardContent className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setHintCollapsed((prev) => !prev)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-teal-500 text-white shadow-xs">
                <PiggyBank className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-black text-foreground">
                  <span>Quỹ gom dài kỳ (Sinking Fund)</span>
                  {!isPro && <ProCrownBadge size="xs" />}
                </p>
                {hintCollapsed && (
                  <p className="truncate text-[11px] font-semibold text-muted-foreground">
                    Gom dần từng tháng cho khoản đóng theo Quý / Năm
                  </p>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setHintCollapsed((prev) => !prev)}
              aria-label={hintCollapsed ? "Mở rộng gợi ý" : "Thu gọn gợi ý"}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted cursor-pointer"
            >
              <ChevronDown
                className={cn(
                  "size-4 transition-transform",
                  !hintCollapsed && "rotate-180"
                )}
              />
            </button>
          </div>

          {!hintCollapsed && (
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-teal-200/60 pt-3 dark:border-teal-900/50">
              <p className="text-xs font-semibold leading-relaxed text-muted-foreground">
                Bạn có khoản đóng theo <strong>Quý (3 tháng)</strong> hoặc{" "}
                <strong>Năm (12 tháng)</strong> như bảo hiểm, học phí, gói năm? Khi thêm khoản với chu kỳ từ 3 tháng trở lên, TingVí sẽ tự tính số tiền cần để riêng mỗi tháng để đến kỳ không bị sốc ví!
              </p>
              {onOpenAddLongTerm && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onOpenAddLongTerm}
                  className="shrink-0"
                >
                  <Plus className="size-3.5" />
                  Thêm khoản dài kỳ
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const editingPlan = editingItem
    ? calculateSinkingFundPlan(editingItem)
    : null;

  return (
    <>
      <Card className="border-2 border-teal-200/90 bg-gradient-to-br from-teal-50/60 via-card to-emerald-50/35 dark:border-teal-900/70 dark:from-teal-950/25 dark:via-card dark:to-emerald-950/15">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg font-black">
              <span className="flex size-8 items-center justify-center rounded-xl bg-teal-500 text-white shadow-xs">
                <PiggyBank className="size-4.5" />
              </span>
              <span>Quỹ gom dài kỳ ({eligibleEntries.length})</span>
              {!isPro && <ProCrownBadge size="xs" />}
            </CardTitle>

            {totalMonthlyRecommended > 0 && (
              <Badge className="rounded-full bg-teal-500 text-white hover:bg-teal-500 px-3 py-1 text-xs font-black tabular-nums">
                Gợi ý trích: {formatVND(totalMonthlyRecommended)} / tháng
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs font-semibold">
            Chia nhỏ các khoản đóng theo Quý / Năm để trích dần mỗi tháng. Khi bấm &ldquo;Đã đóng&rdquo; chốt kỳ, quỹ sẽ tự reset về 0đ cho chu kỳ mới.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {errorMessage && !editingItem && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {eligibleEntries.map(({ item, plan }) => {
            const visual = resolveServiceVisual({
              name: item.name,
              category: item.category,
              item_type: item.item_type,
            });
            const ServiceIcon = visual.icon;
            const isSavingThis = savingItemId === item.id;
            const cycleLabel =
              item.billing_cycle === "quarterly"
                ? "Theo quý · 3 tháng"
                : item.billing_cycle === "yearly"
                  ? "Hàng năm · 12 tháng"
                  : `Chu kỳ ${plan.months} tháng`;

            return (
              <div
                key={item.id}
                className="rounded-2xl border-2 bg-card p-3.5 space-y-3 shadow-xs"
              >
                {/* Hàng tiêu đề khoản dài kỳ */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl shadow-xs",
                        visual.bgClass
                      )}
                    >
                      <ServiceIcon className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-black text-foreground">
                          {item.name}
                        </p>
                        <Badge
                          variant="outline"
                          className="rounded-full text-[10px] font-extrabold border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                        >
                          {cycleLabel}
                        </Badge>
                        {item.group_id && item.group_name && (
                          <Badge className="rounded-full bg-pink-100 text-pink-700 border border-pink-200 hover:bg-pink-100 text-[10px] font-extrabold gap-0.5 dark:bg-pink-950/60 dark:text-pink-300">
                            <GroupIconGlyph
                              icon={item.group_icon}
                              className="size-2.5"
                            />
                            {item.group_name}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Đến hạn{" "}
                        <strong className="text-foreground tabular-nums">
                          {formatDisplayDate(item.next_due_date)}
                        </strong>{" "}
                        •{" "}
                        {plan.monthsRemaining === 0
                          ? "Đã đến kỳ đóng"
                          : `Còn khoảng ${plan.monthsRemaining} tháng`}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-bold text-muted-foreground">
                      Gợi ý/tháng
                    </p>
                    <p className="text-sm font-black text-teal-600 dark:text-teal-400 tabular-nums whitespace-nowrap">
                      {formatVND(plan.monthlySuggested)}
                    </p>
                  </div>
                </div>

                {/* Thanh tiến độ gom tiền */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                    <span className="text-foreground tabular-nums">
                      Đã gom:{" "}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {formatVND(plan.savedAmount)}
                      </strong>{" "}
                      / {formatVND(plan.userShare)}
                    </span>

                    {plan.isCompleted ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Sparkles className="size-3" />
                        Đã gom đủ 100%!
                      </span>
                    ) : (
                      <span className="text-muted-foreground tabular-nums">
                        {plan.progressPercent}% (còn thiếu{" "}
                        {formatVND(plan.remainingToSave)})
                      </span>
                    )}
                  </div>

                  <div className="h-3 w-full overflow-hidden rounded-full border bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        plan.isCompleted
                          ? "bg-gradient-to-r from-emerald-400 to-emerald-500"
                          : "bg-gradient-to-r from-teal-400 to-emerald-500"
                      )}
                      style={{ width: `${plan.progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* 2 nút thao tác nổi khối: + Gom tháng này | Chỉnh số tiền */}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={plan.isCompleted || isSavingThis}
                    onClick={() =>
                      void saveSinkingAmount(
                        item,
                        plan.nextSavedAfterMonthlyTopUp,
                        `Đã gom thêm cho "${item.name}" — hiện có ${formatVND(plan.nextSavedAfterMonthlyTopUp)}!`
                      )
                    }
                    className="flex-1 sm:flex-none"
                  >
                    {isSavingThis ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : plan.isCompleted ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    {plan.isCompleted
                      ? "Đã gom đủ kỳ này"
                      : `+ Gom tháng này (${formatCompactVND(plan.monthlySuggested)})`}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSavingThis}
                    onClick={() => openEditDialog(item)}
                  >
                    <Pencil className="size-3.5" />
                    Chỉnh số tiền
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Bottom Sheet / Modal Chỉnh số tiền đã để riêng */}
      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingItem(null);
            setErrorMessage(null);
          }
        }}
      >
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-black">
                <PiggyBank className="size-5 text-teal-500" />
                <span>Chỉnh số tiền đã gom</span>
              </DialogTitle>
              <DialogDescription className="text-xs font-semibold">
                Cập nhật số tiền thực tế bạn đang để riêng cho{" "}
                <strong>{editingItem?.name}</strong> (mục tiêu:{" "}
                {editingPlan ? formatVND(editingPlan.userShare) : "0đ"}).
              </DialogDescription>
            </DialogHeader>
          </div>

          <form
            onSubmit={handleEditSubmit}
            className="flex flex-1 flex-col min-h-0"
          >
            <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 py-2 md:px-6">
              {errorMessage && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-bold">
                    {errorMessage}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="sinking-custom-amount" className="text-xs font-extrabold">
                  Số tiền đã để riêng (VNĐ)
                </Label>
                <Input
                  id="sinking-custom-amount"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={10000}
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="text-base font-black tabular-nums"
                  required
                />

                {editingPlan && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setCustomAmount("0")}
                      className="rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold text-muted-foreground hover:bg-muted cursor-pointer"
                    >
                      Đặt về 0đ
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomAmount(
                          String(Math.round(editingPlan.userShare / 2))
                        )
                      }
                      className="rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold text-muted-foreground hover:bg-muted cursor-pointer"
                    >
                      50% ({formatCompactVND(editingPlan.userShare / 2)})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomAmount(String(editingPlan.userShare))
                      }
                      className="rounded-lg border-2 border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700 hover:bg-emerald-100 cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                    >
                      Đủ 100% ({formatCompactVND(editingPlan.userShare)})
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="sticky bottom-0 z-10 flex gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
              <Button
                type="button"
                variant="outline"
                disabled={savingItemId !== null}
                onClick={() => setEditingItem(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={savingItemId !== null}
                className="flex-1"
              >
                {savingItemId !== null && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Lưu số tiền đã gom
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
