"use client";

import * as React from "react";
import Image from "next/image";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  HandCoins,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  RotateCw,
  Share2,
  Trash2,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import {
  calculateDaysLeft,
  buildVietQRUrl,
  formatDisplayDate,
  formatVND,
} from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  buildPoliteDebtReminder,
  computeDebtSummary,
  type DebtDirection,
  type PersonalDebtDTO,
} from "@/src/lib/debts";
import { getWalletVisual, type WalletDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProfileDTO } from "@/components/items/types";

interface DebtsSectionProps {
  wallets: WalletDTO[];
  hideNumbers?: boolean;
  onWalletBalanceChanged?: (updatedWallet: WalletDTO) => void;
}

export function DebtsSection({
  wallets,
  hideNumbers = false,
  onWalletBalanceChanged,
}: DebtsSectionProps) {
  const [debts, setDebts] = React.useState<PersonalDebtDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [showSettled, setShowSettled] = React.useState(false);
  const [activeFilter, setActiveFilter] = React.useState<DebtDirection>("lent");
  const [detailDebt, setDetailDebt] = React.useState<PersonalDebtDTO | null>(null);
  const [qrDebt, setQrDebt] = React.useState<PersonalDebtDTO | null>(null);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [paymentAmount, setPaymentAmount] = React.useState("");
  const [paymentNote, setPaymentNote] = React.useState("");
  const deepLinkHandled = React.useRef(false);

  // Form thêm khoản mới
  const [createOpen, setCreateOpen] = React.useState(false);
  const [direction, setDirection] = React.useState<DebtDirection>("lent");
  const [personName, setPersonName] = React.useState("");
  const [amountInput, setAmountInput] = React.useState("");
  const [note, setNote] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [creditorBankBin, setCreditorBankBin] = React.useState("");
  const [creditorAccountNo, setCreditorAccountNo] = React.useState("");
  const [creditorAccountName, setCreditorAccountName] = React.useState("");
  const [editingDebt, setEditingDebt] = React.useState<PersonalDebtDTO | null>(null);
  const [applyWallet, setApplyWallet] = React.useState(false);
  const [walletId, setWalletId] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Dialog xác nhận Đã xong
  const [settlingDebt, setSettlingDebt] = React.useState<PersonalDebtDTO | null>(null);
  const [settleApplyWallet, setSettleApplyWallet] = React.useState(false);
  const [settleWalletId, setSettleWalletId] = React.useState("");
  const [settlingBusy, setSettlingBusy] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    void fetch("/api/profile", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const json = await response.json();
        if (active) setProfile((json.profile ?? null) as ProfileDTO | null);
      })
      .catch(() => {
        if (active) setErrorMessage("Chưa tải được thông tin nhận VietQR.");
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadDebts = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const res = await fetch("/api/debts", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[DebtsSection] loadDebts error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa tải được sổ Vay & Nợ, bạn thử lại nhé."
          )
        );
        return;
      }
      setDebts((json.debts ?? []) as PersonalDebtDTO[]);
    } catch (err) {
      console.error("[DebtsSection] loadDebts network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(
          err,
          "Chưa tải được sổ Vay & Nợ, bạn thử lại nhé."
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const openSettleDialog = React.useCallback((debt: PersonalDebtDTO) => {
    setSettlingDebt(debt);
    setPaymentAmount(String(debt.remaining_amount));
    setPaymentNote("");
    setSettleApplyWallet(Boolean(debt.wallet_id));
    const preferred =
      debt.wallet_id ||
      wallets.find((w) => w.is_default)?.id ||
      wallets[0]?.id ||
      "";
    setSettleWalletId(preferred);
  }, [wallets]);

  React.useEffect(() => {
    void loadDebts();
  }, [loadDebts]);

  React.useEffect(() => {
    if (deepLinkHandled.current || debts.length === 0) return;
    const url = new URL(window.location.href);
    const debtId = url.searchParams.get("pay");
    if (!debtId) return;
    const target = debts.find((debt) => debt.id === debtId);
    deepLinkHandled.current = true;
    url.searchParams.delete("pay");
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    if (target && !target.is_settled) openSettleDialog(target);
  }, [debts, openSettleDialog]);

  const summary = React.useMemo(() => computeDebtSummary(debts), [debts]);
  const openDebts = React.useMemo(
    () => debts.filter((d) => !d.is_settled),
    [debts]
  );
  const settledDebts = React.useMemo(
    () => debts.filter((d) => d.is_settled),
    [debts]
  );
  const filteredOpenDebts = React.useMemo(
    () => openDebts.filter((debt) => debt.direction === activeFilter),
    [openDebts, activeFilter]
  );
  const qrBank = qrDebt
    ? qrDebt.direction === "lent"
      ? {
          bankBin: profile?.bank_bin ?? "",
          accountNo: profile?.bank_account_no ?? "",
          accountName: profile?.bank_account_name ?? "",
        }
      : {
          bankBin: qrDebt.creditor_bank_bin ?? "",
          accountNo: qrDebt.creditor_bank_account_no ?? "",
          accountName: qrDebt.creditor_bank_account_name ?? "",
        }
    : null;
  const qrUrl =
    qrDebt && qrBank?.bankBin && qrBank.accountNo
      ? buildVietQRUrl({
          bankBin: qrBank.bankBin,
          bankAccountNo: qrBank.accountNo,
          bankAccountName: qrBank.accountName,
          amount: qrDebt.remaining_amount,
          note: `${qrDebt.direction === "lent" ? "Thu no" : "Tra no"} ${qrDebt.person_name}`,
        })
      : null;

  function openCreateDialog(defaultDir: DebtDirection = "lent") {
    setSettlingDebt(null);
    setDetailDebt(null);
    setEditingDebt(null);
    setDirection(defaultDir);
    setPersonName("");
    setAmountInput("");
    setNote("");
    setDueDate("");
    setCreditorBankBin("");
    setCreditorAccountNo("");
    setCreditorAccountName("");
    setApplyWallet(false);
    const defW = wallets.find((w) => w.is_default) ?? wallets[0];
    setWalletId(defW?.id ?? "");
    setFormError(null);
    setCreateOpen(true);
  }

  function openEditDialog(debt: PersonalDebtDTO) {
    setDetailDebt(null);
    setEditingDebt(debt);
    setDirection(debt.direction);
    setPersonName(debt.person_name);
    setAmountInput(String(debt.amount));
    setNote(debt.note);
    setDueDate(debt.due_date ?? "");
    setCreditorBankBin(debt.creditor_bank_bin ?? "");
    setCreditorAccountNo(debt.creditor_bank_account_no ?? "");
    setCreditorAccountName(debt.creditor_bank_account_name ?? "");
    setApplyWallet(false);
    setFormError(null);
    setCreateOpen(true);
  }

  async function handleCreateDebt(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const trimmedName = personName.trim();
    const amount = Math.round(Number(amountInput));
    if (!trimmedName) {
      setFormError("Nhập tên người mượn / cho mượn nhé!");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }

    setSaving(true);
    try {
      const isEditing = editingDebt !== null;
      const res = await fetch("/api/debts", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingDebt ? { id: editingDebt.id } : {}),
          direction,
          person_name: trimmedName,
          amount,
          note: note.trim(),
          due_date: dueDate || null,
          creditor_bank_bin: creditorBankBin.trim() || null,
          creditor_bank_account_no: creditorAccountNo.trim() || null,
          creditor_bank_account_name: creditorAccountName.trim() || null,
          wallet_id: applyWallet && walletId ? walletId : null,
          apply_to_wallet: applyWallet,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.debt) {
        console.error("[DebtsSection] save debt error:", json);
        setFormError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa lưu được khoản này, bạn thử lại nhé."
          )
        );
        return;
      }

      setDebts((prev) =>
        editingDebt
          ? prev.map((debt) =>
              debt.id === editingDebt.id
                ? { ...debt, ...(json.debt as PersonalDebtDTO) }
                : debt
            )
          : [json.debt as PersonalDebtDTO, ...prev]
      );
      if (json.wallet && onWalletBalanceChanged) {
        onWalletBalanceChanged(json.wallet as WalletDTO);
      }
      setCreateOpen(false);
      setEditingDebt(null);
      playCoinTing();
      triggerSparkleBurst();
      showToast(
        direction === "lent"
          ? `Đã ghi ${trimmedName} mượn ${formatVND(amount)}!`
          : `Đã ghi mình mượn ${trimmedName} ${formatVND(amount)}!`
      );
    } catch (err) {
      console.error("[DebtsSection] save debt network error:", err);
      setFormError(
        toFriendlyErrorMessage(err, "Chưa lưu được khoản này, bạn thử lại nhé.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmSettle() {
    if (!settlingDebt) return;
    setSettlingBusy(true);
    try {
      const amount = Math.round(Number(paymentAmount));
      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > settlingDebt.remaining_amount
      ) {
        setErrorMessage("Số tiền phải lớn hơn 0 và không vượt khoản còn lại.");
        return;
      }
      const res = await fetch(`/api/debts/${settlingDebt.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          walletId: settleApplyWallet && settleWalletId ? settleWalletId : null,
          note: paymentNote.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[DebtsSection] settle debt error:", json);
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa cập nhật được trạng thái, bạn thử lại nhé."
          )
        );
        return;
      }

      setDebts((prev) =>
        prev.map((d) =>
          d.id === settlingDebt.id
            ? {
                ...d,
                ...(json.debt as PersonalDebtDTO),
                payments: [
                  json.payment,
                  ...d.payments,
                ],
              }
            : d
        )
      );
      if (json.wallet && onWalletBalanceChanged) {
        onWalletBalanceChanged(json.wallet as WalletDTO);
      }
      setSettlingDebt(null);
      setPaymentAmount("");
      setPaymentNote("");
      playCoinTing();
      triggerSparkleBurst();
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
      showToast(
        json.debt?.is_settled
          ? `Đã trả xong khoản với ${settlingDebt.person_name}!`
          : `Đã ghi nhận ${formatVND(amount)} cho ${settlingDebt.person_name}.`
      );
    } catch (err) {
      console.error("[DebtsSection] settle debt network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa ghi nhận được thanh toán, bạn thử lại nhé.")
      );
    } finally {
      setSettlingBusy(false);
    }
  }

  async function handleDeleteDebt(debt: PersonalDebtDTO) {
    const previous = debts;
    setDebts((prev) => prev.filter((d) => d.id !== debt.id));
    try {
      const res = await fetch(`/api/debts?id=${encodeURIComponent(debt.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setDebts(previous);
        return;
      }
      setDetailDebt(null);
      showToast(`Đã xóa ghi chép với ${debt.person_name}.`);
    } catch {
      setDebts(previous);
    }
  }

  async function handleCopyReminder(debt: PersonalDebtDTO) {
    const text = buildPoliteDebtReminder({
      personName: debt.person_name,
      amount: debt.remaining_amount,
      note: debt.note,
      dueDate: debt.due_date,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(debt.id);
      playCoinTing();
      showToast("Đã sao chép tin nhắn nhắc nhẹ — dán thẳng Zalo nhé!");
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === debt.id ? null : prev));
      }, 2400);
    } catch {
      setErrorMessage("Không thể sao chép tự động trên trình duyệt này.");
    }
  }

  async function handleShareReminder(debt: PersonalDebtDTO) {
    const text = buildPoliteDebtReminder({
      personName: debt.person_name,
      amount: debt.remaining_amount,
      note: debt.note,
      dueDate: debt.due_date,
    });
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopiedId(debt.id);
      showToast("Đã sao chép lời nhắc — bạn có thể dán vào Zalo.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setErrorMessage("Không thể chia sẻ hoặc sao chép tin nhắn.");
    }
  }

  return (
    <div className="space-y-4">
      {toastMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-50 px-3.5 py-2.5 text-emerald-900 shadow-2xs dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-100"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="text-xs font-semibold">{toastMessage}</p>
        </div>
      )}

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="min-w-0 flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={() => void loadDebts()}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
            >
              <RotateCw className="size-3" />
              <span>Thử lại</span>
            </button>
          </AlertDescription>
        </Alert>
      )}

      {/* 2 thẻ tóm tắt: Cần thu | Cần trả */}
      {loading ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openCreateDialog("lent")}
            className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200/70 bg-white p-3.5 text-left shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] transition-all hover:border-emerald-300/80 active:scale-[0.98] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Cần thu
              </span>
              <span className="flex size-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <ArrowDownLeft className="size-4" strokeWidth={2} />
              </span>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                <AnimatedNumber
                  value={summary.lentOpenTotal}
                  formatter={formatVND}
                  masked={hideNumbers}
                />
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                {summary.lentOpenCount} khoản đang mở
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openCreateDialog("borrowed")}
            className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200/70 bg-white p-3.5 text-left shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] transition-all hover:border-rose-300/80 active:scale-[0.98] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Cần trả
              </span>
              <span className="flex size-7 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                <ArrowUpRight className="size-4" strokeWidth={2} />
              </span>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                <AnimatedNumber
                  value={summary.borrowedOpenTotal}
                  formatter={formatVND}
                  masked={hideNumbers}
                />
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                {summary.borrowedOpenCount} khoản đang mở
              </p>
            </div>
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Lọc sổ Vay và Nợ"
        className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
      >
        {([
          ["lent", "Cần thu"],
          ["borrowed", "Cần trả"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={activeFilter === value}
            onClick={() => setActiveFilter(value)}
            className={cn(
              "min-h-9 rounded-lg px-2 text-xs transition-all cursor-pointer",
              activeFilter === value
                ? "bg-white font-semibold text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                : "font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Nút + Ghi mới */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">
          Khoản đang mở ({filteredOpenDebts.length})
        </h2>
        <Button type="button" size="sm" onClick={() => openCreateDialog(activeFilter)}>
          <Plus className="size-4" />
          Ghi mới
        </Button>
      </div>

      {/* Danh sách khoản đang mở */}
      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : filteredOpenDebts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8 px-5 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <HandCoins className="size-6" strokeWidth={1.8} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {activeFilter === "lent"
                  ? "Chưa có khoản cần thu"
                  : "Chưa có khoản cần trả"}
              </p>
              <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
                {activeFilter === "lent"
                  ? "Ghi lại các khoản ứng hộ bạn bè để khỏi quên và gửi nhắc kèm QR thật khéo."
                  : "Ghi lại các khoản mượn tạm để theo dõi ngày hẹn và trả đúng hạn."}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => openCreateDialog(activeFilter)}
              className="rounded-xl font-semibold"
            >
              <HandCoins className="size-4" />
              <span>Ghi khoản đầu tiên</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredOpenDebts.map((debt) => {
            const isLent = debt.direction === "lent";
            const overdueDays =
              debt.due_date
                ? Math.max(0, -calculateDaysLeft(debt.due_date))
                : 0;
            return (
              <div
                key={debt.id}
                className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none space-y-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        isLent
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                          : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                      )}
                    >
                      {isLent ? (
                        <ArrowDownLeft className="size-5" strokeWidth={1.9} />
                      ) : (
                        <ArrowUpRight className="size-5" strokeWidth={1.9} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {debt.person_name}
                        </p>
                        <Badge
                          variant="outline"
                          className={cn(
                            "rounded-full border-0 text-[10px] font-semibold",
                            isLent
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                          )}
                        >
                          {isLent ? "Cần thu" : "Cần trả"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {debt.note || (isLent ? "Ứng hộ" : "Mượn tạm")}
                        {debt.due_date ? ` · Hẹn ${formatDisplayDate(debt.due_date)}` : ""}
                      </p>
                    </div>
                  </div>

                  <p
                    className={cn(
                      "shrink-0 text-base font-bold tabular-nums whitespace-nowrap",
                      isLent
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {hideNumbers ? "••••••" : formatVND(debt.remaining_amount)}
                  </p>
                </div>

                {debt.paid_amount > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between gap-2 text-[10px] text-muted-foreground">
                      <span>
                        Đã trả{" "}
                        {hideNumbers
                          ? "•••• / ••••"
                          : `${formatVND(debt.paid_amount)} / ${formatVND(debt.amount)}`}
                      </span>
                      {overdueDays > 0 && (
                        <span className="font-bold text-rose-600 dark:text-rose-400">
                          Quá hạn {overdueDays} ngày
                        </span>
                      )}
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${Math.min(100, (debt.paid_amount / debt.amount) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                {debt.paid_amount <= 0 && overdueDays > 0 && (
                  <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    Quá hạn {overdueDays} ngày
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => openSettleDialog(debt)}
                    >
                      <CheckCircle2 className="size-3.5" />
                      {isLent ? "Thu một phần" : "Trả một phần"}
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant="secondary"
                      onClick={() => setQrDebt(debt)}
                    >
                      <QrCode className="size-3.5" />
                      {isLent ? "Nhắc khéo + QR" : "Quét QR trả"}
                    </Button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailDebt(debt)}
                    aria-label="Xem lịch sử khoản nợ"
                    className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
                  >
                    <Eye className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Danh sách đã trả xong (thu gọn) */}
      {settledDebts.length > 0 && (
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => setShowSettled((prev) => !prev)}
            className="text-xs font-extrabold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {showSettled
              ? `▾ Ẩn khoản đã xong (${settledDebts.length})`
              : `▸ Xem khoản đã xong (${settledDebts.length})`}
          </button>

          {showSettled && (
            <div className="space-y-2">
              {settledDebts.map((debt) => (
                <div
                  key={debt.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border-2 border-border bg-muted/35 px-3 py-2.5 opacity-80"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-foreground line-through">
                      {debt.person_name} ·{" "}
                      {debt.direction === "lent" ? "Cần thu" : "Cần trả"}
                    </p>
                    {debt.note && (
                      <p className="truncate text-[11px] font-semibold text-muted-foreground">
                        {debt.note}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-black text-muted-foreground tabular-nums">
                      {hideNumbers ? "••••" : formatVND(debt.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDebt(debt)}
                      aria-label="Xóa"
                      className="text-muted-foreground hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dialog + Ghi khoản vay/nợ mới */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] flex flex-col overflow-hidden p-0 md:max-w-md">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-black">
                <HandCoins className="size-5 text-emerald-500" />
                <span>{editingDebt ? "Sửa khoản Vay / Nợ" : "Ghi khoản Vay / Nợ"}</span>
              </DialogTitle>
            </DialogHeader>
          </div>

          <form
            onSubmit={handleCreateDebt}
            className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5"
          >
            <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => setDirection("lent")}
                className={cn(
                  "min-h-10 rounded-xl text-xs font-black transition-all cursor-pointer",
                  direction === "lent"
                    ? "bg-emerald-500 text-white shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                🤝 Cần thu
              </button>
              <button
                type="button"
                onClick={() => setDirection("borrowed")}
                className={cn(
                  "min-h-10 rounded-xl text-xs font-black transition-all cursor-pointer",
                  direction === "borrowed"
                    ? "bg-rose-500 text-white shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                💸 Cần trả
              </button>
            </div>

            {formError && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {formError}
                </AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-extrabold">Tên người đó</Label>
                <Input
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="VD: Minh, Lan..."
                  maxLength={80}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-extrabold">Số tiền (VNĐ)</Label>
                <MoneyInput
                  value={amountInput}
                  onValueChange={setAmountInput}
                  placeholder="150.000"
                  className="font-extrabold tabular-nums"
                  required
                />
              </div>
            </div>

            {direction === "borrowed" && (
              <div className="space-y-2 rounded-2xl border border-border p-3">
                <p className="text-xs font-bold">Tài khoản nhận tiền của chủ nợ (để tạo VietQR)</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    value={creditorBankBin}
                    onChange={(event) => setCreditorBankBin(event.target.value)}
                    placeholder="Mã ngân hàng"
                    aria-label="Mã ngân hàng chủ nợ"
                    maxLength={20}
                  />
                  <Input
                    value={creditorAccountNo}
                    onChange={(event) => setCreditorAccountNo(event.target.value)}
                    placeholder="Số tài khoản"
                    aria-label="Số tài khoản chủ nợ"
                    maxLength={40}
                  />
                  <Input
                    value={creditorAccountName}
                    onChange={(event) => setCreditorAccountName(event.target.value)}
                    placeholder="Tên chủ tài khoản"
                    aria-label="Tên chủ tài khoản"
                    maxLength={100}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-extrabold">Lý do (tùy chọn)</Label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Ứng tiền ăn lẩu"
                  maxLength={120}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-extrabold">Ngày hẹn (tùy chọn)</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            {/* Tùy chọn cộng/trừ Ví ngay */}
            {wallets.length > 0 && (
              <div className="space-y-2 rounded-2xl border-2 border-border bg-muted/35 p-3">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={applyWallet}
                    onChange={(e) => setApplyWallet(e.target.checked)}
                    className="size-4 accent-emerald-600"
                  />
                  <span className="flex items-center gap-1.5 text-xs font-black text-foreground">
                    <Wallet className="size-3.5 text-emerald-500" />
                    {direction === "lent"
                      ? "Trừ luôn tiền từ ví của mình"
                      : "Cộng luôn tiền vào ví của mình"}
                  </span>
                </label>

                {applyWallet && (
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {wallets.map((w) => {
                      const vis = getWalletVisual(w.color, w.type);
                      const active = walletId === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setWalletId(w.id)}
                          className={cn(
                            "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                            active
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-border bg-card text-foreground"
                          )}
                        >
                          <span>{vis.emoji}</span>
                          <span>{w.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <Button type="submit" size="lg" disabled={saving} className="w-full">
              {saving && <Loader2 className="size-4 animate-spin" />}
              Lưu vào sổ Vay &amp; Nợ
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog chốt Đã xong */}
      <Dialog
        open={Boolean(settlingDebt)}
        onOpenChange={(open) => {
          if (!open) setSettlingDebt(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] flex flex-col overflow-hidden p-0 md:max-w-sm">
          <div className="px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="text-base font-black">
                {settlingDebt?.direction === "lent"
                  ? "Ghi nhận tiền đã thu"
                  : "Ghi nhận tiền đã trả"}
              </DialogTitle>
            </DialogHeader>
          </div>
          {settlingDebt && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleConfirmSettle();
              }}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5"
            >
              <p className="text-xs font-bold text-muted-foreground">
                {settlingDebt.direction === "lent"
                  ? `Ghi nhận tiền ${settlingDebt.person_name} gửi lại bạn `
                  : `Ghi nhận tiền bạn trả ${settlingDebt.person_name} `}
                <strong className="text-foreground">
                  {hideNumbers
                    ? "••••••"
                    : formatVND(settlingDebt.remaining_amount)}
                </strong>
                . Bạn có thể nhập một phần hoặc toàn bộ.
              </p>

              <div className="space-y-1.5">
                <Label htmlFor="debt-payment-amount">Số tiền lần này</Label>
                <MoneyInput
                  id="debt-payment-amount"
                  value={paymentAmount}
                  onValueChange={setPaymentAmount}
                  placeholder="Số tiền thực nhận / trả"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="debt-payment-note">Ghi chú (tùy chọn)</Label>
                <Input
                  id="debt-payment-note"
                  value={paymentNote}
                  onChange={(event) => setPaymentNote(event.target.value)}
                  maxLength={240}
                />
              </div>

              {wallets.length > 0 && (
                <div className="space-y-2 rounded-2xl border-2 border-border bg-muted/35 p-3">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settleApplyWallet}
                      onChange={(e) => setSettleApplyWallet(e.target.checked)}
                      className="size-4 accent-emerald-600"
                    />
                    <span className="text-xs font-black text-foreground">
                      {settlingDebt.direction === "lent"
                        ? "Cộng tiền vừa nhận vào ví"
                        : "Trừ tiền vừa trả khỏi ví"}
                    </span>
                  </label>
                  {settleApplyWallet && (
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      {wallets.map((w) => {
                        const vis = getWalletVisual(w.color, w.type);
                        const active = settleWalletId === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setSettleWalletId(w.id)}
                            className={cn(
                              "inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                              active
                                ? "border-emerald-500 bg-emerald-500 text-white"
                                : "border-border bg-card text-foreground"
                            )}
                          >
                            <span>{vis.emoji}</span>
                            <span>{w.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSettlingDebt(null)}
                  disabled={settlingBusy}
                >
                  Chưa xong
                </Button>
                <Button
                  type="submit"
                  disabled={settlingBusy}
                >
                  {settlingBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Copy className="hidden" />
                  )}
                  Ghi nhận thanh toán
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(detailDebt)}
        onOpenChange={(open) => {
          if (!open) setDetailDebt(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] flex flex-col overflow-hidden p-0 md:max-w-md">
          <div className="shrink-0 px-4 pb-3 pt-3 pr-14 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle>Lịch sử khoản vay / nợ</DialogTitle>
            </DialogHeader>
          </div>
          {detailDebt && (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5">
              <div>
                <p className="font-bold">{detailDebt.person_name}</p>
                <p className="text-xs text-muted-foreground">
                  {detailDebt.note || "Không có ghi chú"} · Còn{" "}
                  {hideNumbers ? "••••••" : formatVND(detailDebt.remaining_amount)}
                </p>
              </div>
              {detailDebt.payments.length ? (
                <div className="space-y-2">
                  {detailDebt.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-start justify-between gap-3 rounded-xl bg-muted/50 p-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          {detailDebt.direction === "lent" ? "Đã thu" : "Đã trả"}{" "}
                          {hideNumbers ? "••••••" : formatVND(payment.amount)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDisplayDate(payment.paid_at)}
                          {payment.note ? ` · ${payment.note}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">
                  Chưa có giao dịch thu / trả một phần.
                </p>
              )}
              <div className="grid grid-cols-3 gap-2">
                {!detailDebt.is_settled && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openSettleDialog(detailDebt)}
                  >
                    {detailDebt.direction === "lent" ? "Thu tiền" : "Trả tiền"}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openEditDialog(detailDebt)}
                >
                  <Pencil className="size-3.5" />
                  Sửa
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => void handleDeleteDebt(detailDebt)}
                >
                  <Trash2 className="size-3.5" />
                  Xóa
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(qrDebt)}
        onOpenChange={(open) => {
          if (!open) setQrDebt(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] flex flex-col overflow-hidden p-0 md:max-w-sm">
          <div className="shrink-0 px-4 pb-3 pt-3 pr-14 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle>
                {qrDebt?.direction === "lent" ? "Nhắc khéo + VietQR" : "VietQR trả nợ"}
              </DialogTitle>
            </DialogHeader>
          </div>
          {qrDebt && (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-5 md:px-5">
              <p className="text-sm">
                {qrDebt.person_name} · Còn phải{" "}
                <strong>
                  {hideNumbers ? "••••••" : formatVND(qrDebt.remaining_amount)}
                </strong>
              </p>
              {qrUrl && !hideNumbers ? (
                <Image
                  src={qrUrl}
                  alt={`Mã VietQR ${qrDebt.direction === "lent" ? "thu nợ" : "trả nợ"} ${qrDebt.person_name}`}
                  width={224}
                  height={224}
                  unoptimized
                  className="mx-auto aspect-square w-56 rounded-xl bg-white object-contain p-2"
                />
              ) : (
                <p className="rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
                  {hideNumbers
                    ? "Mã QR được ẩn khi bật chế độ riêng tư."
                    : qrDebt.direction === "lent"
                      ? "Thêm tài khoản nhận VietQR trong Cài đặt để tạo mã thu nợ."
                      : "Chưa có STK chủ nợ. Sửa khoản nợ để nhập thông tin VietQR."}
                </p>
              )}
              {qrDebt.direction === "lent" && (
                <p className="rounded-xl bg-muted/50 p-3 text-xs leading-5">
                  {hideNumbers
                    ? "Nội dung nhắc nợ được ẩn khi bật chế độ riêng tư."
                    : buildPoliteDebtReminder({
                        personName: qrDebt.person_name,
                        amount: qrDebt.remaining_amount,
                        note: qrDebt.note,
                        dueDate: qrDebt.due_date,
                      })}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {qrDebt.direction === "lent" && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleCopyReminder(qrDebt)}
                  >
                    {copiedId === qrDebt.id ? <Check className="size-4" /> : <Copy className="size-4" />}
                    Sao chép lời nhắc
                  </Button>
                )}
                <Button
                  type="button"
                  className="col-span-2"
                  onClick={() => void handleShareReminder(qrDebt)}
                >
                  <Share2 className="size-4" />
                  Chia sẻ / gửi Zalo
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
