"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Copy,
  Landmark,
  Loader2,
  QrCode,
  Settings,
  Users,
} from "lucide-react";
import {
  buildSplitReminderMessage,
  buildVietQRUrl,
  calculateSplitBreakdown,
  formatDisplayDate,
  formatVND,
} from "@/src/lib/billing-date";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { ProfileDTO, RecurringItemDTO } from "./types";

interface VietQRModalProps {
  item: RecurringItemDTO | null;
  profile: ProfileDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onProfileUpdated: (profile: ProfileDTO) => void;
}

export function VietQRModal({
  item,
  profile,
  open,
  onOpenChange,
  onProfileUpdated,
}: VietQRModalProps) {
  const [transferNote, setTransferNote] = React.useState("");
  const [copiedMessage, setCopiedMessage] = React.useState(false);
  const [copiedAccount, setCopiedAccount] = React.useState(false);
  const [qrLoadError, setQrLoadError] = React.useState(false);

  // Quick inline bank configuration state when user hasn't set up bank info yet
  const [bankBin, setBankBin] = React.useState(profile?.bank_bin ?? "970422");
  const [bankAccountNo, setBankAccountNo] = React.useState(
    profile?.bank_account_no ?? ""
  );
  const [bankAccountName, setBankAccountName] = React.useState(
    profile?.bank_account_name ?? ""
  );
  const [savingBank, setSavingBank] = React.useState(false);
  const [bankError, setBankError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open && item) {
      setTransferNote(`${item.name} ${formatDisplayDate(item.next_due_date)}`);
      setCopiedMessage(false);
      setCopiedAccount(false);
      setQrLoadError(false);
      setBankError(null);
      setBankBin(profile?.bank_bin || "970422");
      setBankAccountNo(profile?.bank_account_no || "");
      setBankAccountName(profile?.bank_account_name || "");
    }
  }, [open, item, profile]);

  if (!item) return null;

  const breakdown = calculateSplitBreakdown(item.amount, item.split_count);
  const hasBankConfig = Boolean(
    profile?.bank_bin && profile?.bank_account_no && profile?.bank_account_name
  );
  const bankShortName = getBankShortName(profile?.bank_bin);

  const qrUrl =
    hasBankConfig && profile?.bank_bin && profile.bank_account_no && profile.bank_account_name
      ? buildVietQRUrl({
          bankBin: profile.bank_bin,
          bankAccountNo: profile.bank_account_no,
          bankAccountName: profile.bank_account_name,
          amount: breakdown.perPersonShare,
          note: transferNote || item.name,
        })
      : null;

  const reminderMessage = buildSplitReminderMessage({
    itemName: item.name,
    totalAmount: breakdown.totalAmount,
    splitCount: breakdown.splitCount,
    perPersonAmount: breakdown.perPersonShare,
    dueDate: item.next_due_date,
    bankLabel: bankShortName,
    bankAccountNo: profile?.bank_account_no,
    bankAccountName: profile?.bank_account_name,
  });

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(reminderMessage);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2500);
    } catch {
      // Fallback không làm crash nếu trình duyệt chặn clipboard
    }
  }

  async function handleCopyAccount() {
    if (!profile?.bank_account_no) return;
    try {
      await navigator.clipboard.writeText(profile.bank_account_no);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      // Bỏ qua
    }
  }

  async function handleQuickSaveBank(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBankError(null);

    if (!bankBin.trim() || !bankAccountNo.trim() || !bankAccountName.trim()) {
      setBankError("Vui lòng nhập đầy đủ ngân hàng, số tài khoản và tên chủ tài khoản.");
      return;
    }

    setSavingBank(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bank_bin: bankBin.trim(),
          bank_account_no: bankAccountNo.trim(),
          bank_account_name: bankAccountName.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.profile) {
        setBankError(data.error || "Không thể lưu thông tin ngân hàng.");
        return;
      }
      onProfileUpdated(data.profile);
      setQrLoadError(false);
    } catch {
      setBankError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSavingBank(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            <span>Thu tiền VietQR</span>
          </DialogTitle>
          <DialogDescription>
            {item.name} • Hạn {formatDisplayDate(item.next_due_date)}
          </DialogDescription>
        </DialogHeader>

        {/* Tóm tắt chia tiền */}
        <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-center space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            Mỗi bạn cần đóng ({breakdown.splitCount} người)
          </p>
          <p className="text-2xl font-bold tracking-tight text-primary">
            {formatVND(breakdown.perPersonShare)}
          </p>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <Users className="size-3.5" />
            <span>
              Tổng bill {formatVND(breakdown.totalAmount)} • Cần thu{" "}
              <strong className="text-foreground">
                {formatVND(breakdown.amountToCollect)}
              </strong>{" "}
              từ {breakdown.friendsCount} bạn
            </span>
          </p>
        </div>

        {/* Khu vực ảnh VietQR hoặc form cấu hình nhanh */}
        {qrUrl ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="vietqr-note" className="text-xs">
                Nội dung chuyển khoản (hiển thị trong mã QR)
              </Label>
              <Input
                id="vietqr-note"
                value={transferNote}
                onChange={(e) => {
                  setTransferNote(e.target.value);
                  setQrLoadError(false);
                }}
                placeholder="VD: Tien phong T04"
              />
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border bg-white p-3">
              {qrLoadError ? (
                <div className="py-8 text-center text-xs text-muted-foreground space-y-2">
                  <AlertCircle className="mx-auto size-6 text-destructive" />
                  <p>Không tải được ảnh VietQR. Vui lòng kiểm tra mã ngân hàng & số tài khoản.</p>
                </div>
              ) : (
                <Image
                  src={qrUrl}
                  alt={`Mã VietQR thu tiền ${item.name}`}
                  width={280}
                  height={340}
                  unoptimized
                  onError={() => setQrLoadError(true)}
                  className="h-auto w-full max-w-[260px] rounded-lg object-contain"
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
              <div className="min-w-0">
                <p className="font-semibold truncate">
                  {bankShortName} • {profile?.bank_account_no}
                </p>
                <p className="text-muted-foreground truncate">
                  {profile?.bank_account_name}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyAccount}
                >
                  {copiedAccount ? (
                    <Check className="size-3.5 text-primary" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copiedAccount ? "Đã copy" : "STK"}
                </Button>
                <Link
                  href="/settings"
                  className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                  title="Đổi tài khoản ngân hàng"
                >
                  <Settings className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-dashed p-3.5">
            <div className="flex items-start gap-2.5">
              <Landmark className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-foreground">
                  Chưa cấu hình tài khoản ngân hàng nhận VietQR
                </p>
                <p className="text-muted-foreground">
                  Nhập nhanh bên dưới (chỉ 1 lần) để tự động tạo mã QR miễn phí.
                </p>
              </div>
            </div>

            {bankError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription>{bankError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleQuickSaveBank} className="space-y-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Ngân hàng</Label>
                <Select
                  value={bankBin}
                  onValueChange={(val) => {
                    if (val) setBankBin(val);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Chọn ngân hàng">
                      {bankBin
                        ? `${getBankShortName(bankBin)} (${bankBin})`
                        : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {VIETNAM_BANKS.map((bank) => (
                      <SelectItem key={bank.bin} value={bank.bin}>
                        {bank.shortName} ({bank.bin})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="quick-bank-no" className="text-xs">
                    Số tài khoản
                  </Label>
                  <Input
                    id="quick-bank-no"
                    placeholder="0123456789"
                    value={bankAccountNo}
                    onChange={(e) => setBankAccountNo(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="quick-bank-name" className="text-xs">
                    Tên chủ TK
                  </Label>
                  <Input
                    id="quick-bank-name"
                    placeholder="NGUYEN VAN A"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <Button type="submit" size="sm" className="w-full" disabled={savingBank}>
                {savingBank && <Loader2 className="size-3.5 animate-spin" />}
                Lưu & Tạo mã VietQR ngay
              </Button>
            </form>
          </div>
        )}

        <Separator />

        {/* Copy tin nhắn nhắc đóng tiền dán Zalo */}
        <div className="space-y-2">
          <Label htmlFor="zalo-reminder" className="text-xs">
            Mẫu tin nhắn nhắc đóng tiền (dán nhanh vào Zalo)
          </Label>
          <Textarea
            id="zalo-reminder"
            rows={5}
            readOnly
            value={reminderMessage}
            className="text-xs leading-relaxed bg-muted/30"
          />
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={handleCopyMessage}
          >
            {copiedMessage ? (
              <>
                <Check className="size-4" />
                Đã sao chép — Dán vào Zalo ngay!
              </>
            ) : (
              <>
                <Copy className="size-4" />
                Copy tin nhắn nhắc đóng tiền
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
