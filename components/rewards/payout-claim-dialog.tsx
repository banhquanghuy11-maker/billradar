"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Landmark, Loader2, Smartphone } from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  getPayoutTypeForReward,
  TELCO_OPTIONS,
  WHEEL_PAYOUT_SCHEDULE_TEXT,
  type TelcoName,
  type WheelPayoutRequestDTO,
} from "@/src/lib/lucky-wheel";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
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
  spinId: string;
  prizeName: string;
  rewardType: string;
  amount: number;
}

interface PayoutClaimDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: PayoutClaimTarget | null;
  savedBank?: {
    bank_bin: string | null;
    bank_account_no: string | null;
    bank_account_name: string | null;
  };
  onSubmitted: (created: WheelPayoutRequestDTO, message: string) => void;
}

export function PayoutClaimDialog({
  open,
  onOpenChange,
  target,
  savedBank,
  onSubmitted,
}: PayoutClaimDialogProps) {
  const payoutType = target ? getPayoutTypeForReward(target.rewardType) : "bank";
  const isBank = payoutType !== "phone_card";

  const [bankBin, setBankBin] = React.useState(savedBank?.bank_bin || "970422");
  const [bankAccountNo, setBankAccountNo] = React.useState(
    savedBank?.bank_account_no || ""
  );
  const [bankAccountName, setBankAccountName] = React.useState(
    savedBank?.bank_account_name || ""
  );
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [telco, setTelco] = React.useState<TelcoName>("Viettel");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setErrorMessage(null);
      setBankBin(savedBank?.bank_bin || "970422");
      setBankAccountNo(savedBank?.bank_account_no || "");
      setBankAccountName(savedBank?.bank_account_name || "");
      setPhoneNumber("");
      setTelco("Viettel");
    }
  }, [open, savedBank, target?.spinId]);

  if (!target) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target || submitting) return;
    setErrorMessage(null);

    if (isBank) {
      if (bankAccountNo.replace(/\s+/g, "").length < 4 || bankAccountName.trim().length < 2) {
        setErrorMessage("Vui lòng nhập đầy đủ số tài khoản và tên chủ tài khoản.");
        return;
      }
    } else if (phoneNumber.replace(/[^\d+]/g, "").length < 9) {
      setErrorMessage("Vui lòng nhập số điện thoại hợp lệ (9–11 số).");
      return;
    }

    setSubmitting(true);
    try {
      const payload = isBank
        ? {
            spin_id: target.spinId,
            bank_bin: bankBin,
            bank_name: getBankShortName(bankBin),
            bank_account_no: bankAccountNo.trim(),
            bank_account_name: bankAccountName.trim().toUpperCase(),
          }
        : {
            spin_id: target.spinId,
            phone_number: phoneNumber.trim(),
            telco,
          };

      const res = await fetch("/api/rewards/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.payout_request) {
        setErrorMessage(json.error || "Chưa gửi được yêu cầu nhận thưởng.");
        return;
      }

      playPiggyComplete();
      triggerSparkleBurst();
      onSubmitted(
        json.payout_request as WheelPayoutRequestDTO,
        json.message || "Đã gửi yêu cầu nhận thưởng thành công!"
      );
      onOpenChange(false);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Bạn thử lại nhé!");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                {isBank ? (
                  <Landmark className="size-4" />
                ) : (
                  <Smartphone className="size-4" />
                )}
              </span>
              <span className="truncate">Nhận {target.prizeName}</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-bold text-muted-foreground">
              Giá trị {formatVND(target.amount)} · {WHEEL_PAYOUT_SCHEDULE_TEXT}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-3 md:px-5">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {isBank ? (
              <>
                <div className="space-y-1">
                  <Label className="text-xs font-extrabold">Ngân hàng nhận</Label>
                  <Select
                    value={bankBin}
                    onValueChange={(v) => {
                      if (v) setBankBin(v);
                    }}
                  >
                    <SelectTrigger className="h-11 w-full rounded-2xl border-2 font-bold">
                      <SelectValue>{getBankShortName(bankBin)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {VIETNAM_BANKS.map((b) => (
                        <SelectItem key={b.bin} value={b.bin}>
                          {b.shortName} — {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="payout-acc-no" className="text-xs font-extrabold">
                    Số tài khoản
                  </Label>
                  <Input
                    id="payout-acc-no"
                    autoComplete="off"
                    inputMode="numeric"
                    value={bankAccountNo}
                    onChange={(e) => setBankAccountNo(e.target.value)}
                    placeholder="VD: 0987654321"
                    className="h-11 font-mono font-black"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="payout-acc-name" className="text-xs font-extrabold">
                    Tên chủ tài khoản (không dấu)
                  </Label>
                  <Input
                    id="payout-acc-name"
                    autoComplete="off"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value.toUpperCase())}
                    placeholder="VD: NGUYEN VAN A"
                    className="h-11 font-extrabold uppercase"
                    required
                  />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs font-extrabold">Chọn nhà mạng</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {TELCO_OPTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setTelco(item)}
                        className={cn(
                          "min-h-10 rounded-2xl border-2 border-b-3 px-3 text-xs font-black transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                          telco === item
                            ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                            : "border-border border-b-[#DCD3C4] bg-card text-foreground dark:border-b-[#151A24]"
                        )}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="payout-phone" className="text-xs font-extrabold">
                    Số điện thoại nhận thẻ / nạp trực tiếp
                  </Label>
                  <Input
                    id="payout-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="VD: 0912345678"
                    className="h-11 font-mono text-base font-black"
                    required
                  />
                </div>
              </>
            )}
          </div>

          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5">
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              <span>Gửi yêu cầu nhận thưởng</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
