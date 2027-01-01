"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  HandCoins,
  Loader2,
  MessageCircleHeart,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import {
  buildPoliteDebtReminder,
  computeDebtSummary,
  type DebtDirection,
  type PersonalDebtDTO,
} from "@/src/lib/debts";
import { getWalletVisual, type WalletDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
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

  // Form thêm khoản mới
  const [createOpen, setCreateOpen] = React.useState(false);
  const [direction, setDirection] = React.useState<DebtDirection>("lent");
  const [personName, setPersonName] = React.useState("");
  const [amountInput, setAmountInput] = React.useState("");
  const [note, setNote] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [applyWallet, setApplyWallet] = React.useState(false);
  const [walletId, setWalletId] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Dialog xác nhận Đã xong
  const [settlingDebt, setSettlingDebt] = React.useState<PersonalDebtDTO | null>(null);
  const [settleApplyWallet, setSettleApplyWallet] = React.useState(false);
  const [settleWalletId, setSettleWalletId] = React.useState("");
  const [settlingBusy, setSettlingBusy] = React.useState(false);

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
        setErrorMessage(json.error || "Chưa tải được sổ Vay & Nợ.");
        return;
      }
      setDebts((json.debts ?? []) as PersonalDebtDTO[]);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải sổ Vay & Nợ.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDebts();
  }, [loadDebts]);

  const summary = React.useMemo(() => computeDebtSummary(debts), [debts]);
  const openDebts = React.useMemo(
    () => debts.filter((d) => !d.is_settled),
    [debts]
  );
  const settledDebts = React.useMemo(
    () => debts.filter((d) => d.is_settled),
    [debts]
  );

  function openCreateDialog(defaultDir: DebtDirection = "lent") {
    setDirection(defaultDir);
    setPersonName("");
    setAmountInput("");
    setNote("");
    setDueDate("");
    setApplyWallet(false);
    const defW = wallets.find((w) => w.is_default) ?? wallets[0];
    setWalletId(defW?.id ?? "");
    setFormError(null);
    setCreateOpen(true);
  }

  function openSettleDialog(debt: PersonalDebtDTO) {
    setSettlingDebt(debt);
    setSettleApplyWallet(Boolean(debt.wallet_id));
    const preferred =
      debt.wallet_id ||
      wallets.find((w) => w.is_default)?.id ||
      wallets[0]?.id ||
      "";
    setSettleWalletId(preferred);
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
      const res = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          direction,
          person_name: trimmedName,
          amount,
          note: note.trim(),
          due_date: dueDate || null,
          wallet_id: applyWallet && walletId ? walletId : null,
          apply_to_wallet: applyWallet,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.debt) {
        setFormError(json.error || "Không thể lưu khoản này.");
        return;
      }

      setDebts((prev) => [json.debt as PersonalDebtDTO, ...prev]);
      if (json.wallet && onWalletBalanceChanged) {
        onWalletBalanceChanged(json.wallet as WalletDTO);
      }
      setCreateOpen(false);
      playCoinTing();
      triggerSparkleBurst();
      showToast(
        direction === "lent"
          ? `Đã ghi ${trimmedName} mượn ${formatVND(amount)}!`
          : `Đã ghi mình mượn ${trimmedName} ${formatVND(amount)}!`
      );
    } catch {
      setFormError("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmSettle() {
    if (!settlingDebt) return;
    setSettlingBusy(true);
    try {
      const res = await fetch("/api/debts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: settlingDebt.id,
          is_settled: true,
          wallet_id: settleApplyWallet && settleWalletId ? settleWalletId : null,
          apply_to_wallet: settleApplyWallet,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Chưa cập nhật được trạng thái.");
        return;
      }

      setDebts((prev) =>
        prev.map((d) =>
          d.id === settlingDebt.id
            ? { ...d, is_settled: true, settled_at: new Date().toISOString() }
            : d
        )
      );
      if (json.wallet && onWalletBalanceChanged) {
        onWalletBalanceChanged(json.wallet as WalletDTO);
      }
      setSettlingDebt(null);
      playCoinTing();
      triggerSparkleBurst();
      showToast(`Đã chốt xong khoản với ${settlingDebt.person_name}! 🎉`);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ.");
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
      showToast(`Đã xóa ghi chép với ${debt.person_name}.`);
    } catch {
      setDebts(previous);
    }
  }

  async function handleCopyReminder(debt: PersonalDebtDTO) {
    const text = buildPoliteDebtReminder({
      personName: debt.person_name,
      amount: debt.amount,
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

  return (
    <div className="space-y-4">
      {toastMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] px-3.5 py-2.5 text-emerald-950 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
        >
          <TingViMascot variant="happy" className="size-8 shrink-0" />
          <p className="text-xs font-extrabold">{toastMessage}</p>
        </div>
      )}

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* 2 thẻ tóm tắt: Người khác mượn mình | Mình đang mượn */}
      {loading ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Skeleton className="h-28 rounded-3xl" />
          <Skeleton className="h-28 rounded-3xl" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openCreateDialog("lent")}
            className="flex flex-col justify-between gap-2 rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-[#E8FBF3] via-card to-card p-3.5 text-left shadow-[0_4px_0_0_rgba(16,185,129,0.14)] transition-transform active:scale-[0.98] dark:border-emerald-900/70 dark:from-emerald-950/40 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300">
                Người khác mượn mình
              </span>
              <span className="text-base">🤝</span>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                <AnimatedNumber
                  value={summary.lentOpenTotal}
                  formatter={formatVND}
                  masked={hideNumbers}
                />
              </p>
              <p className="text-[11px] font-bold text-muted-foreground">
                {summary.lentOpenCount} khoản đang mở
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openCreateDialog("borrowed")}
            className="flex flex-col justify-between gap-2 rounded-3xl border-2 border-rose-200 bg-gradient-to-br from-[#FFE4EC] via-card to-card p-3.5 text-left shadow-[0_4px_0_0_rgba(244,63,94,0.14)] transition-transform active:scale-[0.98] dark:border-rose-900/70 dark:from-rose-950/40 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-black text-rose-700 dark:text-rose-300">
                Mình đang mượn
              </span>
              <span className="text-base">📝</span>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-black text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                <AnimatedNumber
                  value={summary.borrowedOpenTotal}
                  formatter={formatVND}
                  masked={hideNumbers}
                />
              </p>
              <p className="text-[11px] font-bold text-muted-foreground">
                {summary.borrowedOpenCount} khoản đang mở
              </p>
            </div>
          </button>
        </div>
      )}

      {/* Nút + Ghi mới nổi khối */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-black text-foreground">
          Khoản đang mở ({openDebts.length})
        </h2>
        <Button type="button" size="sm" onClick={() => openCreateDialog("lent")}>
          <Plus className="size-4" />
          Ghi mới
        </Button>
      </div>

      {/* Danh sách khoản đang mở */}
      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-24 rounded-3xl" />
        </div>
      ) : openDebts.length === 0 ? (
        <Card className="border-2 border-dashed border-emerald-200 dark:border-emerald-900/60">
          <CardContent className="flex flex-col items-center gap-3 py-8 px-4 text-center">
            <TingViMascot variant="happy" animated className="size-16" />
            <div className="space-y-1">
              <p className="text-sm font-black text-foreground">
                Không có khoản vay mượn nào đang mở!
              </p>
              <p className="text-xs font-semibold text-muted-foreground max-w-xs">
                Ghi nhanh mỗi lần ứng hộ bạn bè ăn uống hay mượn tạm để khỏi quên và có sẵn tin nhắn nhắc nhẹ siêu khéo.
              </p>
            </div>
            <Button type="button" size="sm" onClick={() => openCreateDialog("lent")}>
              <HandCoins className="size-4" />
              Ghi khoản đầu tiên
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {openDebts.map((debt) => {
            const isLent = debt.direction === "lent";
            return (
              <div
                key={debt.id}
                className="rounded-3xl border-2 border-border bg-card p-3.5 shadow-[0_4px_0_0_rgba(180,165,142,0.14)] dark:shadow-[0_4px_0_0_rgba(0,0,0,0.3)] space-y-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-2xl text-lg",
                        isLent
                          ? "bg-[#E8FBF3] dark:bg-emerald-950/60"
                          : "bg-[#FFE4EC] dark:bg-rose-950/60"
                      )}
                    >
                      {isLent ? "🤝" : "💸"}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-black text-foreground">
                          {debt.person_name}
                        </p>
                        <Badge
                          variant="outline"
                          className={cn(
                            "rounded-full text-[10px] font-black",
                            isLent
                              ? "border-emerald-200 bg-[#E8FBF3] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "border-rose-200 bg-[#FFE4EC] text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                          )}
                        >
                          {isLent ? "Họ mượn mình" : "Mình mượn"}
                        </Badge>
                      </div>
                      <p className="truncate text-xs font-semibold text-muted-foreground">
                        {debt.note || (isLent ? "Ứng hộ" : "Mượn tạm")}
                        {debt.due_date ? ` · Hẹn ${formatDisplayDate(debt.due_date)}` : ""}
                      </p>
                    </div>
                  </div>

                  <p
                    className={cn(
                      "shrink-0 text-base font-black tabular-nums whitespace-nowrap",
                      isLent
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {hideNumbers ? "••••••" : formatVND(debt.amount)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => openSettleDialog(debt)}
                    >
                      <CheckCircle2 className="size-3.5" />
                      Đã xong
                    </Button>

                    {isLent && (
                      <Button
                        type="button"
                        size="xs"
                        variant="secondary"
                        onClick={() => void handleCopyReminder(debt)}
                      >
                        {copiedId === debt.id ? (
                          <>
                            <Check className="size-3.5" />
                            Đã chép!
                          </>
                        ) : (
                          <>
                            <MessageCircleHeart className="size-3.5" />
                            Nhắn nhắc nhẹ
                          </>
                        )}
                      </Button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteDebt(debt)}
                    aria-label="Xóa khoản này"
                    className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Danh sách đã tất toán (thu gọn) */}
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
                      {debt.direction === "lent" ? "Họ mượn" : "Mình mượn"}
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
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-black">
                <HandCoins className="size-5 text-emerald-500" />
                <span>Ghi khoản Vay / Mượn</span>
              </DialogTitle>
            </DialogHeader>
          </div>

          <form onSubmit={handleCreateDebt} className="space-y-3.5 px-4 pb-5 md:px-5">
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
                🤝 Người khác mượn mình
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
                💸 Mình đang mượn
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
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-sm overflow-hidden">
          <div className="px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="text-base font-black">
                Xác nhận đã thanh toán xong?
              </DialogTitle>
            </DialogHeader>
          </div>
          {settlingDebt && (
            <div className="space-y-4 px-4 pb-5 md:px-5">
              <p className="text-xs font-bold text-muted-foreground">
                {settlingDebt.direction === "lent"
                  ? `${settlingDebt.person_name} đã gửi lại bạn `
                  : `Bạn đã trả lại ${settlingDebt.person_name} `}
                <strong className="text-foreground">
                  {formatVND(settlingDebt.amount)}
                </strong>
                ?
              </p>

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
                  type="button"
                  onClick={() => void handleConfirmSettle()}
                  disabled={settlingBusy}
                >
                  {settlingBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Copy className="hidden" />
                  )}
                  Chốt đã xong
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
