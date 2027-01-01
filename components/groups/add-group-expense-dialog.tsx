"use client";

import * as React from "react";
import { AlertCircle, Check, Loader2, Sparkles } from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GroupDetailPayload, GroupDTO } from "@/src/lib/groups";
import { calculateExpenseSplits } from "@/src/lib/group-split-engine";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { getWalletVisual, type WalletDTO } from "@/src/lib/wallets";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";

export type GroupExpenseEntryType = "split_bill" | "fund_deposit" | "fund_spend";

const SPLIT_CHIPS = [
  { label: "Ăn chung", category: "food" },
  { label: "Tiền điện nước", category: "home" },
  { label: "Đi chợ", category: "food" },
  { label: "Đồ dùng phòng", category: "shopping" },
];

const FUND_DEPOSIT_CHIPS = [
  { label: "Góp quỹ tháng", category: "home" },
  { label: "Góp thêm tiền ăn", category: "food" },
];

const FUND_SPEND_CHIPS = [
  { label: "Đi chợ", category: "food" },
  { label: "Tiền điện nước", category: "home" },
  { label: "Đồ dùng nhà", category: "shopping" },
  { label: "Ăn uống chung", category: "food" },
];

interface AddGroupExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: GroupDTO;
  entryType: GroupExpenseEntryType;
  onSaved: (detail: GroupDetailPayload) => void;
}

export function AddGroupExpenseDialog({
  open,
  onOpenChange,
  group,
  entryType,
  onSaved,
}: AddGroupExpenseDialogProps) {
  const me = React.useMemo(
    () => group.members.find((m) => m.is_me) ?? group.members[0] ?? null,
    [group.members]
  );

  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("food");
  const [amountInput, setAmountInput] = React.useState("");
  const [paidBy, setPaidBy] = React.useState<string>("");
  const [splitMethod, setSplitMethod] = React.useState<"equal" | "custom">(
    "equal"
  );
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [customMap, setCustomMap] = React.useState<Record<string, string>>({});
  const [wallets, setWallets] = React.useState<WalletDTO[]>([]);
  const [deductWallet, setDeductWallet] = React.useState(false);
  const [walletId, setWalletId] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setTitle("");
    setCategory(entryType === "fund_deposit" ? "home" : "food");
    setAmountInput("");
    setPaidBy(me?.participant_id ?? "");
    setSplitMethod("equal");
    setSelectedIds(group.members.map((m) => m.participant_id));
    setCustomMap({});
    setDeductWallet(entryType === "fund_deposit");

    let active = true;
    fetch("/api/wallets", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.wallets)) return;
        const list = json.wallets as WalletDTO[];
        setWallets(list);
        const def = list.find((w) => w.is_default) ?? list[0];
        setWalletId(def?.id ?? "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, entryType, group.members, me?.participant_id]);

  const totalAmount = Math.round(Number(amountInput || "0"));
  const splitPreview = React.useMemo(() => {
    if (entryType !== "split_bill" || totalAmount <= 0) return null;
    return calculateExpenseSplits({
      totalAmount,
      splitMethod,
      participantUserIds: selectedIds,
      customShares: group.members.map((m) => ({
        user_id: m.participant_id,
        amount: Math.round(Number(customMap[m.participant_id] || "0")),
      })),
    });
  }, [entryType, totalAmount, splitMethod, selectedIds, group.members, customMap]);

  const shareByUserId = React.useMemo(() => {
    const map = new Map<string, number>();
    if (splitPreview?.ok) {
      for (const s of splitPreview.splits) {
        map.set(s.user_id, s.share_amount);
      }
    }
    return map;
  }, [splitPreview]);

  function toggleParticipant(uid: string) {
    setSelectedIds((prev) =>
      prev.includes(uid)
        ? prev.length > 1
          ? prev.filter((id) => id !== uid)
          : prev
        : [...prev, uid]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Nhập tên khoản nhé!");
      return;
    }
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      setError("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }
    if (entryType === "split_bill" && splitPreview && !splitPreview.ok) {
      setError(splitPreview.error);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entry_type: entryType,
          title: title.trim(),
          category,
          total_amount: totalAmount,
          paid_by: paidBy || me?.participant_id,
          split_method: splitMethod,
          participant_user_ids: selectedIds,
          custom_shares:
            splitMethod === "custom"
              ? group.members.map((m) => ({
                  user_id: m.participant_id,
                  amount: Math.round(Number(customMap[m.participant_id] || "0")),
                }))
              : undefined,
          deduct_personal_wallet:
            entryType === "fund_deposit"
              ? Boolean(walletId && deductWallet)
              : Boolean(
                  deductWallet && paidBy === me?.participant_id && walletId
                ),
          wallet_id:
            deductWallet && paidBy === me?.participant_id && walletId
              ? walletId
              : null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.detail) {
        console.error("[AddGroupExpenseDialog] submit error:", json);
        setError(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa lưu được khoản này, bạn thử lại nhé."
          )
        );
        return;
      }

      playCoinTing();
      triggerSparkleBurst();
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
      onOpenChange(false);
      onSaved(json.detail as GroupDetailPayload);
    } catch (err) {
      console.error("[AddGroupExpenseDialog] submit network error:", err);
      setError(
        toFriendlyErrorMessage(err, "Chưa lưu được khoản này, bạn thử lại nhé.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  const quickChips =
    entryType === "fund_deposit"
      ? FUND_DEPOSIT_CHIPS
      : entryType === "fund_spend"
        ? FUND_SPEND_CHIPS
        : SPLIT_CHIPS;

  const dialogTitle =
    entryType === "fund_deposit"
      ? "Góp vào Quỹ chung"
      : entryType === "fund_spend"
        ? "Chi từ Quỹ chung"
        : "Thêm hóa đơn nhóm";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              {dialogTitle}
            </DialogTitle>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
            {error && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            {/* 1. Tên khoản + chip gợi ý 1 chạm */}
            <div className="space-y-1.5">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {quickChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      setTitle(chip.label);
                      setCategory(chip.category);
                    }}
                    className={cn(
                      "min-h-8 shrink-0 rounded-full border-2 px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                      title === chip.label
                        ? "border-emerald-500 bg-[#E8FBF3] text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                        : "border-border bg-card text-muted-foreground"
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <Input
                autoComplete="off"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tên khoản (VD: Ăn lẩu, Điện nước tháng 5...)"
                maxLength={80}
                className="h-11 font-extrabold"
              />
            </div>

            {/* 2. Tổng tiền */}
            <div className="space-y-1">
              <Label htmlFor="grp-exp-amt" className="text-xs font-extrabold">
                Tổng tiền (đ)
              </Label>
              <MoneyInput
                id="grp-exp-amt"
                autoComplete="off"
                value={amountInput}
                onValueChange={setAmountInput}
                placeholder="VD: 400.000"
                className="h-12 text-lg font-black tabular-nums"
              />
            </div>

            {/* 3. Ai trả tiền / Ai góp */}
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold">
                {entryType === "fund_deposit"
                  ? "Ai góp quỹ?"
                  : entryType === "fund_spend"
                    ? "Ai đi chi?"
                    : "Ai trả tiền?"}
              </Label>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {group.members.map((m) => {
                  const active = paidBy === m.participant_id;
                  return (
                    <button
                      key={m.participant_id}
                      type="button"
                      onClick={() => setPaidBy(m.participant_id)}
                      className={cn(
                        "min-h-9 shrink-0 rounded-full border-2 px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                        active
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-border bg-card text-foreground"
                      )}
                    >
                      {m.is_me
                        ? `${m.full_name} (Bạn)`
                        : m.is_guest
                          ? `${m.full_name} (Khách)`
                          : m.full_name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Chia cho ai (chỉ hiện ở chế độ split_bill) */}
            {entryType === "split_bill" && (
              <div className="space-y-2 rounded-2xl border-2 border-border bg-muted/25 p-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-black">Chia cho ai?</Label>
                  <div className="inline-flex rounded-full border border-border bg-card p-0.5">
                    {(
                      [
                        { id: "equal" as const, label: "Chia đều" },
                        { id: "custom" as const, label: "Chia theo số tiền" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSplitMethod(m.id)}
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-black cursor-pointer",
                          splitMethod === m.id
                            ? "bg-emerald-500 text-white"
                            : "text-muted-foreground"
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {splitMethod === "equal" ? (
                  <div className="space-y-1.5">
                    {group.members.map((m) => {
                      const checked = selectedIds.includes(m.participant_id);
                      const share = shareByUserId.get(m.participant_id) ?? 0;
                      return (
                        <button
                          key={m.participant_id}
                          type="button"
                          onClick={() => toggleParticipant(m.participant_id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-xs font-extrabold cursor-pointer",
                            checked
                              ? "border-emerald-300 bg-[#E8FBF3]/70 text-foreground dark:border-emerald-800 dark:bg-emerald-950/40"
                              : "border-border bg-card text-muted-foreground opacity-65"
                          )}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={cn(
                                "flex size-4.5 shrink-0 items-center justify-center rounded-md border-2",
                                checked
                                  ? "border-emerald-500 bg-emerald-500 text-white"
                                  : "border-border bg-card"
                              )}
                            >
                              {checked && <Check className="size-3 stroke-[3]" />}
                            </span>
                            <span className="truncate">
                              {m.is_me
                                ? `${m.full_name} (Bạn)`
                                : m.is_guest
                                  ? `${m.full_name} (Khách)`
                                  : m.full_name}
                            </span>
                          </span>
                          <span className="shrink-0 font-black tabular-nums text-emerald-700 dark:text-emerald-300">
                            {checked && totalAmount > 0
                              ? formatVND(share)
                              : "0đ"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {group.members.map((m) => (
                      <div
                        key={m.participant_id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate text-xs font-extrabold text-foreground">
                          {m.is_me
                            ? `${m.full_name} (Bạn)`
                            : m.is_guest
                              ? `${m.full_name} (Khách)`
                              : m.full_name}
                        </span>
                        <MoneyInput
                          autoComplete="off"
                          value={customMap[m.participant_id] ?? ""}
                          onValueChange={(val) =>
                            setCustomMap((prev) => ({
                              ...prev,
                              [m.participant_id]: val,
                            }))
                          }
                          placeholder="0"
                          className="h-9 w-32 text-right text-xs font-black tabular-nums"
                        />
                      </div>
                    ))}
                    {splitPreview && !splitPreview.ok && totalAmount > 0 && (
                      <p className="text-[11px] font-extrabold text-rose-600 dark:text-rose-400">
                        {splitPreview.error}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tùy chọn trừ ví cá nhân (khi mình là người trả / người góp) */}
            {entryType !== "fund_spend" &&
              paidBy === me?.participant_id &&
              wallets.length > 0 && (
                <div className="space-y-2 rounded-2xl border-2 border-border bg-card p-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold">
                    <input
                      type="checkbox"
                      checked={deductWallet}
                      onChange={(e) => setDeductWallet(e.target.checked)}
                      className="size-4 accent-emerald-600"
                    />
                    <span>
                      Trừ {totalAmount > 0 ? formatShortCompactVnd(totalAmount) : "tiền thực chi"} khỏi Ví cá nhân của tôi
                    </span>
                  </label>

                  {deductWallet && (
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      {wallets.map((w) => {
                        const vis = getWalletVisual(w.color, w.type);
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setWalletId(w.id)}
                            className={cn(
                              "min-h-8 shrink-0 rounded-full border-2 px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                              walletId === w.id
                                ? "border-emerald-500 bg-emerald-500 text-white"
                                : "border-border bg-muted/40 text-foreground"
                            )}
                          >
                            {vis.emoji} {w.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
          </div>

          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
            <Button
              type="submit"
              size="lg"
              disabled={submitting || totalAmount <= 0 || !title.trim()}
              className="w-full"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              <span>
                {entryType === "fund_deposit"
                  ? "Xác nhận góp quỹ"
                  : entryType === "fund_spend"
                    ? "Ghi khoản chi quỹ"
                    : "Lưu & Chia tiền ngay"}
              </span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
