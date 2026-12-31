"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  Landmark,
  Loader2,
  MessageSquareText,
  Settings,
  Users,
} from "lucide-react";
import { cn } from "cn";
import {
  buildSplitReminderMessage,
  buildVietQRUrl,
  calculateSplitBreakdown,
  formatDisplayDate,
  formatVND,
} from "@/src/lib/billing-date";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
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
  const [showMessagePreview, setShowMessagePreview] = React.useState(false);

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
      setShowMessagePreview(false);
      setBankError(null);
      setBankBin(profile?.bank_bin || "970422");
      setBankAccountNo(profile?.bank_account_no || "");
      setBankAccountName(profile?.bank_account_name || "");
    }
  }, [open, item, profile]);

  if (!item) return null;

  const visual = resolveServiceVisual({
    name: item.name,
    category: item.category,
    item_type: item.item_type,
  });
  const ServiceIcon = visual.icon;

  const breakdown = calculateSplitBreakdown(item.amount, item.split_count);
  const hasBankConfig = Boolean(
    profile?.bank_bin && profile?.bank_account_no && profile?.bank_account_name
  );
  const bankShortName = getBankShortName(profile?.bank_bin);

  const qrUrl =
    hasBankConfig &&
    profile?.bank_bin &&
    profile.bank_account_no &&
    profile.bank_account_name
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
      // Bỏ qua nếu trình duyệt chặn clipboard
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
      setBankError(
        "Vui lòng nhập đầy đủ ngân hàng, số tài khoản và tên chủ tài khoản."
      );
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
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Thẻ chia tiền VietQR — {item.name}</DialogTitle>
          <DialogDescription>
            Mỗi bạn cần đóng {formatVND(breakdown.perPersonShare)} cho {item.name}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto overscroll-y-contain">
          {/* PHẦN TRÊN THẺ CHIA TIỀN: Banner rực rỡ kiểu MoMo / TingVí */}
          <div className="relative overflow-hidden bg-gradient-to-br from-pink-500 via-rose-500 to-amber-500 px-4 pt-3 pb-5 md:px-5 md:pt-5 md:pb-6 text-white">
            <div className="flex items-center justify-between gap-2 pb-3 pr-10">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-xs">
                <TingViMascot className="size-4" />
                <span>TingVí • Thẻ chia tiền</span>
              </div>
              <span className="text-[11px] font-bold text-white/90 tabular-nums whitespace-nowrap">
                Hạn {formatDisplayDate(item.next_due_date)}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-white/40 shadow-sm",
                  visual.bgClass
                )}
              >
                <ServiceIcon className="size-6" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-black leading-tight">
                  {item.name}
                </h2>
                <p className="text-xs font-bold text-white/90 tabular-nums whitespace-nowrap">
                  Tổng {formatVND(breakdown.totalAmount)} ÷ {breakdown.splitCount}{" "}
                  người
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl bg-white/18 px-3.5 py-3 backdrop-blur-xs">
              <div>
                <p className="text-[11px] font-bold text-white/85">
                  Mỗi bạn cần đóng
                </p>
                <p className="text-2xl font-black tracking-tight tabular-nums whitespace-nowrap">
                  {formatVND(breakdown.perPersonShare)}
                </p>
              </div>
              <div className="text-right">
                <p className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-black text-pink-600 shadow-xs whitespace-nowrap">
                  <Users className="size-3.5" />
                  Thu {breakdown.friendsCount} bạn
                </p>
                <p className="mt-1 text-[11px] font-extrabold text-white/95 tabular-nums whitespace-nowrap">
                  Tổng thu: {formatVND(breakdown.amountToCollect)}
                </p>
              </div>
            </div>
          </div>

          {/* Rãnh đứt nét kiểu vé / thẻ chuyển tiền */}
          <div className="relative flex items-center px-4 -mt-2.5">
            <div className="size-5 rounded-full bg-popover border-r-2 border-border -ml-6.5" />
            <div className="flex-1 border-t-2 border-dashed border-border/80" />
            <div className="size-5 rounded-full bg-popover border-l-2 border-border -mr-6.5" />
          </div>

          {/* PHẦN THÂN THẺ: Mã VietQR + Copy STK + Xem trước Zalo */}
          <div className="space-y-4 px-4 pt-2 pb-4 md:px-5">
          {qrUrl ? (
            <div className="space-y-3">
              {/* Khung ảnh VietQR — luôn giữ nền trắng tinh trong cả Dark Mode để camera ngân hàng quét nhạy 100% */}
              <div className="flex flex-col items-center rounded-2xl border-2 border-emerald-200/80 bg-white p-3.5 shadow-xs dark:border-emerald-500/40 dark:bg-white">
                {qrLoadError ? (
                  <div className="py-8 text-center text-xs font-semibold text-muted-foreground space-y-2">
                    <AlertCircle className="mx-auto size-6 text-destructive" />
                    <p>
                      Không tải được ảnh VietQR. Vui lòng kiểm tra mã ngân hàng &amp; số tài khoản.
                    </p>
                  </div>
                ) : (
                  <Image
                    src={qrUrl}
                    alt={`Mã VietQR thu tiền ${item.name}`}
                    width={260}
                    height={320}
                    unoptimized
                    onError={() => setQrLoadError(true)}
                    className="h-auto w-full max-w-[235px] rounded-xl object-contain"
                  />
                )}
              </div>

              {/* Thông tin tài khoản nhận + nút copy STK nhanh */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border-2 bg-muted/30 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-black text-foreground truncate">
                    {bankShortName} • {profile?.bank_account_no}
                  </p>
                  <p className="font-semibold text-muted-foreground truncate">
                    {profile?.bank_account_name}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={handleCopyAccount}
                  >
                    {copiedAccount ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    {copiedAccount ? "Đã copy" : "Copy STK"}
                  </Button>
                  <Link
                    href="/settings"
                    className={buttonVariants({
                      variant: "ghost",
                      size: "icon-xs",
                    })}
                    title="Đổi tài khoản ngân hàng"
                  >
                    <Settings className="size-3.5" />
                  </Link>
                </div>
              </div>

              {/* Nội dung chuyển khoản */}
              <div className="space-y-1">
                <Label htmlFor="vietqr-note" className="text-xs font-bold">
                  Nội dung chuyển khoản trên QR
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
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border-2 border-dashed border-pink-200 bg-pink-50/40 p-3.5 dark:border-pink-900 dark:bg-pink-950/20">
              <div className="flex items-start gap-2.5">
                <Landmark className="mt-0.5 size-4 shrink-0 text-pink-600" />
                <div className="text-xs space-y-0.5">
                  <p className="font-extrabold text-foreground">
                    Nhập nhanh tài khoản để hiện mã VietQR
                  </p>
                  <p className="font-medium text-muted-foreground">
                    Chỉ cần nhập 1 lần — TingVí sẽ lưu cho tất cả các khoản chia nhóm sau này.
                  </p>
                </div>
              </div>

              {bankError && (
                <Alert variant="destructive" className="rounded-xl">
                  <AlertCircle className="size-4" />
                  <AlertDescription>{bankError}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleQuickSaveBank} className="space-y-2.5">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Ngân hàng</Label>
                  <Select
                    value={bankBin}
                    onValueChange={(val) => {
                      if (val) setBankBin(val);
                    }}
                  >
                    <SelectTrigger className="w-full h-10 rounded-xl border-2 bg-white dark:bg-card">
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
                    <Label htmlFor="quick-bank-no" className="text-xs font-bold">
                      Số tài khoản
                    </Label>
                    <Input
                      id="quick-bank-no"
                      inputMode="numeric"
                      placeholder="0123456789"
                      value={bankAccountNo}
                      onChange={(e) => setBankAccountNo(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="quick-bank-name"
                      className="text-xs font-bold"
                    >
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

                <Button
                  type="submit"
                  size="sm"
                  className="w-full"
                  disabled={savingBank}
                >
                  {savingBank && <Loader2 className="size-3.5 animate-spin" />}
                  Lưu &amp; Tạo mã VietQR ngay
                </Button>
              </form>
            </div>
          )}

            {/* Xem trước tin nhắn mẫu */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowMessagePreview((prev) => !prev)}
                className="flex min-h-10 w-full items-center justify-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <MessageSquareText className="size-3.5" />
                <span>
                  {showMessagePreview
                    ? "Ẩn nội dung tin nhắn mẫu"
                    : "Xem trước tin nhắn mẫu Zalo"}
                </span>
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform",
                    showMessagePreview && "rotate-180"
                  )}
                />
              </button>

              {showMessagePreview && (
                <Textarea
                  id="zalo-reminder"
                  rows={5}
                  readOnly
                  value={reminderMessage}
                  className="rounded-2xl border-2 text-xs leading-relaxed bg-muted/30"
                />
              )}
            </div>
          </div>
        </div>

        {/* Nút Copy gửi Zalo cố định ở đáy Bottom Sheet */}
        <div className="sticky bottom-0 z-10 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-5 md:py-4">
          <Button
            type="button"
            variant="accent"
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
