"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Gift,
  Loader2,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { playCoinTing, playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  clearPendingReferralCode,
  readPendingReferralCode,
} from "@/src/lib/referral";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function getOnboardingStorageKey(userId: string): string {
  return `tingvi_onboarding_done_${userId}`;
}

const BUDGET_CHIPS = [
  { label: "3 triệu", value: 3_000_000 },
  { label: "5 triệu", value: 5_000_000 },
  { label: "7 triệu", value: 7_000_000 },
  { label: "10 triệu", value: 10_000_000 },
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
  initialDisplayName,
  open,
  onOpenChange,
  onCompleted,
}: OnboardingWizardProps) {
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = React.useState(
    initialDisplayName?.trim() || ""
  );
  const [budget, setBudget] = React.useState<number>(5_000_000);
  const [customBudgetMode, setCustomBudgetMode] = React.useState(false);
  const [customBudgetInput, setCustomBudgetInput] = React.useState("5000000");
  const [pendingRef, setPendingRef] = React.useState<string | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setStep(1);
      setErrorMessage(null);
      setDisplayName(initialDisplayName?.trim() || "");
      setCustomBudgetMode(false);
      setPendingRef(readPendingReferralCode());
    }
  }, [open, initialDisplayName]);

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
        body: JSON.stringify({
          skipped: true,
          referral_code: refCode,
        }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        if (json.referral_claim?.claimed) {
          clearPendingReferralCode();
          notifyCoinReward({
            granted: json.referral_claim.rewardCoins || 50,
            ting_coins: json.ting_coins,
            label: "+50 Xu quà mời bạn bè!",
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

  function handleStep1Continue() {
    setErrorMessage(null);
    playCoinTing();
    setStep(2);
  }

  function handleStep2Continue() {
    setErrorMessage(null);
    if (customBudgetMode) {
      const parsed = Math.round(Number(customBudgetInput));
      if (!Number.isFinite(parsed) || parsed < 0) {
        setErrorMessage("Nhập số tiền ngân sách hợp lệ nhé!");
        return;
      }
      setBudget(parsed);
    }
    playCoinTing();
    setStep(3);
  }

  async function handleFinishAndEnter() {
    setErrorMessage(null);
    setSubmitting(true);
    const finalBudget = customBudgetMode
      ? Math.max(0, Math.round(Number(customBudgetInput) || budget))
      : budget;
    const trimmedName = displayName.trim();
    const refCode = readPendingReferralCode();

    try {
      const res = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: trimmedName || null,
          monthly_budget_limit: finalBudget,
          referral_code: refCode,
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

      if (trimmedName) {
        window.dispatchEvent(
          new CustomEvent("tingvi:profile-updated", {
            detail: { displayName: trimmedName },
          })
        );
      }

      if (json.referral_claim?.claimed) {
        clearPendingReferralCode();
        notifyCoinReward({
          granted: json.referral_claim.rewardCoins || 50,
          ting_coins: json.ting_coins,
          label: "+50 Xu quà mời bạn bè!",
        });
      }

      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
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
        className="overflow-y-auto overscroll-y-contain p-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] md:max-w-md md:p-6"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Chào mừng tân thủ đến với TingVí</DialogTitle>
          <DialogDescription>
            Thiết lập nhanh tên, ngân sách tháng và nhận quà tân thủ trong 30 giây.
          </DialogDescription>
        </DialogHeader>

        {/* Thanh tiến độ 3 bước tròn xinh + nút Bỏ qua nhỏ góc phải */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-1.5">
            {([1, 2, 3] as const).map((s) => (
              <div
                key={s}
                className={cn(
                  "h-2.5 flex-1 rounded-full transition-all duration-300",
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

        {errorMessage && (
          <Alert variant="destructive" className="rounded-2xl border-2">
            <AlertCircle className="size-4" />
            <AlertDescription className="text-xs font-bold">
              {errorMessage}
            </AlertDescription>
          </Alert>
        )}

        {/* ==================== BƯỚC 1: LÀM QUEN ==================== */}
        {step === 1 && (
          <div className="space-y-5 pt-2">
            <div className="flex flex-col items-center text-center space-y-2.5">
              <div className="flex size-32 items-center justify-center rounded-full border-2 border-emerald-200 bg-gradient-to-br from-[#E8FBF3] via-[#FFFBF5] to-[#FFE4EC] shadow-xs dark:border-emerald-800 dark:from-emerald-950/60 dark:via-card dark:to-rose-950/35">
                <TingViMascot variant="happy" animated className="size-26" />
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-black tracking-tight text-foreground">
                  Chào bạn mới! 👋
                </h2>
                <p className="text-sm font-bold text-muted-foreground">
                  Mình là <strong className="text-emerald-600 dark:text-emerald-400">Bé Ví</strong> — người giữ ví vui tính của bạn!
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-3xl border-2 border-border bg-muted/30 p-4">
              <Label
                htmlFor="onboarding-display-name"
                className="text-xs font-black text-foreground"
              >
                Tên của bạn
              </Label>
              <Input
                id="onboarding-display-name"
                maxLength={60}
                autoComplete="name"
                placeholder="VD: Minh Anh"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleStep1Continue();
                  }
                }}
                className="h-12 text-base font-extrabold"
              />
            </div>

            <Button
              type="button"
              size="lg"
              className="w-full text-base"
              onClick={handleStep1Continue}
            >
              <span>Tiếp tục</span>
              <ArrowRight className="size-4.5" />
            </Button>
          </div>
        )}

        {/* ==================== BƯỚC 2: NGÂN SÁCH THÁNG ==================== */}
        {step === 2 && (
          <div className="space-y-5 pt-2">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="flex size-26 items-center justify-center rounded-full border-2 border-amber-200 bg-gradient-to-br from-[#FEF3C7] via-[#FFFBF5] to-[#E8FBF3] dark:border-amber-800 dark:from-amber-950/50 dark:via-card dark:to-emerald-950/35">
                <TingViMascot variant="piggy" animated className="size-22" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-black tracking-tight text-foreground">
                  Ngân sách tháng này
                </h2>
                <p className="text-xs font-bold text-muted-foreground max-w-xs">
                  Để Bé Ví tính giúp hôm nay bạn được tiêu bao nhiêu
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap justify-center gap-2">
                {BUDGET_CHIPS.map((chip) => {
                  const active = !customBudgetMode && budget === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => {
                        setCustomBudgetMode(false);
                        setBudget(chip.value);
                        setCustomBudgetInput(String(chip.value));
                      }}
                      className={cn(
                        "min-h-11 rounded-full border-2 border-b-4 px-4 py-2 text-sm font-black transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
                        active
                          ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                          : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/60 dark:border-b-[#151A28]"
                      )}
                    >
                      {chip.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setCustomBudgetMode(true)}
                  className={cn(
                    "min-h-11 rounded-full border-2 border-b-4 px-4 py-2 text-sm font-black transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
                    customBudgetMode
                      ? "border-rose-500 border-b-rose-700 bg-rose-500 text-white"
                      : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/60 dark:border-b-[#151A28]"
                  )}
                >
                  Tự nhập
                </button>
              </div>

              {customBudgetMode && (
                <div className="space-y-1.5 rounded-2xl border-2 border-rose-200 bg-[#FFE4EC]/35 p-3 dark:border-rose-900/70 dark:bg-rose-950/25">
                  <Label
                    htmlFor="onboarding-custom-budget"
                    className="text-xs font-extrabold text-foreground"
                  >
                    Nhập ngân sách tháng (VNĐ)
                  </Label>
                  <Input
                    id="onboarding-custom-budget"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={100000}
                    value={customBudgetInput}
                    onChange={(e) => setCustomBudgetInput(e.target.value)}
                    placeholder="VD: 6000000"
                    className="h-11 text-base font-black tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setStep(1)}
                className="shrink-0 px-3.5"
                aria-label="Quay lại bước 1"
              >
                <ArrowLeft className="size-4.5" />
              </Button>
              <Button
                type="button"
                size="lg"
                className="flex-1 text-base"
                onClick={handleStep2Continue}
              >
                <span>Tiếp tục</span>
                <ArrowRight className="size-4.5" />
              </Button>
            </div>
          </div>
        )}

        {/* ==================== BƯỚC 3: NHẬN QUÀ TÂN THỦ ==================== */}
        {step === 3 && (
          <div className="space-y-4 pt-2">
            <div className="relative flex flex-col items-center rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-[#FEF3C7]/85 via-[#FFFBF5] to-[#FFE4EC]/65 p-5 text-center dark:border-amber-800/80 dark:from-amber-950/45 dark:via-card dark:to-rose-950/30">
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-3 py-0.5 text-[11px] font-black text-white shadow-xs">
                <Gift className="size-3.5" />
                <span>Quà chào tân thủ</span>
              </span>

              <div className="my-2">
                <TingViMascot variant="king" animated className="size-26" />
              </div>

              <h2 className="text-xl font-black tracking-tight text-foreground">
                Bé Ví tặng bạn gói khởi đầu!
              </h2>

              <div className="mt-3 grid w-full grid-cols-2 gap-2.5">
                <div className="rounded-2xl border-2 border-amber-200 bg-card/95 p-3 shadow-xs dark:border-amber-800">
                  <span className="text-2xl leading-none">🪙</span>
                  <p className="mt-1 text-base font-black text-amber-700 dark:text-amber-300">
                    50 Xu
                  </p>
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Mua đồ cho Bé Ví
                  </p>
                </div>

                <div className="rounded-2xl border-2 border-sky-200 bg-card/95 p-3 shadow-xs dark:border-sky-800">
                  <span className="text-2xl leading-none">🛡️</span>
                  <p className="mt-1 text-base font-black text-sky-700 dark:text-sky-300">
                    1 Khiên
                  </p>
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Bảo vệ chuỗi lửa
                  </p>
                </div>
              </div>

              {pendingRef && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border-2 border-pink-300 bg-[#FFE4EC] px-3 py-1 text-xs font-black text-rose-800 dark:border-pink-800 dark:bg-rose-950/70 dark:text-rose-200">
                  <Sparkles className="size-3.5 text-rose-500" />
                  <span>Tặng thêm +50 Xu từ mã mời {pendingRef}!</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={submitting}
                onClick={() => setStep(2)}
                className="shrink-0 px-3.5"
                aria-label="Quay lại bước 2"
              >
                <ArrowLeft className="size-4.5" />
              </Button>
              <Button
                type="button"
                size="lg"
                variant="default"
                disabled={submitting}
                onClick={() => void handleFinishAndEnter()}
                className="flex-1 text-base"
              >
                {submitting ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <Sparkles className="size-5" />
                )}
                <span>Vào TingVí ngay!</span>
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
