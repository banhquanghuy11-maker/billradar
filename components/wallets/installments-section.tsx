"use client";

import * as React from "react";
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Clock3,
  CreditCard,
  Landmark,
  Laptop,
  Loader2,
  Plus,
  RotateCw,
  Smartphone,
  Trash2,
  WalletCards,
} from "lucide-react";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { InstallmentOverview } from "@/src/lib/installments";
import type { Database } from "@/types/database";
import type { WalletDTO } from "@/src/lib/wallets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { InstallmentFormDialog } from "./installment-form-dialog";
import { PayInstallmentDialog } from "./pay-installment-dialog";

type InstallmentRow = Database["public"]["Tables"]["installments"]["Row"];
type InstallmentPayment =
  Database["public"]["Tables"]["installment_payments"]["Row"];

export type InstallmentDTO = InstallmentRow & {
  payments: InstallmentPayment[];
  overview: InstallmentOverview;
};

interface InstallmentsSectionProps {
  wallets: WalletDTO[];
  hideNumbers?: boolean;
  onWalletBalanceChanged?: (updatedWallet: WalletDTO) => void;
}

function InstallmentCategoryBadge({ category }: { category: string }) {
  if (category === "vehicle") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
        <Bike className="size-5" strokeWidth={1.9} />
      </span>
    );
  }
  if (category === "phone") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
        <Smartphone className="size-5" strokeWidth={1.9} />
      </span>
    );
  }
  if (category === "electronics") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
        <Laptop className="size-5" strokeWidth={1.9} />
      </span>
    );
  }
  if (category === "credit_card") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
        <CreditCard className="size-5" strokeWidth={1.9} />
      </span>
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
      <Landmark className="size-5" strokeWidth={1.9} />
    </span>
  );
}

function getStatusLabel(installment: InstallmentDTO): {
  label: string;
  className: string;
} {
  if (installment.status === "completed") {
    return {
      label: "Đã xong",
      className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    };
  }
  if (installment.overview.status === "overdue") {
    return {
      label: "Quá hạn",
      className: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
    };
  }
  if (installment.overview.status === "due_soon") {
    const days = installment.overview.daysUntilDue ?? 0;
    return {
      label: days === 0 ? "Đến hạn hôm nay" : `Còn ${days} ngày`,
      className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    };
  }
  return {
    label: installment.next_due_date
      ? `Hạn ${formatDisplayDate(installment.next_due_date)}`
      : "Sắp đến hạn",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  };
}

export function InstallmentsSection({
  wallets,
  hideNumbers = false,
  onWalletBalanceChanged,
}: InstallmentsSectionProps) {
  const [installments, setInstallments] = React.useState<InstallmentDTO[]>([]);
  const [summary, setSummary] = React.useState({
    remainingTotal: 0,
    dueThisMonthTotal: 0,
    activeCount: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<InstallmentDTO | null>(null);
  const [details, setDetails] = React.useState<InstallmentDTO | null>(null);
  const [paying, setPaying] = React.useState<InstallmentDTO | null>(null);
  const [showCompleted, setShowCompleted] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const deepLinkHandled = React.useRef(false);

  const load = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const response = await fetch("/api/installments", { cache: "no-store" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error("[InstallmentsSection] load error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: response.status },
            "Chưa tải được danh sách trả góp, bạn thử lại nhé."
          )
        );
        return;
      }
      setInstallments((json.installments ?? []) as InstallmentDTO[]);
      setSummary({
        remainingTotal: Number(json.summary?.remainingTotal ?? 0),
        dueThisMonthTotal: Number(json.summary?.dueThisMonthTotal ?? 0),
        activeCount: Number(json.summary?.activeCount ?? 0),
      });
    } catch (err) {
      console.error("[InstallmentsSection] load network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(
          err,
          "Chưa tải được danh sách trả góp, bạn thử lại nhé."
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (deepLinkHandled.current || installments.length === 0) return;
    const url = new URL(window.location.href);
    const installmentId = url.searchParams.get("pay");
    if (!installmentId) return;
    const target = installments.find((item) => item.id === installmentId);
    deepLinkHandled.current = true;
    url.searchParams.delete("pay");
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    if (target?.status === "active") setPaying(target);
  }, [installments]);

  const active = installments.filter((item) => item.status === "active");
  const completed = installments.filter((item) => item.status === "completed");

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: InstallmentDTO) {
    setDetails(null);
    setEditing(item);
    setFormOpen(true);
  }

  function openPay(item: InstallmentDTO) {
    setDetails(null);
    setPaying(item);
  }

  async function deleteInstallment(item: InstallmentDTO) {
    if (!window.confirm(`Xóa khoản góp "${item.name}" và toàn bộ lịch sử?`)) return;
    setDeletingId(item.id);
    try {
      const response = await fetch(`/api/installments/${item.id}`, {
        method: "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error("[InstallmentsSection] delete error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: response.status },
            "Chưa xóa được khoản góp, bạn thử lại nhé."
          )
        );
        return;
      }
      setDetails(null);
      await load();
    } catch (err) {
      console.error("[InstallmentsSection] delete network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa xóa được khoản góp, bạn thử lại nhé.")
      );
    } finally {
      setDeletingId(null);
    }
  }

  function handlePaid(next: InstallmentDTO, wallet: WalletDTO | null) {
    setInstallments((previous) =>
      previous.map((item) =>
        item.id === next.id
          ? {
              ...item,
              ...next,
              payments: item.payments,
            }
          : item
      )
    );
    if (wallet) onWalletBalanceChanged?.(wallet);
    void load();
  }

  function renderInstallment(item: InstallmentDTO) {
    const status = getStatusLabel(item);
    const dueText =
      item.status === "active" && item.next_due_date
        ? `Kỳ tới ${hideNumbers ? "••••••" : formatVND(item.amount)} · ${formatDisplayDate(item.next_due_date)}`
        : "Đã hoàn thành đủ các kỳ";
    return (
      <article
        key={item.id}
        className="space-y-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none"
      >
        <button
          type="button"
          onClick={() => setDetails(item)}
          className="w-full text-left cursor-pointer"
          aria-label={`Xem chi tiết khoản góp ${item.name}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <InstallmentCategoryBadge category={item.category} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {item.creditor_name || "Khoản trả góp"}
                </p>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${status.className}`}>
              {status.label}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground tabular-nums">
              {item.paid_periods} / {item.total_periods} kỳ
            </span>
            <span className="font-semibold text-foreground tabular-nums">
              Còn lại {hideNumbers ? "••••" : formatVND(item.overview.remainingAmount)}
            </span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            aria-label={`Đã đóng ${item.paid_periods} trên ${item.total_periods} kỳ`}
            aria-valuemin={0}
            aria-valuemax={item.total_periods}
            aria-valuenow={item.paid_periods}
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${item.overview.progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{dueText}</p>
        </button>
        <div className="flex flex-wrap gap-2 border-t border-border pt-2.5">
          {item.status === "active" && (
            <Button
              type="button"
              size="sm"
              onClick={() => openPay(item)}
              className="flex-1"
            >
              <CheckCircle2 className="size-4" />
              Đóng kỳ #{item.paid_periods + 1}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDetails(item)}
          >
            Lịch sử
          </Button>
        </div>
      </article>
    );
  }

  return (
    <section className="space-y-4">
      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="min-w-0 flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-black text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
            >
              <RotateCw className="size-3" />
              <span>Thử lại</span>
            </button>
          </AlertDescription>
        </Alert>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Phải góp tháng này
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {hideNumbers ? "••••••" : formatVND(summary.dueThisMonthTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Còn lại
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {hideNumbers ? "••••••" : formatVND(summary.remainingTotal)}
            </p>
          </CardContent>
        </Card>
      </div>
      <Button type="button" className="w-full" onClick={openCreate}>
        <Plus className="size-4" />
        Thêm khoản góp
      </Button>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Đang trả góp ({summary.activeCount})</h3>
        <span className="text-xs text-muted-foreground">
          <WalletCards className="mr-1 inline size-3.5" />
          Theo dõi theo kỳ
        </span>
      </div>
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : active.length ? (
        <div className="space-y-2.5">{active.map(renderInstallment)}</div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8 px-5 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <Clock3 className="size-6" strokeWidth={1.8} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Chưa có khoản nào
              </p>
              <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
                Theo dõi góp điện thoại, xe máy hay thẻ tín dụng để biết còn mấy kỳ và không trễ hạn.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={openCreate}
              className="rounded-xl font-semibold"
            >
              <Plus className="size-4" />
              <span>Thêm khoản trả góp đầu tiên</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {!!completed.length && (
        <div className="space-y-2">
          <button
            type="button"
            aria-expanded={showCompleted}
            onClick={() => setShowCompleted((show) => !show)}
            className="text-sm font-semibold text-muted-foreground"
          >
            {showCompleted ? "Ẩn" : "Đã góp xong"} ({completed.length})
          </button>
          {showCompleted && (
            <div className="space-y-2">{completed.map(renderInstallment)}</div>
          )}
        </div>
      )}

      <InstallmentFormDialog
        open={formOpen}
        installment={editing}
        onOpenChange={setFormOpen}
        onSaved={() => void load()}
      />
      <PayInstallmentDialog
        installment={paying}
        wallets={wallets}
        onOpenChange={(open) => {
          if (!open) setPaying(null);
        }}
        onPaid={handlePaid}
      />
      <Dialog
        open={Boolean(details)}
        onOpenChange={(open) => {
          if (!open) setDetails(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] flex flex-col overflow-hidden p-0 md:max-w-md">
          <div className="shrink-0 px-4 pb-3 pt-3 pr-14 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle>Lịch sử các kỳ đã đóng</DialogTitle>
            </DialogHeader>
          </div>
          {details && (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5">
              <p className="text-sm font-bold">{details.name}</p>
              <div className="space-y-2">
                {details.payments.length ? (
                  details.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-start justify-between gap-3 rounded-xl bg-muted/50 p-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          Kỳ {payment.period_start}
                          {payment.period_end > payment.period_start
                            ? `–${payment.period_end}`
                            : ""}
                          /{details.total_periods}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDisplayDate(payment.paid_at)}
                          {payment.note ? ` · ${payment.note}` : ""}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-bold tabular-nums">
                        {hideNumbers ? "••••••" : formatVND(payment.actual_amount)}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">
                    Chưa có lần thanh toán nào được ghi nhận.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                {details.status === "active" && (
                  <Button type="button" onClick={() => openPay(details)}>
                    Đóng kỳ / Trả hết
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => openEdit(details)}>
                  Sửa
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deletingId === details.id}
                  onClick={() => void deleteInstallment(details)}
                >
                  {deletingId === details.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                  Xóa
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
