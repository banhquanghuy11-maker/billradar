"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Loader2,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { renderProQrCardPngBlob } from "@/lib/pro/render-qr-card-canvas";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import type { ProOrderDTO } from "@/src/lib/subscription";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export interface PaymentAccountDisplay {
  bankId: string;
  bankName: string;
  accountNo: string;
  accountName: string;
}

interface ProCheckoutPanelProps {
  order: ProOrderDTO;
  paymentAccount: PaymentAccountDisplay;
  onBack: () => void;
  onOrderUpdated?: (order: ProOrderDTO) => void;
  onApproved: (proExpiresAt: string | null) => void;
}

const COUNTDOWN_SECONDS = 15 * 60; // 15:00

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ProCheckoutPanel({
  order,
  paymentAccount,
  onBack,
  onOrderUpdated,
  onApproved,
}: ProCheckoutPanelProps) {
  const { refreshProStatus } = usePro();
  const [secondsLeft, setSecondsLeft] = React.useState(COUNTDOWN_SECONDS);
  const [markedPaid, setMarkedPaid] = React.useState(
    Boolean(order.user_marked_paid_at) || order.status === "confirmed_by_user"
  );
  const [markingPaid, setMarkingPaid] = React.useState(false);
  const [graceMessage, setGraceMessage] = React.useState<string | null>(null);
  const [savingQr, setSavingQr] = React.useState(false);
  const [copiedField, setCopiedField] = React.useState<string | null>(null);
  const [qrImgError, setQrImgError] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [rejectedNote, setRejectedNote] = React.useState<string | null>(null);

  const approvedTriggeredRef = React.useRef(false);

  // Đồng hồ đếm ngược 15:00
  React.useEffect(() => {
    setSecondsLeft(COUNTDOWN_SECONDS);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [order.id]);

  // Kiểm tra trạng thái đơn tự động mỗi 4 giây (dừng ngay khi rời trang hoặc đơn xong)
  React.useEffect(() => {
    approvedTriggeredRef.current = false;
    let cancelled = false;

    const pollStatus = async () => {
      if (cancelled || approvedTriggeredRef.current) return;
      try {
        const res = await fetch(`/api/pro/order/${order.id}/status`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (cancelled) return;

        if (json.status === "approved" && !approvedTriggeredRef.current) {
          approvedTriggeredRef.current = true;
          onApproved((json.pro_expires_at ?? null) as string | null);
        } else if (json.status === "rejected") {
          setRejectedNote(
            json.admin_note ||
              "Đơn này chưa khớp giao dịch. Bạn vui lòng tạo đơn mới hoặc kiểm tra lại nhé."
          );
          cancelled = true;
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời trong lần poll này
      }
    };

    const intervalId = window.setInterval(() => {
      void pollStatus();
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [order.id, onApproved]);

  async function handleCopy(text: string, fieldKey: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    playCoinTing();
    setCopiedField(fieldKey);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === fieldKey ? null : prev));
    }, 2000);
  }

  async function handleSaveQrImage() {
    setSavingQr(true);
    setErrorMessage(null);
    try {
      const blob = await renderProQrCardPngBlob({
        qrUrl: order.qr_url,
        planName: order.plan_name,
        amount: order.amount,
        transferCode: order.transfer_code,
        bankName: paymentAccount.bankName,
        accountNo: paymentAccount.accountNo,
        accountName: paymentAccount.accountName,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tingvi-pro-${order.transfer_code.replace(/\s+/g, "-")}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      playCoinTing();
      triggerSparkleBurst();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Chưa lưu được ảnh QR về máy."
      );
    } finally {
      setSavingQr(false);
    }
  }

  async function handleMarkPaid() {
    setMarkingPaid(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/pro/order/${order.id}/mark-paid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Chưa gửi được xác nhận chuyển khoản.");
        return;
      }

      if (json.alreadyApproved) {
        approvedTriggeredRef.current = true;
        onApproved(null);
        return;
      }

      setMarkedPaid(true);
      if (json.graceActivated) {
        setGraceMessage(
          json.message ||
            "Đã mở khóa tạm TingVí Pro 24h để bạn dùng ngay! Admin sẽ đối chiếu và kích hoạt chính thức trong khung giờ 8h–22h."
        );
        await refreshProStatus();
      } else if (json.message) {
        setGraceMessage(String(json.message));
      }
      if (json.order) {
        onOrderUpdated?.(json.order as ProOrderDTO);
      }
      playCoinTing();
      triggerSparkleBurst();
    } catch {
      setErrorMessage("Lỗi kết nối mạng. Bạn thử bấm lại nhé!");
    } finally {
      setMarkingPaid(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Thanh trạng thái trên cùng: Quay lại + Đếm ngược 15:00 + Chấm xanh nhấp nháy */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3]/85 px-3 py-2.5 dark:border-emerald-800/80 dark:bg-emerald-950/45">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-card text-foreground active:scale-95 cursor-pointer dark:border-emerald-800"
          aria-label="Chọn gói khác"
        >
          <ArrowLeft className="size-4" />
        </button>

        <div className="flex items-center gap-2 min-w-0 flex-1 justify-center">
          <span className="relative flex size-2.5 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
          </span>
          <span className="truncate text-xs font-black text-emerald-900 dark:text-emerald-200">
            {markedPaid
              ? "Đã gửi yêu cầu — chờ Admin duyệt nhanh..."
              : "Chuyển khoản VietQR rồi bấm Tôi đã chuyển"}
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-card px-2.5 py-1 text-xs font-black text-foreground tabular-nums shadow-xs">
          <Clock className="size-3.5 text-amber-500" />
          {formatCountdown(secondsLeft)}
        </span>
      </div>

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {rejectedNote && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {rejectedNote}
          </AlertDescription>
        </Alert>
      )}

      {graceMessage && !rejectedNote && (
        <Alert className="rounded-2xl border-2 border-emerald-300 bg-[#E8FBF3] text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
          <AlertDescription className="text-xs font-extrabold leading-relaxed">
            {graceMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* THẺ QR CHUẨN NGÂN HÀNG — luôn nền trắng sạch kể cả Dark Mode để máy quét nhạy 100% */}
      <div className="rounded-3xl border-2 border-amber-300 bg-white p-4 text-slate-900 shadow-md space-y-3.5 dark:border-amber-600/80">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-500">
              {order.plan_name}
              {order.voucher_code ? ` · Mã ${order.voucher_code}` : ""}
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-600 tabular-nums">
                {formatVND(order.amount)}
              </span>
              {order.discount_amount > 0 && (
                <span className="text-xs font-bold text-slate-400 line-through tabular-nums">
                  {formatVND(order.original_amount)}
                </span>
              )}
            </div>
          </div>

          <Button
            type="button"
            size="xs"
            variant="secondary"
            disabled={savingQr}
            onClick={() => void handleSaveQrImage()}
            className="shrink-0"
          >
            {savingQr ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Download className="size-3.5" />
            )}
            <span>Lưu ảnh QR</span>
          </Button>
        </div>

        {/* Ảnh mã VietQR sắc nét */}
        <div className="flex justify-center rounded-2xl border-2 border-slate-100 bg-white p-2">
          {!qrImgError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={order.qr_url}
              alt={`Mã VietQR thanh toán ${order.plan_name}`}
              onError={() => setQrImgError(true)}
              className="h-auto w-full max-w-[260px] rounded-xl object-contain"
            />
          ) : (
            <div className="py-10 text-center text-xs font-bold text-slate-500">
              Không tải được ảnh QR, bạn sao chép thông tin bên dưới để chuyển khoản nhé!
            </div>
          )}
        </div>

        {/* 3 dòng thông tin sao chép 1 chạm */}
        <div className="space-y-2 text-xs">
          {/* Dòng 1: Số tiền */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase text-slate-500">
                Số tiền
              </p>
              <p className="text-sm font-black text-slate-900 tabular-nums">
                {formatVND(order.amount)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(String(order.amount), "amount")}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-black text-slate-700 active:scale-95 cursor-pointer"
            >
              {copiedField === "amount" ? (
                <Check className="size-3.5 text-emerald-500" />
              ) : (
                <Copy className="size-3.5" />
              )}
              <span>{copiedField === "amount" ? "Đã chép" : "Chép"}</span>
            </button>
          </div>

          {/* Dòng 2: Nội dung chuyển khoản nổi bật */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-rose-200 bg-[#FFE4EC]/65 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase text-rose-600">
                Nội dung CK (giữ nguyên)
              </p>
              <p className="truncate font-mono text-sm font-black tracking-wide text-rose-700">
                {order.transfer_code}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(order.transfer_code, "code")}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-rose-300 bg-white px-2.5 text-[11px] font-black text-rose-700 active:scale-95 cursor-pointer"
            >
              {copiedField === "code" ? (
                <Check className="size-3.5 text-emerald-500" />
              ) : (
                <Copy className="size-3.5" />
              )}
              <span>{copiedField === "code" ? "Đã chép" : "Chép"}</span>
            </button>
          </div>

          {/* Dòng 3: Ngân hàng / Số TK / Chủ TK */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-[10px] font-extrabold uppercase text-slate-500">
                {paymentAccount.bankName} · {paymentAccount.accountName}
              </p>
              <p className="font-mono text-sm font-black text-slate-900 tabular-nums">
                {paymentAccount.accountNo}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(paymentAccount.accountNo, "acc")}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-black text-slate-700 active:scale-95 cursor-pointer"
            >
              {copiedField === "acc" ? (
                <Check className="size-3.5 text-emerald-500" />
              ) : (
                <Copy className="size-3.5" />
              )}
              <span>{copiedField === "acc" ? "Đã chép" : "Chép"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Nút hành động chính */}
      <div className="space-y-2">
        <Button
          type="button"
          size="lg"
          disabled={markingPaid || markedPaid || Boolean(rejectedNote)}
          onClick={() => void handleMarkPaid()}
          className={cn(
            "w-full text-base font-black",
            markedPaid &&
              "border-emerald-300 border-b-emerald-400 bg-[#E8FBF3] text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200"
          )}
        >
          {markingPaid ? (
            <Loader2 className="size-5 animate-spin" />
          ) : markedPaid ? (
            <CheckCircle2 className="size-5 text-emerald-600" />
          ) : (
            <Sparkles className="size-5" />
          )}
          <span>
            {markedPaid
              ? "Đã gửi yêu cầu duyệt Pro"
              : "Tôi đã chuyển khoản"}
          </span>
        </Button>

        <p className="text-center text-[11px] font-bold text-muted-foreground leading-relaxed">
          {markedPaid
            ? "Admin sẽ đối chiếu và kích hoạt chính thức trong khung giờ 8h–22h."
            : "Quét VietQR chuyển khoản → bấm \"Tôi đã chuyển khoản\" để mở khóa tạm Pro 24h dùng ngay!"}
        </p>
      </div>
    </div>
  );
}
