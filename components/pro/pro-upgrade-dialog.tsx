"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeft,
  CalendarSync,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  Loader2,
  PiggyBank,
  QrCode,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { getProPaymentConfig } from "@/src/lib/payment-config";
import {
  formatProExpiryDateVn,
  PRO_FEATURES_LIST,
  PRO_PLAN_LIST,
  type ProFeatureKey,
  type ProOrderDTO,
} from "@/src/lib/subscription";
import type { ProPlanCode } from "@/types/database";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProCrownBadge } from "./pro-badge";

type UpgradeStep = "plans" | "qr" | "waiting" | "activated";

const FEATURE_ICONS: Record<
  ProFeatureKey,
  React.ComponentType<{ className?: string }>
> = {
  calendar_sync: CalendarSync,
  recap_csv: Sparkles,
  sinking_quick_add: PiggyBank,
  unlimited_groups: Users,
  pro_badge: Crown,
};

const FEATURE_HIGHLIGHT_COPY: Record<
  ProFeatureKey,
  { badge: string; headline: string; subtext: string }
> = {
  calendar_sync: {
    badge: "Đồng bộ Lịch điện thoại",
    headline: "Đưa toàn bộ lịch hóa đơn vào iPhone & Android trong 1 chạm!",
    subtext:
      "Đăng ký lịch 1 chạm vào iPhone & Android để điện thoại tự rung chuông nhắc kể cả khi không mở web.",
  },
  recap_csv: {
    badge: "Tổng kết tháng & Tải bảng Excel",
    headline: "Tổng kết ví cuối tháng cực chất & tải báo cáo Excel!",
    subtext:
      "Tải ảnh Tổng kết tháng 9:16 siêu nét để khoe Story và tải bảng lịch sử chi tiêu mở ngon trên Excel.",
  },
  sinking_quick_add: {
    badge: "Tiết kiệm dài kỳ & Thêm nhanh",
    headline: "Gom dần tiền đóng Quý/Năm & gõ 1 dòng thêm nhanh!",
    subtext:
      "Chia nhỏ khoản đóng dài kỳ theo từng tháng để không sốc ví, cộng thêm thanh gõ tiếng Việt tự nhiên thêm khoản trong 1 giây.",
  },
  unlimited_groups: {
    badge: "Tạo không giới hạn Nhóm chung",
    headline: "Chia tiền thả ga cho mọi hội bạn & phòng trọ!",
    subtext:
      "Gói Free tạo tối đa 1 nhóm (vẫn gia nhập nhóm bạn bè miễn phí). Nâng cấp TingVí Pro chỉ từ 5.000đ để tạo không giới hạn nhóm chung.",
  },
  pro_badge: {
    badge: "Đặc quyền TingVí Pro",
    headline: "Mở khóa trọn bộ 5 đặc quyền TingVí Pro chỉ từ 5.000đ!",
    subtext:
      "Gắn huy hiệu Vương miện PRO sáng nổi bật trên Trang cá nhân, Nhóm chung và mở toàn bộ tính năng cao cấp.",
  },
};

interface PaymentAccountInfo {
  bankId: string;
  bankName: string;
  accountNo: string;
  accountName: string;
}

interface ProUpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  highlightFeature?: ProFeatureKey | null;
  isPro: boolean;
  isAdmin: boolean;
  proExpiresAt: string | null;
  onRefreshProStatus: () => Promise<{ isPro: boolean; proExpiresAt: string | null }>;
}

export function ProUpgradeDialog({
  open,
  onOpenChange,
  highlightFeature = null,
  isPro,
  isAdmin,
  proExpiresAt,
  onRefreshProStatus,
}: ProUpgradeDialogProps) {
  const defaultAccount = React.useMemo(() => {
    const cfg = getProPaymentConfig();
    return {
      bankId: cfg.BANK_ID,
      bankName: cfg.BANK_NAME,
      accountNo: cfg.ACCOUNT_NO,
      accountName: cfg.ACCOUNT_NAME,
    };
  }, []);

  const [step, setStep] = React.useState<UpgradeStep>("plans");
  // Chọn sẵn gói Pro 1 Năm (10.000đ — Tiết kiệm nhất)
  const [selectedPlan, setSelectedPlan] = React.useState<ProPlanCode>("pro_year");
  const [order, setOrder] = React.useState<ProOrderDTO | null>(null);
  const [paymentAccount, setPaymentAccount] =
    React.useState<PaymentAccountInfo>(defaultAccount);
  const [loadingAction, setLoadingAction] = React.useState<
    "create" | "confirm" | "check" | "download_qr" | null
  >(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusNote, setStatusNote] = React.useState<string | null>(null);
  const [copiedField, setCopiedField] = React.useState<string | null>(null);
  const [qrImgError, setQrImgError] = React.useState(false);

  // Khi mở hộp thoại: kiểm tra xem người dùng có đơn đang chờ duyệt không
  React.useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setStatusNote(null);
    setQrImgError(false);
    setSelectedPlan("pro_year");
    setStep("plans");

    let active = true;
    fetch("/api/pro/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.paymentAccount) {
          setPaymentAccount(data.paymentAccount as PaymentAccountInfo);
        }
        const orders = (data.orders ?? []) as ProOrderDTO[];
        const waitingOrder = orders.find(
          (o) => o.status === "confirmed_by_user"
        );
        if (waitingOrder && !data.isPro) {
          setOrder(waitingOrder);
          setStep("waiting");
        }
      })
      .catch(() => {
        // Không làm gián đoạn trải nghiệm
      });

    return () => {
      active = false;
    };
  }, [open]);

  async function handleCopyField(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => {
        setCopiedField((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Bỏ qua
    }
  }

  async function handleCreateOrder() {
    setErrorMessage(null);
    setStatusNote(null);
    setQrImgError(false);
    setLoadingAction("create");
    try {
      const res = await fetch("/api/pro/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode: selectedPlan }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.order) {
        setErrorMessage(
          json.error || "Không thể tạo mã thanh toán VietQR. Vui lòng thử lại."
        );
        return;
      }
      if (json.paymentAccount) {
        setPaymentAccount(json.paymentAccount as PaymentAccountInfo);
      }
      setOrder(json.order as ProOrderDTO);
      setStep("qr");
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tạo mã VietQR.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleSaveQrImage() {
    if (!order) return;
    setLoadingAction("download_qr");
    try {
      const res = await fetch(order.qr_url);
      if (!res.ok) throw new Error("fetch_failed");
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `tingvi-pro-vietqr-${order.transfer_code.replace(/\s+/g, "-")}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      // Fallback: mở thẳng ảnh QR ở tab mới để người dùng nhấn giữ lưu ảnh trên iPhone/Android
      window.open(order.qr_url, "_blank", "noopener,noreferrer");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleConfirmTransferred() {
    if (!order) return;
    setErrorMessage(null);
    setLoadingAction("confirm");
    try {
      const res = await fetch(`/api/pro/orders/${order.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(
          json.error || "Không thể gửi xác nhận chuyển khoản. Vui lòng thử lại."
        );
        return;
      }
      if (json.order) {
        setOrder(json.order as ProOrderDTO);
      }
      if (json.alreadyApproved) {
        await onRefreshProStatus();
        setStep("activated");
        triggerSparkleBurst();
        return;
      }
      setStep("waiting");
    } catch {
      setErrorMessage("Lỗi kết nối khi gửi xác nhận chuyển khoản.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleRecheckStatus() {
    setErrorMessage(null);
    setStatusNote(null);
    setLoadingAction("check");
    try {
      const latest = await onRefreshProStatus();
      if (latest.isPro) {
        setStep("activated");
        triggerSparkleBurst();
        return;
      }
      const res = await fetch("/api/pro/status", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      const orders = (json.orders ?? []) as ProOrderDTO[];
      const matching = order ? orders.find((o) => o.id === order.id) : orders[0];
      if (matching) {
        setOrder(matching);
        if (matching.status === "approved") {
          await onRefreshProStatus();
          setStep("activated");
          triggerSparkleBurst();
          return;
        }
        if (matching.status === "rejected") {
          setErrorMessage(
            matching.admin_note
              ? `Đơn bị từ chối: ${matching.admin_note}. Bạn có thể tạo đơn mới để thử lại.`
              : "Đơn chưa được duyệt. Vui lòng kiểm tra lại giao dịch hoặc tạo đơn mới."
          );
          setStep("plans");
          return;
        }
      }
      setStatusNote(
        "Giao dịch đang chờ đối soát — TingVí sẽ kích hoạt Pro ngay khi nhận được chuyển khoản nhé!"
      );
    } catch {
      setErrorMessage("Lỗi kết nối khi kiểm tra trạng thái.");
    } finally {
      setLoadingAction(null);
    }
  }

  const highlightMeta = highlightFeature
    ? FEATURE_HIGHLIGHT_COPY[highlightFeature]
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        {/* Header gradient nổi khối kiểu Duolingo Super */}
        <div className="shrink-0 bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 px-4 pt-3 pb-3.5 pr-12 text-white md:px-6 md:pt-5">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xs ring-2 ring-white/40">
                <Crown className="size-5 fill-yellow-200 text-white" />
              </div>
              <div className="min-w-0 text-left">
                <DialogTitle className="flex items-center gap-2 text-lg font-black text-white">
                  <span>TingVí Pro</span>
                  <span className="rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                    Ưu đãi ra mắt
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs font-bold text-white/90">
                  Mở khóa toàn bộ sức mạnh quản lý ví thông minh chỉ từ 5.000đ!
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* Thân cuộn độc lập */}
        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 py-4 md:px-6">
          {errorMessage && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* ========================================================== */}
          {/* BƯỚC 1: CHỌN GÓI & XEM TRƯỚC ĐẶC QUYỀN                      */}
          {/* ========================================================== */}
          {step === "plans" && (
            <>
              {/* Nếu user đã là Pro -> hiện trạng thái Pro hiện tại */}
              {isPro && (
                <div className="flex items-center gap-3 rounded-3xl border-2 border-amber-300 bg-[#FEF3C7]/70 p-3.5 dark:border-amber-800 dark:bg-amber-950/35">
                  <TingViMascot variant="king" animated className="size-13 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-black text-amber-950 dark:text-amber-100">
                        Tài khoản của bạn đang là TingVí Pro!
                      </p>
                      <ProCrownBadge size="xs" />
                    </div>
                    <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                      {isAdmin
                        ? "Quyền Quản trị viên — miễn phí toàn bộ đặc quyền Pro."
                        : `Hiệu lực đến: ${formatProExpiryDateVn(proExpiresAt)} (có thể mua thêm để cộng dồn hạn).`}
                    </p>
                  </div>
                </div>
              )}

              {/* Hộp xem trước tính năng vừa bấm (khi mở từ Pro Gate) */}
              {highlightMeta && !isPro && (
                <div className="rounded-2xl border-2 border-pink-200 bg-gradient-to-br from-pink-50/90 via-card to-amber-50/60 p-3.5 space-y-1 dark:border-pink-900/70 dark:from-pink-950/35 dark:via-card dark:to-amber-950/20">
                  <span className="inline-flex items-center gap-1 rounded-full bg-pink-500 px-2.5 py-0.5 text-[10px] font-black text-white">
                    <Sparkles className="size-3" />
                    {highlightMeta.badge}
                  </span>
                  <p className="text-sm font-black text-foreground">
                    {highlightMeta.headline}
                  </p>
                  <p className="text-xs font-semibold leading-relaxed text-muted-foreground">
                    {highlightMeta.subtext}
                  </p>
                </div>
              )}

              {/* 2 thẻ chọn gói lớn nổi khối 3D */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PRO_PLAN_LIST.map((plan) => {
                  const selected = selectedPlan === plan.code;
                  const isYear = plan.code === "pro_year";
                  return (
                    <button
                      key={plan.code}
                      type="button"
                      onClick={() => setSelectedPlan(plan.code)}
                      className={cn(
                        "relative flex flex-col justify-between rounded-2xl border-2 border-b-4 p-3.5 text-left transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                        selected
                          ? isYear
                            ? "border-pink-500 border-b-pink-600 bg-gradient-to-br from-amber-50 via-white to-pink-50 ring-2 ring-pink-400/30 dark:from-amber-950/35 dark:via-card dark:to-pink-950/35"
                            : "border-emerald-500 border-b-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-400/30 dark:bg-emerald-950/35"
                          : "border-border border-b-slate-300 bg-card hover:border-amber-300 dark:border-b-slate-700"
                      )}
                    >
                      {plan.badge && (
                        <span className="mb-2 inline-flex w-fit items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-pink-500 px-2.5 py-0.5 text-[10px] font-black text-white shadow-xs">
                          <Sparkles className="size-2.5" />
                          {plan.badge}
                        </span>
                      )}

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-black text-foreground">
                            {plan.shortLabel}
                          </p>
                          <span
                            className={cn(
                              "flex size-5 items-center justify-center rounded-full border-2",
                              selected
                                ? isYear
                                  ? "border-pink-500 bg-pink-500 text-white"
                                  : "border-emerald-500 bg-emerald-500 text-white"
                                : "border-muted-foreground/40"
                            )}
                          >
                            {selected && <Check className="size-3 stroke-[3]" />}
                          </span>
                        </div>

                        <p className="text-2xl font-black tracking-tight text-foreground tabular-nums">
                          {formatVND(plan.price)}
                          <span className="ml-1 text-xs font-bold text-muted-foreground">
                            / {plan.durationDays} ngày
                          </span>
                        </p>
                        <p className="text-[11px] font-semibold leading-snug text-muted-foreground">
                          {plan.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 5 đặc quyền TingVí Pro */}
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                  5 đặc quyền mở khóa ngay
                </p>
                <div className="space-y-2">
                  {PRO_FEATURES_LIST.map((feat) => {
                    const Icon = FEATURE_ICONS[feat.key];
                    const isHighlighted = highlightFeature === feat.key;
                    return (
                      <div
                        key={feat.key}
                        className={cn(
                          "flex items-start gap-2.5 rounded-2xl border-2 p-2.5",
                          isHighlighted
                            ? "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30"
                            : "border-border bg-muted/20"
                        )}
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-foreground">
                            {feat.title}
                          </p>
                          <p className="text-[11px] font-medium leading-relaxed text-muted-foreground">
                            {feat.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ========================================================== */}
          {/* BƯỚC 2: QUÉT MÃ VIETQR TỰ ĐIỀN SỐ TIỀN & NỘI DUNG           */}
          {/* ========================================================== */}
          {step === "qr" && order && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep("plans")}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  Đổi gói khác
                </button>
                <Badge className="rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-xs font-black dark:bg-emerald-950/60 dark:text-emerald-300">
                  {order.plan_name} · {formatVND(order.amount)}
                </Badge>
              </div>

              {/* Khung mã VietQR luôn giữ nền trắng tinh kể cả Dark Mode để camera quét nhạy 100% */}
              <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-emerald-300 bg-white p-4 shadow-sm dark:bg-white">
                {qrImgError ? (
                  <div className="py-8 text-center text-xs font-bold text-slate-600">
                    Không tải được ảnh VietQR. Bạn vẫn có thể copy thông tin chuyển khoản bên dưới nhé!
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={order.qr_url}
                    alt={`Mã VietQR thanh toán ${order.transfer_code}`}
                    onError={() => setQrImgError(true)}
                    className="h-auto w-full max-w-[260px] rounded-2xl object-contain"
                  />
                )}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={loadingAction === "download_qr"}
                    onClick={() => void handleSaveQrImage()}
                    className="bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
                  >
                    {loadingAction === "download_qr" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5 text-emerald-600" />
                    )}
                    Lưu ảnh QR
                  </Button>
                </div>
                <p className="text-center text-[11px] font-bold text-slate-600">
                  Mở bất kỳ app ngân hàng nào và quét mã — số tiền &amp; nội dung sẽ tự động điền sẵn!
                </p>
              </div>

              {/* 4 dòng thông tin chuyển khoản kèm nút Copy 1 chạm từng dòng */}
              <div className="space-y-2 rounded-2xl border-2 bg-muted/25 p-3">
                {[
                  {
                    key: "bank",
                    label: "Ngân hàng",
                    value: paymentAccount.bankName,
                    sub: `Chủ TK: ${paymentAccount.accountName}`,
                    copyValue: paymentAccount.bankName,
                  },
                  {
                    key: "account",
                    label: "Số tài khoản",
                    value: paymentAccount.accountNo,
                    copyValue: paymentAccount.accountNo,
                    mono: true,
                  },
                  {
                    key: "amount",
                    label: "Số tiền",
                    value: formatVND(order.amount),
                    copyValue: String(order.amount),
                    highlight: "emerald",
                  },
                  {
                    key: "code",
                    label: "Nội dung chuyển khoản",
                    value: order.transfer_code,
                    sub: "Giữ nguyên chính xác nội dung này để kích hoạt nhanh nhất",
                    copyValue: order.transfer_code,
                    mono: true,
                    highlight: "pink",
                  },
                ].map((row) => (
                  <div
                    key={row.key}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2",
                      row.highlight === "pink" &&
                        "border-pink-300 bg-pink-50/70 dark:border-pink-800 dark:bg-pink-950/30"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-muted-foreground">
                        {row.label}
                      </p>
                      <p
                        className={cn(
                          "truncate text-sm font-black",
                          row.mono && "font-mono tracking-wide",
                          row.highlight === "emerald" &&
                            "text-emerald-600 dark:text-emerald-400 tabular-nums",
                          row.highlight === "pink" &&
                            "text-pink-600 dark:text-pink-400"
                        )}
                      >
                        {row.value}
                      </p>
                      {row.sub && (
                        <p className="text-[10px] font-bold text-muted-foreground leading-snug">
                          {row.sub}
                        </p>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => void handleCopyField(row.key, row.copyValue)}
                      className="shrink-0"
                    >
                      {copiedField === row.key ? (
                        <>
                          <Check className="size-3 text-emerald-600" />
                          Đã copy
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================== */}
          {/* BƯỚC 3: ĐANG XÁC NHẬN GIAO DỊCH                             */}
          {/* ========================================================== */}
          {step === "waiting" && order && (
            <div className="flex flex-col items-center gap-3.5 py-4 text-center">
              <div className="relative">
                <TingViMascot className="size-20" animated />
                <span className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm ring-2 ring-card">
                  <Clock className="size-4" />
                </span>
              </div>

              <div className="space-y-1 max-w-sm">
                <h3 className="text-base sm:text-lg font-black text-foreground">
                  Đang xác nhận giao dịch
                </h3>
                <p className="text-xs sm:text-sm font-semibold leading-relaxed text-muted-foreground">
                  TingVí đã nhận được thông báo của bạn và sẽ kích hoạt{" "}
                  <strong className="text-foreground">{order.plan_name}</strong>{" "}
                  ngay khi nhận được chuyển khoản (thường trong vài phút).
                </p>
              </div>

              <div className="w-full rounded-2xl border-2 bg-muted/25 p-3 text-xs space-y-1.5 text-left">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-muted-foreground">
                    Mã giao dịch:
                  </span>
                  <span className="font-mono font-black text-pink-600 dark:text-pink-400">
                    {order.transfer_code}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-muted-foreground">
                    Số tiền:
                  </span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatVND(order.amount)}
                  </span>
                </div>
              </div>

              {statusNote && (
                <Alert className="rounded-2xl border-2 border-amber-200 bg-amber-50/70 text-left text-amber-900 dark:border-amber-900 dark:bg-amber-950/35 dark:text-amber-200">
                  <Clock className="size-4 text-amber-600" />
                  <AlertDescription className="text-xs font-bold">
                    {statusNote}
                  </AlertDescription>
                </Alert>
              )}

              <button
                type="button"
                onClick={() => setStep("qr")}
                className="text-xs font-extrabold text-primary hover:underline cursor-pointer"
              >
                Xem lại mã VietQR &amp; thông tin chuyển khoản
              </button>
            </div>
          )}

          {/* ========================================================== */}
          {/* BƯỚC 4: KÍCH HOẠT THÀNH CÔNG                                */}
          {/* ========================================================== */}
          {step === "activated" && (
            <div className="flex flex-col items-center gap-3.5 py-5 text-center">
              <TingViMascot variant="king" className="size-24" animated />
              <ProCrownBadge size="sm" label="TINGVÍ PRO ĐÃ KÍCH HOẠT" />
              <h3 className="text-xl font-black text-foreground">
                Chúc mừng bạn lên TingVí Pro!
              </h3>
              <p className="max-w-sm text-xs sm:text-sm font-semibold text-muted-foreground leading-relaxed">
                Toàn bộ 5 đặc quyền cao cấp đã được mở khóa trên tài khoản của bạn. Chúc bạn quản lý ví thật nhàn và an toàn!
              </p>
            </div>
          )}
        </div>

        {/* Thanh hành động chính cố định ở đáy Bottom Sheet */}
        <div className="sticky bottom-0 z-10 flex gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
          {step === "plans" && (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={loadingAction !== null}
                onClick={() => onOpenChange(false)}
              >
                Để sau
              </Button>
              <Button
                type="button"
                variant="accent"
                size="lg"
                disabled={loadingAction !== null}
                onClick={() => void handleCreateOrder()}
                className="flex-1"
              >
                {loadingAction === "create" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <QrCode className="size-4" />
                )}
                Thanh toán bằng VietQR ({selectedPlan === "pro_year" ? "10.000đ" : "5.000đ"})
              </Button>
            </>
          )}

          {step === "qr" && (
            <Button
              type="button"
              size="lg"
              disabled={loadingAction !== null}
              onClick={() => void handleConfirmTransferred()}
              className="w-full"
            >
              {loadingAction === "confirm" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              Tôi đã chuyển khoản xong
            </Button>
          )}

          {step === "waiting" && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Đóng
              </Button>
              <Button
                type="button"
                size="lg"
                disabled={loadingAction !== null}
                onClick={() => void handleRecheckStatus()}
                className="flex-1"
              >
                {loadingAction === "check" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                Kiểm tra lại trạng thái
              </Button>
            </>
          )}

          {step === "activated" && (
            <Button
              type="button"
              size="lg"
              onClick={() => onOpenChange(false)}
              className="w-full"
            >
              <Sparkles className="size-4" />
              Bắt đầu dùng TingVí Pro ngay!
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
