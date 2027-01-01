"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Crown,
  Gift,
  Loader2,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { getProPaymentConfig } from "@/src/lib/payment-config";
import {
  DEFAULT_PRO_PLAN_TYPE,
  PRO_VIP_PLAN_LIST,
  PRO_VIP_PLANS,
} from "@/src/lib/pro-plans";
import type { ProFeatureKey, ProOrderDTO } from "@/src/lib/subscription";
import type { ProPlanType } from "@/types/database";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProCelebrationOverlay } from "./pro-celebration-overlay";
import {
  ProCheckoutPanel,
  type PaymentAccountDisplay,
} from "./pro-checkout-panel";
import { ProMemberCard } from "./pro-member-card";

const FEATURE_PITCH: Record<ProFeatureKey, string> = {
  calendar_sync: "Đồng bộ toàn bộ lịch hóa đơn vào iPhone & Android trong 1 chạm!",
  recap_csv: "Lưu thẻ ảnh Tổng kết tháng VIP và xuất bảng báo cáo Excel đầy đủ!",
  sinking_quick_add: "Gom dần khoản dài kỳ & mở khóa toàn bộ công cụ siêu nhanh!",
  unlimited_groups: "Tạo không giới hạn Nhóm chung chia tiền cùng bạn bè!",
  pro_badge: "Mở khóa toàn bộ sức mạnh nuôi Bé Ví & quản lý tiền nhàn tênh!",
};

interface ProUpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  highlightFeature?: ProFeatureKey | null;
  isPro: boolean;
  isAdmin: boolean;
  proExpiresAt: string | null;
  onRefreshProStatus: () => Promise<{
    isPro: boolean;
    proExpiresAt: string | null;
  }>;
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
  const defaultAccount = React.useMemo<PaymentAccountDisplay>(() => {
    const cfg = getProPaymentConfig();
    return {
      bankId: cfg.BANK_ID,
      bankName: cfg.BANK_NAME,
      accountNo: cfg.ACCOUNT_NO,
      accountName: cfg.ACCOUNT_NAME,
    };
  }, []);

  const [selectedPlan, setSelectedPlan] = React.useState<ProPlanType>(
    DEFAULT_PRO_PLAN_TYPE
  );
  const [activeOrder, setActiveOrder] = React.useState<ProOrderDTO | null>(null);
  const [paymentAccount, setPaymentAccount] =
    React.useState<PaymentAccountDisplay>(defaultAccount);
  const [creating, setCreating] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [celebrationOpen, setCelebrationOpen] = React.useState(false);
  const [celebrationExpiry, setCelebrationExpiry] = React.useState<
    string | null
  >(null);

  React.useEffect(() => {
    if (open) {
      setSelectedPlan(DEFAULT_PRO_PLAN_TYPE);
      setActiveOrder(null);
      setErrorMessage(null);
    }
  }, [open]);

  async function handleQuickUpgrade() {
    setErrorMessage(null);
    setCreating(true);
    try {
      const res = await fetch("/api/pro/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_type: selectedPlan }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.order) {
        setErrorMessage(json.error || "Chưa tạo được mã thanh toán lúc này.");
        return;
      }
      if (json.paymentAccount) {
        setPaymentAccount(json.paymentAccount as PaymentAccountDisplay);
      }
      setActiveOrder(json.order as ProOrderDTO);
      playCoinTing();
    } catch {
      setErrorMessage("Lỗi kết nối mạng. Bạn thử lại nhé!");
    } finally {
      setCreating(false);
    }
  }

  const currentPlan = PRO_VIP_PLANS[selectedPlan];
  const pitch =
    (highlightFeature && FEATURE_PITCH[highlightFeature]) ||
    FEATURE_PITCH.pro_badge;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-black">
                <span className="flex size-8 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/70 dark:text-amber-300">
                  <Crown className="size-4.5" />
                </span>
                <span>TingVí Pro 👑</span>
              </DialogTitle>
              <DialogDescription className="text-xs font-bold">
                {pitch}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-5">
            {activeOrder ? (
              <ProCheckoutPanel
                order={activeOrder}
                paymentAccount={paymentAccount}
                onBack={() => setActiveOrder(null)}
                onOrderUpdated={setActiveOrder}
                onApproved={async (exp) => {
                  setActiveOrder(null);
                  onOpenChange(false);
                  setCelebrationExpiry(exp);
                  setCelebrationOpen(true);
                  await onRefreshProStatus();
                }}
              />
            ) : isPro ? (
              <div className="space-y-3">
                <ProMemberCard
                  proExpiresAt={proExpiresAt}
                  isAdmin={isAdmin}
                />
                <Link
                  href="/pro"
                  onClick={() => onOpenChange(false)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-amber-300 bg-[#FEF3C7]/80 px-4 text-sm font-black text-amber-950 hover:bg-[#FEF3C7] dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
                >
                  <Sparkles className="size-4 text-amber-500" />
                  <span>Mở trang quản lý TingVí Pro</span>
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            ) : (
              <>
                {/* Mini Hero Bé Ví VIP */}
                <div className="flex items-center gap-3 rounded-3xl border-2 border-amber-200 bg-gradient-to-r from-[#FEF3C7]/80 via-card to-[#E8FBF3]/70 p-3 dark:border-amber-800/80 dark:from-amber-950/40 dark:to-emerald-950/30">
                  <TingViMascot
                    variant="happy"
                    equipped={{ hat: "hat_crown", accessory: "acc_wings" }}
                    animated
                    className="size-16 shrink-0"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-black text-foreground">
                      x2 Xu mỗi ngày · Không giới hạn Ví &amp; Ống heo
                    </p>
                    <p className="text-[11px] font-bold text-muted-foreground">
                      Mở khóa Vương miện Hoàng gia, tặng 2 khiên/tháng &amp; đồng bộ lịch 1 chạm
                    </p>
                  </div>
                </div>

                {errorMessage && (
                  <Alert variant="destructive" className="rounded-2xl border-2">
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs font-bold">
                      {errorMessage}
                    </AlertDescription>
                  </Alert>
                )}

                {/* 3 gói chọn nhanh */}
                <div className="space-y-2">
                  {PRO_VIP_PLAN_LIST.map((plan) => {
                    const active = selectedPlan === plan.type;
                    const isYearly = plan.type === "yearly";
                    return (
                      <button
                        key={plan.type}
                        type="button"
                        onClick={() => setSelectedPlan(plan.type)}
                        className={cn(
                          "relative flex w-full items-center justify-between gap-2.5 rounded-2xl border-2 border-b-4 px-3.5 py-3 text-left transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                          active
                            ? "border-amber-500 border-b-amber-600 bg-[#FEF3C7]/65 dark:bg-amber-950/45"
                            : "border-border border-b-[#DCD3C4] bg-card hover:bg-muted/35 dark:border-b-[#151A28]"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={cn(
                              "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                              active
                                ? "border-amber-500 bg-amber-500 text-white"
                                : "border-border"
                            )}
                          >
                            {active && (
                              <Check className="size-3 stroke-[3]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-black text-foreground">
                                {plan.name}
                              </span>
                              {(plan.badge || isYearly) && (
                                <span className="rounded-full bg-gradient-to-r from-amber-400 to-rose-500 px-2 py-0 text-[10px] font-black text-white">
                                  {plan.badge}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] font-bold text-muted-foreground">
                              {plan.tagline}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="text-base font-black text-foreground tabular-nums">
                            {formatVND(plan.price)}
                          </p>
                          {plan.originalPrice && (
                            <p className="text-[10px] font-bold text-muted-foreground line-through tabular-nums">
                              {formatVND(plan.originalPrice)}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  size="lg"
                  disabled={creating}
                  onClick={() => void handleQuickUpgrade()}
                  className="w-full border-amber-500 border-b-emerald-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 hover:brightness-105 text-base font-black"
                >
                  {creating ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <Crown className="size-5" />
                  )}
                  <span>Nâng cấp ngay · {formatVND(currentPlan.price)}</span>
                </Button>

                <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                  <Link
                    href="/pro"
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-1 font-extrabold text-primary hover:underline"
                  >
                    <Gift className="size-3.5 text-rose-500" />
                    <span>Nhập mã ưu đãi &amp; xem so sánh chi tiết →</span>
                  </Link>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ProCelebrationOverlay
        open={celebrationOpen}
        proExpiresAt={celebrationExpiry ?? proExpiresAt}
        onExplore={() => setCelebrationOpen(false)}
      />
    </>
  );
}
