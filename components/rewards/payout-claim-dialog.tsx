"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Landmark, Loader2 } from "lucide-react";
import { formatVND } from "@/src/lib/billing-date";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
import type {
  RewardPayoutRecord,
  SavedBankInfo,
} from "@/src/lib/reward-store";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface PayoutClaimTarget {
  source: "spin" | "redemption";
  id: string;
  prizeLabel: string;
  amountVnd: number;
}

interface PayoutClaimDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: PayoutClaimTarget | null;
  savedBank?: SavedBankInfo;
  onSubmitted: (created: RewardPayoutRecord, message: string) => void;
}

export function PayoutClaimDialog({
  open,
  onOpenChange,
  target,
  savedBank,
  onSubmitted,
}: PayoutClaimDialogProps) {
  const [bankCode, setBankCode] = React.useState(
    savedBank?.bank_bin || "970422"
  );
  const [bankAccount, setBankAccount] = React.useState(
    savedBank?.bank_account_no || ""
  );
  const [bankAccountName, setBankAccountName] = React.useState(
    savedBank?.bank_account_name || ""
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setBankCode(savedBank?.bank_bin || "970422");
    setBankAccount(savedBank?.bank_account_no || "");
    setBankAccountName(savedBank?.bank_account_name || "");
  }, [open, savedBank, target?.id]);

  if (!target) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target || submitting) return;
    setErrorMessage(null);

    const cleanAccount = bankAccount.replace(/\s+/g, "");
    const cleanName = bankAccountName.trim().toUpperCase();
    if (!bankCode || cleanAccount.length < 4 || cleanName.length < 2) {
      setErrorMessage(
        "Vui lòng chọn ngân hàng và nhập đủ số tài khoản, tên chủ tài khoản."
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        target.source === "spin"
          ? {
              spin_id: target.id,
              bank_code: bankCode,
              bank_account: cleanAccount,
              bank_account_name: cleanName,
            }
          : {
              redemption_id: target.id,
              bank_code: bankCode,
              bank_account: cleanAccount,
              bank_account_name: cleanName,
            };

      const res = await fetch("/api/rewards/payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        message?: string;
        payout_request?: RewardPayoutRecord;
      } | null;

      if (!res.ok || !json?.ok || !json.payout_request) {
        setErrorMessage(
          json?.error || "Chưa gửi được yêu cầu chuyển khoản, bạn thử lại nhé."
        );
        return;
      }

      playPiggyComplete();
      triggerSparkleBurst();
      onSubmitted(
        json.payout_request,
        json.message || "Đã gửi thông tin nhận chuyển khoản VietQR."
      );
      onOpenChange(false);
    } catch {
      setErrorMessage("Không có kết nối mạng. Kiểm tra lại Wi-Fi/4G rồi thử lại nhé.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden p-0 pb-0 md:max-w-md md:p-0">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5 md:pt-4">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                <Landmark className="size-4" strokeWidth={1.9} />
              </span>
              <span className="truncate">Nhận {target.prizeLabel}</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-muted-foreground">
              Giá trị {formatVND(target.amountVnd)} · Chuyển khoản trực tiếp qua
              VietQR vào 20h Chủ Nhật hằng tuần.
            </DialogDescription>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain px-4 pb-4 md:px-5">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-xl border py-2.5">
                <AlertCircle className="size-4" strokeWidth={1.9} />
                <AlertDescription className="text-xs font-semibold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Ngân hàng nhận
              </Label>
              <Select
                value={bankCode}
                onValueChange={(v) => {
                  if (v) setBankCode(v);
                }}
              >
                <SelectTrigger className="h-11 w-full rounded-xl border font-semibold">
                  <SelectValue>{getBankShortName(bankCode)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {VIETNAM_BANKS.map((bank) => (
                    <SelectItem key={bank.bin} value={bank.bin}>
                      {bank.shortName} — {bank.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="reward-payout-account"
                className="text-xs font-semibold text-foreground"
              >
                Số tài khoản
              </Label>
              <Input
                id="reward-payout-account"
                autoComplete="off"
                inputMode="numeric"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                placeholder="VD: 0987654321"
                className="h-11 rounded-xl font-mono font-bold"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="reward-payout-name"
                className="text-xs font-semibold text-foreground"
              >
                Tên chủ tài khoản (không dấu)
              </Label>
              <Input
                id="reward-payout-name"
                autoComplete="off"
                value={bankAccountName}
                onChange={(e) =>
                  setBankAccountName(e.target.value.toUpperCase())
                }
                placeholder="VD: NGUYEN VAN A"
                className="h-11 rounded-xl font-semibold uppercase"
                required
              />
            </div>
          </div>

          <div className="shrink-0 border-t border-border/80 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5">
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-emerald-600 font-bold text-white hover:bg-emerald-700"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" strokeWidth={2} />
              )}
              <span>Gửi thông tin nhận VietQR</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
