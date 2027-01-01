"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  FINANCIAL_GOAL_CONFIGS,
  FINANCIAL_GOAL_LIST,
  PERSONA_CONFIGS,
  USER_PERSONA_LIST,
} from "@/src/lib/persona-config";
import {
  clearPendingReferralCode,
  readPendingReferralCode,
} from "@/src/lib/referral";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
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
import type { FinancialGoal, UserPersona } from "@/types/database";

export function getOnboardingStorageKey(userId: string): string {
  return `tingvi_onboarding_done_${userId}`;
}

const BALANCE_CHIPS = [
  { label: "500k", value: "500000" },
  { label: "1tr", value: "1000000" },
  { label: "3tr", value: "3000000" },
];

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
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [persona, setPersona] = React.useState<UserPersona>("student");
  const [goal, setGoal] = React.useState<FinancialGoal>("control_spending");
  const [balanceInput, setBalanceInput] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setStep(1);
      setErrorMessage(null);
      setBalanceInput("");
    }
  }, [open]);

  function markLocalDone() {
    try {
      window.localStorage.setItem(getOnboardingStorageKey(userId), "true");
    } catch {
      // Bỏ qua nếu bị chặn
    }
  }

  async function handleSkip() {
    if (submitting) return;
    setSubmitting(true);
    markLocalDone();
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

  function handleSelectPersona(nextPersona: UserPersona) {
    setPersona(nextPersona);
    setErrorMessage(null);
    playCoinTing();
    setStep(2);
  }

  function handleSelectGoal(nextGoal: FinancialGoal) {
    setGoal(nextGoal);
    setErrorMessage(null);
    playCoinTing();
    setStep(3);
  }

  async function handleFinish(overrideBalance?: number) {
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);

    const parsedBalance =
      overrideBalance !== undefined
        ? Math.max(0, Math.round(overrideBalance))
        : Math.max(0, Math.round(Number(balanceInput || "0")));
    const refCode = readPendingReferralCode();
    const personaCfg = PERSONA_CONFIGS[persona];

    try {
      const res = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_persona: persona,
          financial_goal: goal,
          cycle_type: personaCfg.defaultCycleType,
          initial_balance: Number.isFinite(parsedBalance) ? parsedBalance : 0,
          referral_code: refCode,
          replace_pins: true,
          skipped: false,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(
          json.error || "Chưa lưu được thiết lập. Bạn thử lại nhé!"
        );
        return;
      }

      markLocalDone();
      playPiggyComplete();
      triggerSparkleBurst();

      const nextPrefs = {
        userPersona: persona,
        financialGoal: goal,
        budgetMode: "wallet_dynamic" as const,
        cycleType: personaCfg.defaultCycleType,
        cycleStartDay: personaCfg.defaultCycleStartDay,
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
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Bạn thử bấm lại nhé!");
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
        className="max-h-[90dvh] flex flex-col p-0 overflow-hidden md:max-w-md"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Bắt đầu nhanh với TingVí</DialogTitle>
          <DialogDescription>
            3 chạm thiết lập nhóm đối tượng, mục tiêu và số tiền hiện có trong ví.
          </DialogDescription>
        </DialogHeader>

        {/* Header thanh tiến độ 3 bước + nút Bỏ qua */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <div className="flex flex-1 items-center gap-1.5">
            {([1, 2, 3] as const).map((s) => (
              <div
                key={s}
                className={cn(
                  "h-2 flex-1 rounded-full transition-all duration-300",
                  s <= step
                    ? "bg-gradient-to-r from-emerald-400 to-emerald-500"
                    : "bg-muted"
                )}
              />
            ))}
            <span className="ml-1 text-xs font-black text-muted-foreground tabular-nums">
              {step}/3
            </span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSkip()}
            className="rounded-full px-2.5 py-1 text-xs font-extrabold text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer disabled:opacity-50"
          >
            Bỏ qua
          </button>
        </div>

        {/* Thân cuộn mượt trên mọi điện thoại */}
        <div className="flex-1 overflow-y-auto overscroll-y-contain px-5 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
          {errorMessage && (
            <Alert variant="destructive" className="mb-3 rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* BƯỚC 1: BẠN THUỘC NHÓM NÀO? */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] dark:border-emerald-800 dark:bg-emerald-950/60">
                  <TingViMascot variant="happy" animated className="size-12" />
                </div>
                <div>
                  <h2 className="text-lg font-black tracking-tight text-foreground">
                    Bạn thuộc nhóm nào?
                  </h2>
                  <p className="text-xs font-bold text-muted-foreground">
                    Chạm 1 thẻ — TingVí tự xếp sẵn nút ghi nhanh hợp bạn
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {USER_PERSONA_LIST.map((key) => {
                  const cfg = PERSONA_CONFIGS[key];
                  const selected = persona === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectPersona(key)}
                      className={cn(
                        "flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-b-4 px-3.5 py-3 text-left transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
                        selected
                          ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] dark:bg-emerald-950/50"
                          : "border-border border-b-[#DCD3C4] bg-card hover:bg-muted/40 dark:border-b-[#151A24]"
                      )}
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-background/90 text-2xl shadow-xs">
                        {cfg.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black text-foreground">
                          {cfg.label}
                        </p>
                        <p className="text-xs font-semibold text-muted-foreground">
                          {cfg.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* BƯỚC 2: MỤC TIÊU LỚN NHẤT */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  aria-label="Quay lại bước 1"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <ArrowLeft className="size-4" />
                </button>
                <div>
                  <h2 className="text-lg font-black tracking-tight text-foreground">
                    Mục tiêu lớn nhất khi dùng TingVí?
                  </h2>
                  <p className="text-xs font-bold text-muted-foreground">
                    Trang chủ sẽ tự biến hình theo mục tiêu bạn chọn
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {FINANCIAL_GOAL_LIST.map((key) => {
                  const cfg = FINANCIAL_GOAL_CONFIGS[key];
                  const selected = goal === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectGoal(key)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-2xl border-2 border-b-4 px-3.5 py-3 text-left transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
                        selected
                          ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] dark:bg-emerald-950/50"
                          : "border-border border-b-[#DCD3C4] bg-card hover:bg-muted/40 dark:border-b-[#151A24]"
                      )}
                    >
                      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl bg-background/90 text-xl shadow-xs">
                        {cfg.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black text-foreground">
                          {cfg.label}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold leading-snug text-muted-foreground">
                          {cfg.benefit}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* BƯỚC 3: SỐ TIỀN HIỆN CÓ TRONG VÍ */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep(2)}
                  aria-label="Quay lại bước 2"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <ArrowLeft className="size-4" />
                </button>
                <div>
                  <h2 className="text-lg font-black tracking-tight text-foreground">
                    Trong ví/tài khoản đang có bao nhiêu?
                  </h2>
                  <p className="text-xs font-bold text-muted-foreground">
                    Tính ngay hạn mức hôm nay theo tiền thực có
                  </p>
                </div>
              </div>

              <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-[#E8FBF3]/70 via-card to-[#FEF3C7]/45 p-4 space-y-3 dark:border-emerald-900/70 dark:from-emerald-950/40 dark:via-card dark:to-amber-950/20">
                <MoneyInput
                  id="onboarding-initial-balance"
                  autoComplete="off"
                  value={balanceInput}
                  onValueChange={setBalanceInput}
                  placeholder="VD: 1.500.000"
                  className="h-13 text-center text-xl font-black tabular-nums"
                />

                <div className="grid grid-cols-3 gap-2">
                  {BALANCE_CHIPS.map((chip) => {
                    const active = balanceInput === chip.value;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setBalanceInput(chip.value)}
                        className={cn(
                          "min-h-10 rounded-2xl border-2 border-b-3 px-2.5 py-1.5 text-xs font-black transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                          active
                            ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                            : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/50 dark:border-b-[#151A24]"
                        )}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border-2 border-border bg-muted/35 px-3.5 py-2.5 text-xs font-bold text-muted-foreground">
                <span>
                  {PERSONA_CONFIGS[persona].emoji}{" "}
                  {PERSONA_CONFIGS[persona].shortLabel} ·{" "}
                  {FINANCIAL_GOAL_CONFIGS[goal].shortLabel}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-black">
                  <Check className="size-3.5" />
                  4 nút ghi sẵn
                </span>
              </div>

              <div className="space-y-2">
                <Button
                  type="button"
                  size="lg"
                  disabled={submitting}
                  onClick={() => void handleFinish()}
                  className="w-full text-base"
                >
                  {submitting ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <Sparkles className="size-5" />
                  )}
                  <span>Bắt đầu ngay</span>
                </Button>

                <Button
                  type="button"
                  size="default"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void handleFinish(0)}
                  className="w-full border-emerald-200 bg-card text-xs sm:text-sm font-extrabold text-foreground hover:bg-muted/60 dark:border-emerald-900/70"
                >
                  Bỏ qua (ghi từ 0đ — chỉnh sau 3 giây)
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
