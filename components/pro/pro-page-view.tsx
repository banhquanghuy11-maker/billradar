"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Crown,
  Gift,
  History,
  Loader2,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { getProPaymentConfig } from "@/src/lib/payment-config";
import {
  PRO_VIP_PLAN_LIST,
  PRO_VIP_PLANS,
} from "@/src/lib/pro-plans";
import {
  calculateVoucherDiscount,
  type ProVoucherRecord,
} from "@/src/lib/pro-voucher";
import {
  PRO_ORDER_STATUS_LABELS,
  type ProOrderDTO,
} from "@/src/lib/subscription";
import type { ProPlanType } from "@/types/database";
import { ChibiAvatar } from "@/components/avatar/chibi-avatar";
import { DEFAULT_CHIBI_AVATAR_CONFIG } from "@/src/lib/chibi-avatar-config";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { useProTour } from "@/components/tour/pro-tour-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ProCelebrationOverlay } from "./pro-celebration-overlay";
import {
  ProCheckoutPanel,
  type PaymentAccountDisplay,
} from "./pro-checkout-panel";
import { ProMemberCard } from "./pro-member-card";

function formatVnDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getOrderBadgeStyle(status: ProOrderDTO["status"]) {
  if (status === "approved") {
    return "bg-[#E8FBF3] text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300";
  }
  if (status === "rejected") {
    return "bg-[#FFE4EC] text-rose-700 dark:bg-rose-950/70 dark:text-rose-300";
  }
  return "bg-[#FEF3C7] text-amber-800 dark:bg-amber-950/70 dark:text-amber-300";
}

const PRO_FEATURES = [
  {
    icon: "📊",
    title: "Xuất Excel không giới hạn",
    description: "Xuất Excel chi tiêu chi tiết, mở trực tiếp ngay.",
  },
  {
    icon: "👛",
    title: "Không giới hạn Ví",
    description:
      "Bản thường tối đa 3 Ví; quản lý Trả góp và Vay & Nợ cùng chỗ.",
  },
  {
    icon: "👕",
    title: "Mở sẵn Tủ đồ VIP",
    description: "Kính râm ngầu, kiểu tóc đặc biệt và màu nền VIP.",
  },
  {
    icon: "✨",
    title: "x2 Điểm Ting mỗi ngày",
    description: "Tích điểm nhanh hơn để đổi Pro, Excel và quà thật.",
  },
  {
    icon: "🛡️",
    title: "Tặng 2 Khiên giữ chuỗi mỗi tháng",
    description: "Lỡ quên ghi vài hôm vẫn có thể giữ chuỗi.",
  },
  {
    icon: "📅",
    title: "Bản tin Chủ Nhật khung VIP",
    description: "Kèm tính năng đồng bộ Lịch tự động.",
  },
] as const;

function ProBenefits() {
  return (
    <section aria-label="Quyền lợi TingVí Pro" className="space-y-2.5">
      <h2 className="text-sm font-black text-foreground">
        Có gì trong TingVí Pro?
      </h2>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PRO_FEATURES.map((feature) => (
          <div
            key={feature.title}
            className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-lg">
              {feature.icon}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-black leading-snug text-foreground">
                {feature.title}
              </p>
              <p className="mt-1 text-[11px] font-semibold leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

interface AppliedVoucherState {
  voucher: Pick<
    ProVoucherRecord,
    "id" | "code" | "discount_type" | "discount_value"
  >;
}

interface ProPageViewProps {
  initialDisplayName?: string | null;
}

export function ProPageView({ initialDisplayName }: ProPageViewProps) {
  const router = useRouter();
  const { isPro, isAdmin, proExpiresAt, refreshProStatus } = usePro();
  const { startTour, markCurrentProWelcomeSeen } = useProTour();
  const { openDirectRewards } = useMascot();

  const defaultAccount = React.useMemo<PaymentAccountDisplay>(() => {
    const cfg = getProPaymentConfig();
    return {
      bankId: cfg.BANK_ID,
      bankName: cfg.BANK_NAME,
      accountNo: cfg.ACCOUNT_NO,
      accountName: cfg.ACCOUNT_NAME,
    };
  }, []);

  const [loading, setLoading] = React.useState(true);
  const [orders, setOrders] = React.useState<ProOrderDTO[]>([]);
  const [paymentAccount, setPaymentAccount] =
    React.useState<PaymentAccountDisplay>(defaultAccount);

  // Chế độ hiển thị: nếu đã là Pro mặc định hiện Thẻ thành viên VIP + lịch sử, bấm Gia hạn mới mở chọn gói
  const [showUpgradePlans, setShowUpgradePlans] = React.useState(!isPro);
  const [selectedPlan, setSelectedPlan] =
    React.useState<ProPlanType>("lifetime");

  // Mã ưu đãi
  const [voucherBoxOpen, setVoucherBoxOpen] = React.useState(false);
  const [voucherInput, setVoucherInput] = React.useState("");
  const [validatingVoucher, setValidatingVoucher] = React.useState(false);
  const [voucherError, setVoucherError] = React.useState<string | null>(null);
  const [appliedVoucher, setAppliedVoucher] =
    React.useState<AppliedVoucherState | null>(null);

  // Thanh toán & Ăn mừng
  const [creatingOrder, setCreatingOrder] = React.useState(false);
  const [redeemingFree, setRedeemingFree] = React.useState(false);
  const [activeOrder, setActiveOrder] = React.useState<ProOrderDTO | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [celebrationOpen, setCelebrationOpen] = React.useState(false);
  const [celebrationExpiry, setCelebrationExpiry] = React.useState<
    string | null
  >(null);
  const [celebrationSubtitle, setCelebrationSubtitle] = React.useState<
    string | null
  >(null);

  const fetchProData = React.useCallback(async () => {
    try {
      const res = await fetch("/api/pro/status", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.paymentAccount) {
        setPaymentAccount(json.paymentAccount as PaymentAccountDisplay);
      }
      if (Array.isArray(json.orders)) {
        setOrders(json.orders as ProOrderDTO[]);
      }
    } catch {
      // Bỏ qua lỗi mạng nền
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchProData();
  }, [fetchProData]);

  React.useEffect(() => {
    if (!isPro) {
      setShowUpgradePlans(true);
    }
  }, [isPro]);

  const currentPlan = PRO_VIP_PLANS[selectedPlan];

  const pricing = React.useMemo(() => {
    if (!appliedVoucher) {
      return {
        originalAmount: currentPlan.price,
        discountAmount: 0,
        finalAmount: currentPlan.price,
        isFreeActivation: false,
        freeDays: 0,
        minFloorApplied: false,
        floorNote: null as string | null,
        badgeText: null as string | null,
      };
    }
    const calc = calculateVoucherDiscount(
      currentPlan.price,
      appliedVoucher.voucher
    );
    return {
      originalAmount: calc.originalAmount,
      discountAmount: calc.discountAmount,
      finalAmount: calc.finalAmount,
      isFreeActivation: calc.isFreeActivation,
      freeDays: calc.freeDays,
      minFloorApplied: calc.minFloorApplied,
      floorNote: calc.floorNote,
      badgeText: calc.badgeText,
    };
  }, [currentPlan.price, appliedVoucher]);

  async function handleApplyVoucher(e?: React.FormEvent) {
    e?.preventDefault();
    setVoucherError(null);
    const trimmed = voucherInput.trim().toUpperCase();
    if (!trimmed) {
      setVoucherError("Nhập mã ưu đãi trước nhé!");
      return;
    }

    setValidatingVoucher(true);
    try {
      const res = await fetch("/api/pro/voucher/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: trimmed,
          plan_type: selectedPlan,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.valid || !json.voucher) {
        setVoucherError(json.error || "Mã ưu đãi không hợp lệ.");
        return;
      }

      setAppliedVoucher({ voucher: json.voucher });
      setVoucherInput(json.voucher.code);
      playCoinTing();
    } catch {
      setVoucherError("Lỗi kết nối khi kiểm tra mã ưu đãi.");
    } finally {
      setValidatingVoucher(false);
    }
  }

  function handleClearVoucher() {
    setAppliedVoucher(null);
    setVoucherInput("");
    setVoucherError(null);
  }

  async function handleRedeemFree() {
    if (!appliedVoucher) return;
    setErrorMessage(null);
    setRedeemingFree(true);
    try {
      const res = await fetch("/api/pro/voucher/redeem-free", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: appliedVoucher.voucher.code,
          plan_type: selectedPlan,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Chưa kích hoạt được mã ưu đãi.");
        return;
      }

      const nextExp = (json.pro_expires_at ?? null) as string | null;
      setAppliedVoucher(null);
      setVoucherInput("");
      setCelebrationExpiry(nextExp);
      setCelebrationSubtitle(
        json.added_days
          ? `Đã tặng +${json.added_days} ngày TingVí Pro miễn phí!`
          : null
      );
      markCurrentProWelcomeSeen(nextExp);
      setCelebrationOpen(true);
      await refreshProStatus();
      await fetchProData();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Bạn thử lại nhé!");
    } finally {
      setRedeemingFree(false);
    }
  }

  async function handleStartCheckout() {
    if (pricing.isFreeActivation && appliedVoucher) {
      await handleRedeemFree();
      return;
    }

    setErrorMessage(null);
    setCreatingOrder(true);
    try {
      const res = await fetch("/api/pro/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_type: selectedPlan,
          voucher_code: appliedVoucher?.voucher.code ?? null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.order) {
        setErrorMessage(
          json.error || "Không thể tạo mã thanh toán lúc này."
        );
        return;
      }

      if (json.paymentAccount) {
        setPaymentAccount(json.paymentAccount as PaymentAccountDisplay);
      }
      setActiveOrder(json.order as ProOrderDTO);
      playCoinTing();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Bạn thử lại nhé!");
    } finally {
      setCreatingOrder(false);
    }
  }

  const handleCheckoutApproved = React.useCallback(
    async (newExpiresAt: string | null) => {
      setActiveOrder(null);
      setShowUpgradePlans(false);
      setAppliedVoucher(null);
      setCelebrationSubtitle(null);
      setCelebrationExpiry(newExpiresAt);
      markCurrentProWelcomeSeen(newExpiresAt);
      setCelebrationOpen(true);
      await refreshProStatus();
      await fetchProData();
    },
    [refreshProStatus, fetchProData, markCurrentProWelcomeSeen]
  );

  // ==================== CHẾ ĐỘ THANH TOÁN VIETQR 1 MÀN HÌNH ====================
  if (activeOrder) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <ProCheckoutPanel
          order={activeOrder}
          paymentAccount={paymentAccount}
          onBack={() => {
            setActiveOrder(null);
            void fetchProData();
          }}
          onOrderUpdated={(updated) => {
            setActiveOrder(updated);
            setOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
          }}
          onApproved={(exp) => void handleCheckoutApproved(exp)}
        />

        <ProCelebrationOverlay
          open={celebrationOpen}
          proExpiresAt={celebrationExpiry ?? proExpiresAt}
          customSubtitle={celebrationSubtitle}
          onStartTour={() => {
            setCelebrationOpen(false);
            markCurrentProWelcomeSeen();
            startTour("full_pro");
          }}
          onExplore={() => {
            setCelebrationOpen(false);
            markCurrentProWelcomeSeen();
            router.push("/");
          }}
        />
      </div>
    );
  }

  // ==================== CHẾ ĐỘ THÀNH VIÊN PRO VIP (ĐÃ LÀ PRO) ====================
  if (isPro && !showUpgradePlans) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
            TingVí Pro 👑
          </h1>
          <Button
            type="button"
            size="xs"
            variant="secondary"
            onClick={() => setShowUpgradePlans(true)}
          >
            <Sparkles className="size-3.5" />
            <span>Gia hạn / Đổi gói</span>
          </Button>
        </div>

        <ProMemberCard
          displayName={initialDisplayName}
          proExpiresAt={proExpiresAt}
          isAdmin={isAdmin}
          onRenewClick={() => setShowUpgradePlans(true)}
        />

        <ProBenefits />

        {/* Ô nhập mã ưu đãi tặng ngày ngay cho thành viên Pro */}
        <Card className="border-amber-200/80 dark:border-amber-900/60">
          <CardContent className="p-4 space-y-2.5">
            <button
              type="button"
              onClick={() => setVoucherBoxOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left text-xs sm:text-sm font-black text-foreground cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Gift className="size-4 text-rose-500" />
                <span>Bạn có mã tặng ngày Pro?</span>
              </span>
              <span className="text-xs font-extrabold text-primary">
                {voucherBoxOpen ? "Đóng" : "Nhập mã"}
              </span>
            </button>

            {voucherBoxOpen && (
              <div className="space-y-2 pt-1">
                <form
                  onSubmit={(e) => void handleApplyVoucher(e)}
                  className="flex items-center gap-2"
                >
                  <Input
                    value={voucherInput}
                    onChange={(e) =>
                      setVoucherInput(e.target.value.toUpperCase())
                    }
                    placeholder="Nhập mã (VD: TANTHUPRO)"
                    className="h-10 font-extrabold uppercase tracking-wider"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={validatingVoucher}
                    className="shrink-0"
                  >
                    {validatingVoucher ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      "Áp dụng"
                    )}
                  </Button>
                </form>

                {voucherError && (
                  <p className="text-xs font-bold text-rose-500">
                    {voucherError}
                  </p>
                )}

                {appliedVoucher && pricing.badgeText && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] px-3 py-2 dark:border-emerald-800 dark:bg-emerald-950/50">
                    <span className="text-xs font-black text-emerald-800 dark:text-emerald-200">
                      🎉 {appliedVoucher.voucher.code} · {pricing.badgeText}
                    </span>
                    {pricing.isFreeActivation ? (
                      <Button
                        type="button"
                        size="xs"
                        disabled={redeemingFree}
                        onClick={() => void handleRedeemFree()}
                      >
                        {redeemingFree ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          "Kích hoạt ngay"
                        )}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => setShowUpgradePlans(true)}
                      >
                        Chọn gói áp mã
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Lịch sử đơn Pro gọn gàng */}
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="size-4.5 text-amber-500" />
              <h2 className="text-sm sm:text-base font-black">
                Lịch sử đơn Pro
              </h2>
            </div>

            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full rounded-2xl" />
                <Skeleton className="h-14 w-full rounded-2xl" />
              </div>
            ) : orders.length === 0 ? (
              <p className="py-4 text-center text-xs font-bold text-muted-foreground">
                Chưa có giao dịch mua gói Pro nào.
              </p>
            ) : (
              <div className="space-y-2">
                {orders.map((ord) => {
                  const canResume =
                    ord.status === "pending" ||
                    ord.status === "confirmed_by_user";
                  return (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-border bg-muted/25 px-3 py-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-black text-foreground">
                            {ord.plan_name}
                          </span>
                          {ord.voucher_code && (
                            <span className="rounded-full bg-[#FFE4EC] px-2 py-0.5 text-[10px] font-black text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                              {ord.voucher_code}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-bold text-muted-foreground tabular-nums">
                          {ord.transfer_code} · {formatVnDate(ord.created_at)}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-xs sm:text-sm font-black text-foreground tabular-nums">
                          {formatVND(ord.amount)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-black whitespace-nowrap",
                              getOrderBadgeStyle(ord.status)
                            )}
                          >
                            {PRO_ORDER_STATUS_LABELS[ord.status]}
                          </span>
                          {canResume && (
                            <button
                              type="button"
                              onClick={() => setActiveOrder(ord)}
                              className="text-[11px] font-black text-primary hover:underline cursor-pointer"
                            >
                              Mở QR
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <ProCelebrationOverlay
          open={celebrationOpen}
          proExpiresAt={celebrationExpiry ?? proExpiresAt}
          customSubtitle={celebrationSubtitle}
          onStartTour={() => {
            setCelebrationOpen(false);
            markCurrentProWelcomeSeen();
            startTour("full_pro");
          }}
          onExplore={() => {
            setCelebrationOpen(false);
            markCurrentProWelcomeSeen();
          }}
        />
      </div>
    );
  }

  // ==================== TRANG NÂNG CẤP TINGVÍ PRO VIP ====================
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-[15rem] sm:pb-24">
      {isPro && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowUpgradePlans(false)}
            className="text-xs font-black text-primary hover:underline cursor-pointer"
          >
            ← Về Thẻ thành viên Pro của bạn
          </button>
          <span className="text-[11px] font-bold text-muted-foreground">
            Cộng dồn thêm ngày, không mất ngày cũ
          </span>
        </div>
      )}

      <section className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-card to-emerald-50 p-4 shadow-sm dark:border-amber-900/70 dark:from-amber-950/35 dark:via-card dark:to-emerald-950/30">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white/80 px-2.5 py-1 text-[10px] font-black text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              <Crown className="size-3" />
              TingVí Pro
            </span>
            <h1 className="mt-2 text-xl font-black leading-tight tracking-tight text-foreground sm:text-3xl">
              Mở khóa toàn bộ TingVí —
              <span className="block bg-gradient-to-r from-amber-600 to-emerald-600 bg-clip-text text-transparent dark:from-amber-300 dark:to-emerald-300">
                Rẻ hơn một cốc trà đá.
              </span>
            </h1>
            <p className="mt-2 text-[11px] font-semibold leading-relaxed text-muted-foreground sm:text-sm">
              Xuất Excel · Không giới hạn Ví · Trả góp &amp; Sổ vay nợ · Tủ
              đồ VIP.
            </p>
          </div>
          <div className="flex size-[4.5rem] shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-white/80 p-1 dark:border-amber-800 dark:bg-card/70 sm:size-24">
            <ChibiAvatar
              config={{
                ...DEFAULT_CHIBI_AVATAR_CONFIG,
                hair: "short15",
                glasses: "variant01",
                backgroundColor: "fde68a",
              }}
              isPro
              className="size-full"
            />
          </div>
        </div>
      </section>

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* Gói và giá hiển thị ngay đầu trang */}
      <section className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          {PRO_VIP_PLAN_LIST.map((plan) => {
            const selected = selectedPlan === plan.type;
            const isLifetime = plan.type === "lifetime";
            const planCalc = appliedVoucher
              ? calculateVoucherDiscount(plan.price, appliedVoucher.voucher)
              : null;
            const displayPrice = planCalc ? planCalc.finalAmount : plan.price;

            return (
              <button
                key={plan.type}
                type="button"
                onClick={() => {
                  setSelectedPlan(plan.type);
                  playCoinTing();
                }}
                className={cn(
                  "relative flex min-h-32 flex-col justify-between gap-2 rounded-2xl border-2 border-b-4 p-2.5 pt-4 text-left transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer sm:min-h-36 sm:rounded-3xl sm:p-4 sm:pt-5",
                  selected
                    ? isLifetime
                      ? "border-amber-400 border-b-amber-600 bg-gradient-to-b from-amber-100/80 via-card to-card ring-2 ring-amber-300/40 dark:border-amber-500 dark:from-amber-950/50"
                      : "border-emerald-500 border-b-emerald-600 bg-gradient-to-b from-emerald-50/90 via-card to-card ring-2 ring-emerald-400/30 dark:from-emerald-950/45"
                    : "border-border border-b-[#DCD3C4] bg-card hover:bg-muted/35 dark:border-b-[#151A28]"
                )}
              >
                {isLifetime && (
                  <span
                    className="absolute -top-2 right-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 px-2 py-0.5 text-[8px] font-black text-amber-950 shadow-xs sm:right-2 sm:text-[10px]"
                  >
                    🔥 Đáng mua nhất
                  </span>
                )}

                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-[11px] font-black text-foreground sm:text-sm">
                      {plan.shortLabel}
                    </p>
                    <p className="truncate text-[9px] font-bold text-muted-foreground sm:text-[11px]">
                      {plan.type === "monthly"
                        ? "Gói ngắn hạn"
                        : plan.type === "yearly"
                          ? "Tiết kiệm"
                          : "Không gia hạn"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full border-2 sm:size-6",
                      selected
                        ? isLifetime
                          ? "border-amber-500 bg-amber-500 text-white"
                          : "border-emerald-500 bg-emerald-500 text-white"
                        : "border-border bg-muted/40"
                    )}
                  >
                    {selected && <Check className="size-3 stroke-[3]" />}
                  </span>
                </div>

                <div className="pt-1">
                  <div className="flex flex-wrap items-baseline gap-1">
                    <span className="text-base font-black tracking-tight text-foreground tabular-nums sm:text-2xl">
                      {displayPrice === 0 ? "0đ" : formatVND(displayPrice)}
                    </span>
                    {planCalc && planCalc.discountAmount > 0 ? (
                      <span className="text-[9px] font-bold text-muted-foreground line-through tabular-nums sm:text-xs">
                        {formatVND(plan.price)}
                      </span>
                    ) : plan.originalPrice ? (
                      <span className="text-[9px] font-bold text-muted-foreground line-through tabular-nums sm:text-xs">
                        {formatVND(plan.originalPrice)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <ProBenefits />

      {/* 3. Ô NHẬP MÃ ƯU ĐÃI GỌN GÀNG */}
      <section className="rounded-3xl border-2 border-dashed border-amber-300/90 bg-card p-3.5 dark:border-amber-800/80">
        {!voucherBoxOpen && !appliedVoucher ? (
          <button
            type="button"
            onClick={() => setVoucherBoxOpen(true)}
            className="flex min-h-9 w-full items-center justify-between gap-2 text-left text-xs sm:text-sm font-black text-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span className="text-base leading-none">🎁</span>
              <span>Bạn có mã ưu đãi?</span>
            </span>
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">
              Nhập mã
            </span>
          </button>
        ) : (
          <div className="space-y-2.5">
            {appliedVoucher ? (
              <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-emerald-300 bg-[#E8FBF3] px-3 py-2 dark:border-emerald-800 dark:bg-emerald-950/50">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="size-4.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-emerald-900 dark:text-emerald-100">
                      Mã {appliedVoucher.voucher.code} · {pricing.badgeText}
                    </p>
                    {pricing.floorNote && (
                      <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        {pricing.floorNote}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearVoucher}
                  aria-label="Gỡ mã ưu đãi"
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-white/90 text-slate-600 hover:text-rose-600 cursor-pointer dark:bg-card dark:text-slate-300"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleApplyVoucher(e)}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-amber-500" />
                  <Input
                    value={voucherInput}
                    onChange={(e) =>
                      setVoucherInput(e.target.value.toUpperCase())
                    }
                    placeholder="Nhập mã ưu đãi (VD: TINGVI50)"
                    className="h-10 pl-9 font-extrabold uppercase tracking-wider"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  variant="secondary"
                  disabled={validatingVoucher}
                  className="shrink-0"
                >
                  {validatingVoucher ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Áp dụng"
                  )}
                </Button>
              </form>
            )}

            {voucherError && (
              <p className="text-xs font-bold text-rose-500">{voucherError}</p>
            )}
          </div>
        )}
      </section>

      {/* Nút thanh toán luôn nằm phía trên thanh điều hướng mobile */}
      <div className="fixed inset-x-0 bottom-[calc(4.1rem+env(safe-area-inset-bottom,0px))] z-30 border-t-2 border-amber-200/80 bg-[#FFFBF5]/95 px-3.5 py-3 backdrop-blur-md dark:border-amber-900/60 dark:bg-[#131722]/95 md:sticky md:bottom-3 md:rounded-3xl md:border-2 md:shadow-xl">
        <div className="mx-auto max-w-2xl space-y-1.5">
          <Button
            type="button"
            size="lg"
            disabled={creatingOrder || redeemingFree}
            onClick={() => void handleStartCheckout()}
            className="h-12 w-full border-amber-500 border-b-emerald-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 hover:brightness-105 text-base font-black shadow-md"
          >
            {creatingOrder || redeemingFree ? (
              <Loader2 className="size-5 animate-spin" />
            ) : pricing.isFreeActivation ? (
              <Gift className="size-5" />
            ) : (
              <Crown className="size-5" />
            )}
            <span>
              {pricing.isFreeActivation
                ? "Kích hoạt miễn phí ngay"
                : `Mở TingVí Pro ngay · ${formatVND(pricing.finalAmount)}`}
            </span>
          </Button>
          <p className="text-center text-[10px] font-bold leading-snug text-muted-foreground">
            ⚡ Dùng thử Pro 24h ngay khi bấm “Tôi đã chuyển”.
            <br />
            🔒 Quét VietQR 1 lần · Không liên kết thẻ · Không tự động trừ tiền.
          </p>
          <button
            type="button"
            onClick={openDirectRewards}
            className="mx-auto block text-[10px] font-extrabold text-emerald-700 hover:underline dark:text-emerald-300"
          >
            Chưa muốn mua? Tích Điểm Ting để đổi Pro miễn phí →
          </button>
        </div>
      </div>

      {/* MÀN HÌNH ĂN MỪNG TOÀN MÀN HÌNH */}
      <ProCelebrationOverlay
        open={celebrationOpen}
        proExpiresAt={celebrationExpiry ?? proExpiresAt}
        customSubtitle={celebrationSubtitle}
        onStartTour={() => {
          setCelebrationOpen(false);
          setShowUpgradePlans(false);
          markCurrentProWelcomeSeen();
          startTour("full_pro");
        }}
        onExplore={() => {
          setCelebrationOpen(false);
          setShowUpgradePlans(false);
          markCurrentProWelcomeSeen();
        }}
      />
    </div>
  );
}
