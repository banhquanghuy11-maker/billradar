"use client";

import * as React from "react";
import { Check, CheckCircle2, Copy, Landmark, QrCode } from "lucide-react";
import { buildVietQRUrl, formatVND } from "@/src/lib/billing-date";
import type { GroupMemberDTO } from "@/src/lib/groups";
import { getBankShortName } from "@/src/lib/presets";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SettlementQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupName: string;
  recipient: GroupMemberDTO | null;
  amount: number;
  onMarkTransferred?: () => void;
}

function sanitizeTransferMemo(groupName: string): string {
  const ascii = groupName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `TingVi ${ascii || "Nhom"}`.slice(0, 45);
}

export function SettlementQrDialog({
  open,
  onOpenChange,
  groupName,
  recipient,
  amount,
  onMarkTransferred,
}: SettlementQrDialogProps) {
  const [copiedField, setCopiedField] = React.useState<"stk" | "amount" | null>(
    null
  );
  const [qrError, setQrError] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setQrError(false);
      setCopiedField(null);
    }
  }, [open, recipient?.user_id, amount]);

  if (!recipient) return null;

  const hasBank = Boolean(recipient.bank_bin && recipient.bank_account_no);
  const memo = sanitizeTransferMemo(groupName);
  const qrUrl = hasBank
    ? buildVietQRUrl({
        bankBin: recipient.bank_bin!,
        bankAccountNo: recipient.bank_account_no!,
        bankAccountName: recipient.bank_account_name || recipient.full_name,
        amount,
        note: memo,
      })
    : null;

  async function copyValue(value: string, key: "stk" | "amount") {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Bỏ qua
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-sm max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <QrCode className="size-4.5 text-emerald-600" />
              <span>Chuyển trả {recipient.full_name}</span>
            </DialogTitle>
          </DialogHeader>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-3.5 px-4 pb-4 md:px-5">
          <div className="rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3]/60 px-3.5 py-2.5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/35">
            <p className="text-[11px] font-extrabold text-muted-foreground">
              Số tiền cần chuyển
            </p>
            <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatVND(amount)}
            </p>
            <p className="text-[11px] font-bold text-muted-foreground">
              Nội dung: <strong className="text-foreground">{memo}</strong>
            </p>
          </div>

          {hasBank && qrUrl && !qrError ? (
            <div className="space-y-2.5">
              <div className="mx-auto flex w-full max-w-[230px] items-center justify-center overflow-hidden rounded-3xl border-2 border-border bg-white p-2 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrUrl}
                  alt={`Mã VietQR chuyển cho ${recipient.full_name}`}
                  onError={() => setQrError(true)}
                  className="aspect-square w-full rounded-2xl object-contain"
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-border bg-muted/35 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <p className="font-black text-foreground">
                    {getBankShortName(recipient.bank_bin) || recipient.bank_bin}
                  </p>
                  <p className="truncate font-mono font-bold text-muted-foreground">
                    {recipient.bank_account_no}
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    void copyValue(recipient.bank_account_no!, "stk")
                  }
                >
                  {copiedField === "stk" ? (
                    <Check className="size-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copiedField === "stk" ? "Đã chép" : "Chép STK"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-[#FEF3C7]/45 p-4 text-center space-y-2.5 dark:border-amber-800 dark:bg-amber-950/30">
              <Landmark className="mx-auto size-7 text-amber-600 dark:text-amber-400" />
              <p className="text-xs font-extrabold text-foreground">
                {recipient.full_name} chưa thêm tài khoản nhận VietQR trong Cài đặt.
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground">
                Bạn có thể sao chép nhanh số tiền để chuyển qua ứng dụng ngân hàng.
              </p>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => void copyValue(String(amount), "amount")}
              >
                {copiedField === "amount" ? (
                  <Check className="size-3.5 text-emerald-500" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {copiedField === "amount" ? "Đã sao chép!" : "Sao chép số tiền"}
              </Button>
            </div>
          )}
        </div>

        {onMarkTransferred && (
          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
            <Button
              type="button"
              size="lg"
              onClick={() => {
                onOpenChange(false);
                onMarkTransferred();
              }}
              className="w-full"
            >
              <CheckCircle2 className="size-4.5" />
              Tôi đã chuyển xong
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
