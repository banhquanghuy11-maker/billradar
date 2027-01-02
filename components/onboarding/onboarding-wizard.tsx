"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import { invalidateClientCache } from "@/src/lib/client-cache";
import { getCycleWindow } from "@/src/lib/finance-forecast";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  estimateDailyBudgetPreview,
  getOnboardingStorageKey,
  markOnboardingCompletedLocal,
  WELCOME_BUDGET_PRESETS,
} from "@/src/lib/quick-onboarding";
import {
  clearPendingReferralCode,
  readPendingReferralCode,
} from "@/src/lib/referral";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { notifyCoinReward } from "@/components/mascot/mascot-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyInput } from "@/components/ui/money-input";

export { getOnboardingStorageKey };

interface OnboardingWizardProps {
  userId: string;
  initialDisplayName?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted?: () => void;
}

export function OnboardingWizard({
  userId,
  open,
  onOpenChange,
  onCompleted,
}: OnboardingWizardProps) {
  const { updatePrefs } = useUserPrefs();
  const [budgetInput, setBudgetInput] = React.useState<string>("5000000");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setErrorMessage(null);
      setBudgetInput("5000000");
    }
  }, [open]);

  const remainingDays = React.useMemo(
    () => getCycleWindow("monthly", 1).remainingDays,
    []
  );

  const parsedAmount = Math.max(0, Math.round(Number(budgetInput || "0")));
  const dailyPreview = React.useMemo(
    () => estimateDailyBudgetPreview(parsedAmount, remainingDays),
    [parsedAmount, remainingDays]
  );

  async function handleSkip() {
    if (submitting) return;
    setSubmitting(true);
    markOnboardingCompletedLocal(userId);
    try {
      const refCode = readPendingReferralCode();
      const res = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipped: true, referral_code: refCode }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        if (json.referral_claim?.claimed) {
          clearPendingReferralCode();
          notifyCoinReward({
            granted: json.referral_claim.rewardCoins || 20,
            ting_coins: json.ting_coins,
            label: `+${json.referral_claim.rewardCoins || 20} Điểm Ting quà mời bạn bè!`,
          });
        }
      }
    } catch {
      // Không chặn thao tác bỏ qua
    } finally {
      setSubmitting(false);
      onOpenChange(false);
      onCompleted?.();
    }
  }

  async function handleStart() {
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);

    const safeAmount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
    const refCode = readPendingReferralCode();

    try {
      const res = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_persona: "worker",
          financial_goal: "control_spending",
          cycle_type: "monthly",
          initial_balance: safeAmount,
          monthly_budget_limit: safeAmount,
          referral_code: refCode,
          replace_pins: false,
          skipped: false,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(
          toFriendlyErrorMessage(
            json?.error ?? { status: res.status },
            "Chưa lưu được thiết lập ban đầu. Bạn thử lại nhé."
          )
        );
        return;
      }

      markOnboardingCompletedLocal(userId);
      invalidateClientCache("tingvi:");
      playPiggyComplete();
      triggerSparkleBurst();

      const nextPrefs = {
        financialGoal: "control_spending" as const,
        budgetMode: "wallet_dynamic" as const,
        cycleType: "monthly" as const,
        cycleStartDay: 1,
        ...(safeAmount > 0 ? { monthlyBudgetLimit: safeAmount } : {}),
      };
      updatePrefs(nextPrefs);
      window.dispatchEvent(
        new CustomEvent("tingvi:prefs-updated", { detail: nextPrefs })
      );
      window.dispatchEvent(new CustomEvent("tingvi:pins-updated"));
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));

      if (json.referral_claim?.claimed) {
        clearPendingReferralCode();
        notifyCoinReward({
          granted: json.referral_claim.rewardCoins || 20,
          ting_coins: json.ting_coins,
          label: `+${json.referral_claim.rewardCoins || 20} Điểm Ting quà mời bạn bè!`,
        });
      }

      onOpenChange(false);
      onCompleted?.();
    } catch (err) {
      setErrorMessage(
        toFriendlyErrorMessage(
          err,
          "Lỗi kết nối máy chủ. Bạn thử bấm lại nhé."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !submitting) {
          void handleSkip();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col overflow-hidden p-0 md:max-w-[420px] md:p-0"
      >
        <div className="flex-1 overflow-y-auto overscroll-y-contain px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pt-6">
          <div className="space-y-4">
            {/* Đầu modal: Icon ví gọn + Tiêu đề + 1 câu giá trị & tạo niềm tin */}
            <DialogHeader className="space-y-2 text-left">
              <div className="flex items-center gap-2.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300">
                  <Wallet className="size-5" strokeWidth={1.9} />
                </span>
                <DialogTitle className="text-lg font-extrabold tracking-tight text-foreground">
                  Chào mừng đến TingVí
                </DialogTitle>
              </div>
              <DialogDescription className="text-[13px] font-medium leading-relaxed text-muted-foreground">
                Ghi chi tiêu trong 3 giây để biết mỗi ngày được tiêu bao nhiêu.
                Không liên kết ngân hàng, không giữ tiền thật.
              </DialogDescription>
            </DialogHeader>

            {errorMessage && (
              <Alert variant="destructive" className="rounded-xl border py-2.5">
                <AlertCircle className="size-4" strokeWidth={1.9} />
                <AlertDescription className="text-xs font-semibold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {/* Khối nhập nhanh ngân sách dự kiến tháng này */}
            <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/30 p-3.5">
              <label
                htmlFor="onboarding-planned-budget"
                className="block text-[13px] font-bold text-foreground"
              >
                Tháng này bạn dự định tiêu khoảng bao nhiêu?
              </label>

              <MoneyInput
                id="onboarding-planned-budget"
                autoComplete="off"
                value={budgetInput}
                onValueChange={(v) => {
                  setBudgetInput(v);
                  setErrorMessage(null);
                }}
                placeholder="VD: 5.000.000"
                className="h-12 rounded-xl border bg-card text-center text-lg font-extrabold tabular-nums"
              />

              {/* 4 chip chọn nhanh: 3 triệu, 5 triệu, 8 triệu, 10 triệu */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {WELCOME_BUDGET_PRESETS.map((preset) => {
                  const active = parsedAmount === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        playCoinTing();
                        setBudgetInput(String(preset.value));
                        setErrorMessage(null);
                      }}
                      className={cn(
                        "min-h-9 rounded-xl border px-2 py-1.5 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap",
                        active
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                          : "border-border bg-card text-foreground hover:border-emerald-400/70 hover:bg-muted/50"
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Xem trước ngay con số "Hôm nay được tiêu" */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-3 py-2 text-xs dark:border-emerald-500/20 dark:bg-emerald-950/40">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900 dark:text-emerald-200">
                  <ShieldCheck
                    className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    strokeWidth={2}
                  />
                  <span>Hôm nay dự kiến được tiêu</span>
                </span>
                <strong className="shrink-0 font-extrabold text-emerald-700 tabular-nums dark:text-emerald-300">
                  {dailyPreview > 0 ? formatVND(dailyPreview) : "Tự nhập sau"}
                </strong>
              </div>
            </div>

            {/* Nút hành động chính & nút phụ Bỏ qua */}
            <div className="space-y-2 pt-0.5">
              <Button
                type="button"
                size="lg"
                disabled={submitting}
                onClick={() => void handleStart()}
                className="h-11 w-full rounded-xl text-sm font-bold"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <span>Bắt đầu ngay</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSkip()}
                className="w-full py-2 text-center text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50 cursor-pointer"
              >
                Bỏ qua, tự xem sau
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
