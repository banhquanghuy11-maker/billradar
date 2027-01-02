"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Landmark,
  Loader2,
  QrCode,
} from "lucide-react";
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
  const [downloading, setDownloading] = React.useState(false);
  const [qrError, setQrError] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setQrError(false);
      setCopiedField(null);
      setDownloading(false);
    }
  }, [open, recipient?.user_id, amount]);

  if (!recipient) return null;

  const hasBank = Boolean(recipient.bank_bin && recipient.bank_account_no);
  const memo = sanitizeTransferMemo(groupName);
  const bankLabel =
    getBankShortName(recipient.bank_bin) || recipient.bank_bin || "Ngân hàng";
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

  async function handleDownloadQr() {
    if (!qrUrl || downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(qrUrl);
      if (!res.ok) throw new Error("fetch_failed");
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `vietqr-${recipient?.bank_account_no || "tingvi"}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(qrUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-sm max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5 md:pt-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold tracking-tight">
              <span className="flex size-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <QrCode className="size-4" strokeWidth={2} />
              </span>
              <span className="truncate">Chuyển trả {recipient.full_name}</span>
            </DialogTitle>
          </DialogHeader>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-3.5 px-4 pb-4 md:px-5">
          {hasBank && qrUrl && !qrError ? (
            /* Biên lai chuyển khoản ngân hàng sạch sắc nét */
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-slate-900 shadow-[0_6px_24px_-8px_rgba(15,23,42,0.12)] dark:border-white/10">
              {/* Phần đầu biên lai */}
              <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3.5 text-center">
                <p className="text-[11px] font-medium text-slate-500">
                  Số tiền cần chuyển
                </p>
                <p className="mt-0.5 text-2xl font-bold tracking-tight text-emerald-700 tabular-nums">
                  {formatVND(amount)}
                </p>
              </div>

              {/* Vùng quét VietQR trên nền trắng tinh */}
              <div className="flex flex-col items-center px-4 py-4">
                <div className="flex w-full max-w-[224px] items-center justify-center overflow-hidden rounded-2xl border border-slate-100 bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt={`Mã VietQR chuyển cho ${recipient.full_name}`}
                    onError={() => setQrError(true)}
                    className="aspect-square w-full rounded-xl object-contain"
                  />
                </div>
              </div>

              {/* Thông tin thụ hưởng dạng biên lai */}
              <div className="divide-y divide-slate-100 border-t border-slate-100 px-4 text-xs">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-slate-500">Ngân hàng</span>
                  <span className="font-semibold text-slate-900">
                    {bankLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-slate-500">Số tài khoản</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {recipient.bank_account_no}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-slate-500">Người nhận</span>
                  <span className="truncate font-semibold text-slate-900">
                    {recipient.bank_account_name || recipient.full_name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="shrink-0 text-slate-500">Nội dung</span>
                  <span className="truncate font-semibold text-slate-900">
                    {memo}
                  </span>
                </div>
              </div>

              {/* 2 nút thao tác 1 chạm: Chép STK & Tải QR */}
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 bg-slate-50/70 p-3">
                <button
                  type="button"
                  onClick={() =>
                    void copyValue(recipient.bank_account_no!, "stk")
                  }
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 active:scale-95 cursor-pointer"
                >
                  {copiedField === "stk" ? (
                    <Check className="size-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-3.5 text-slate-500" />
                  )}
                  <span>{copiedField === "stk" ? "Đã chép" : "Chép STK"}</span>
                </button>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleDownloadQr()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 active:scale-95 disabled:opacity-60 cursor-pointer"
                >
                  {downloading ? (
                    <Loader2 className="size-3.5 animate-spin text-emerald-600" />
                  ) : (
                    <Download className="size-3.5 text-slate-500" />
                  )}
                  <span>Tải mã QR</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-5 text-center space-y-3 dark:border-white/10 dark:bg-slate-800/50">
              <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                <Landmark className="size-5" strokeWidth={1.9} />
              </div>
              <div className="space-y-1">
                <p className="text-lg font-bold text-foreground tabular-nums">
                  {formatVND(amount)}
                </p>
                <p className="text-xs font-semibold text-foreground">
                  {recipient.full_name} chưa thêm tài khoản nhận VietQR.
                </p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Bạn có thể sao chép nhanh số tiền để chuyển qua ứng dụng ngân hàng.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void copyValue(String(amount), "amount")}
                className="rounded-xl"
              >
                {copiedField === "amount" ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {copiedField === "amount" ? "Đã sao chép" : "Sao chép số tiền"}
              </Button>
            </div>
          )}
        </div>

        {onMarkTransferred && (
          <div className="shrink-0 border-t border-slate-200/70 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5 dark:border-white/8">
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
