"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  Home,
  Loader2,
  QrCode,
  Sparkles,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import {
  calculateNextDueDate,
  formatVND,
  getTodayInHoChiMinh,
  parseISODate,
} from "@/src/lib/billing-date";
import { STUDENT_PRESETS } from "@/src/lib/presets";
import { getServiceVisualByKey } from "@/src/lib/service-icons";
import { enableWebPushOnDevice } from "@/lib/notifications/subscribe-client";
import { TingViHealthMascot } from "@/components/brand/tingvi-illustrations";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function getOnboardingStorageKey(userId: string): string {
  return `tingvi_onboarding_done_${userId}`;
}

const BUDGET_OPTIONS = [
  { label: "3 triệu", value: 3_000_000 },
  { label: "5 triệu", value: 5_000_000 },
  { label: "8 triệu", value: 8_000_000 },
  { label: "10 triệu", value: 10_000_000 },
];

// 7 khoản chi sinh viên hay gặp nhất cho Bước 2
const ONBOARDING_PRESET_IDS = [
  "rent",
  "utilities",
  "telecom",
  "parking",
  "youtube-netflix",
  "spotify",
  "ai-tools",
];

interface OnboardingWizardProps {
  userId: string;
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
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [budget, setBudget] = React.useState("5000000");
  const [selectedPresetIds, setSelectedPresetIds] = React.useState<string[]>([
    "rent",
    "utilities",
  ]);
  const [savingStep, setSavingStep] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [createdCount, setCreatedCount] = React.useState(0);

  const [enablingPush, setEnablingPush] = React.useState(false);
  const [pushFeedback, setPushFeedback] = React.useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const onboardingPresets = React.useMemo(
    () =>
      ONBOARDING_PRESET_IDS.map((id) =>
        STUDENT_PRESETS.find((preset) => preset.id === id)
      ).filter((p): p is (typeof STUDENT_PRESETS)[number] => Boolean(p)),
    []
  );

  React.useEffect(() => {
    if (open) {
      setStep(1);
      setErrorMessage(null);
      setPushFeedback(null);
      setCreatedCount(0);
    }
  }, [open]);

  function markOnboardingDone() {
    try {
      window.localStorage.setItem(getOnboardingStorageKey(userId), "true");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  function notifyDataUpdated() {
    window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
  }

  function handleSkip() {
    markOnboardingDone();
    onOpenChange(false);
    onCompleted?.();
  }

  function togglePreset(presetId: string) {
    setSelectedPresetIds((prev) =>
      prev.includes(presetId)
        ? prev.filter((id) => id !== presetId)
        : [...prev, presetId]
    );
  }

  async function handleStep1Next() {
    setErrorMessage(null);
    const budgetNumber = Number(budget);
    if (!Number.isFinite(budgetNumber) || budgetNumber < 0) {
      setErrorMessage("Vui lòng nhập hạn mức ví tháng hợp lệ (>= 0).");
      return;
    }

    setSavingStep(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthly_budget_limit: budgetNumber }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || "Không thể lưu hạn mức ví.");
        return;
      }

      notifyDataUpdated();
      setStep(2);
    } catch {
      setErrorMessage("Lỗi kết nối khi lưu hạn mức ví. Vui lòng thử lại.");
    } finally {
      setSavingStep(false);
    }
  }

  async function handleStep2Next() {
    setErrorMessage(null);
    if (selectedPresetIds.length === 0) {
      setStep(3);
      return;
    }

    setSavingStep(true);
    try {
      const today = getTodayInHoChiMinh();
      const dueStandard = calculateNextDueDate(today, "custom_days", 1, 5);
      const dueTrial = calculateNextDueDate(today, "custom_days", 1, 3);

      const chosenPresets = onboardingPresets.filter((p) =>
        selectedPresetIds.includes(p.id)
      );

      let successTotal = 0;
      for (const preset of chosenPresets) {
        const targetDue =
          preset.item_type === "trial" ? dueTrial : dueStandard;
        const anchorDay = parseISODate(targetDue).day;

        const res = await fetch("/api/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: preset.name,
            category: preset.category,
            item_type: preset.item_type,
            amount: preset.suggested_amount,
            currency: "VND",
            is_variable_amount: preset.is_variable_amount,
            split_count: preset.split_count,
            billing_cycle: preset.billing_cycle,
            custom_interval_days: null,
            anchor_day: anchorDay,
            next_due_date: targetDue,
            remind_before_days: preset.item_type === "trial" ? 2 : 3,
            payment_source: preset.payment_source || null,
            auto_renew: true,
            cancel_url: preset.cancel_url ?? null,
            status: "active",
            notes: preset.notes ?? null,
          }),
        });

        if (res.ok) {
          successTotal += 1;
        }
      }

      if (successTotal === 0) {
        setErrorMessage(
          "Không thể tạo khoản chi mẫu lúc này. Bạn có thể bấm Bỏ qua để thêm sau."
        );
        return;
      }

      setCreatedCount(successTotal);
      notifyDataUpdated();
      setStep(3);
    } catch {
      setErrorMessage("Lỗi kết nối khi tạo các khoản chi mẫu.");
    } finally {
      setSavingStep(false);
    }
  }

  async function handleEnableNotifications() {
    setEnablingPush(true);
    setPushFeedback(null);
    try {
      const result = await enableWebPushOnDevice();
      setPushFeedback({ ok: result.ok, text: result.message });
    } finally {
      setEnablingPush(false);
    }
  }

  function handleFinish() {
    markOnboardingDone();
    notifyDataUpdated();
    onOpenChange(false);
    onCompleted?.();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          markOnboardingDone();
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="overflow-y-auto overscroll-y-contain p-4 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:max-w-lg md:p-6"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Hướng dẫn nhanh bắt đầu với TingVí</DialogTitle>
          <DialogDescription>
            3 bước nhanh để thiết lập hạn mức ví, chọn khoản chi mẫu và bật chuông nhắc.
          </DialogDescription>
        </DialogHeader>

        {/* Thanh tiến độ 3 bước + nút Bỏ qua góc phải trên */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-1.5">
            {([1, 2, 3] as const).map((s) => (
              <div
                key={s}
                className={cn(
                  "h-2.5 flex-1 rounded-full transition-all duration-300",
                  s <= step ? "bg-emerald-500" : "bg-muted"
                )}
              />
            ))}
            <span className="ml-1.5 text-xs font-extrabold text-muted-foreground">
              {step}/3
            </span>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="rounded-xl px-2.5 py-1 text-xs font-extrabold text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            Bỏ qua
          </button>
        </div>

        {errorMessage && (
          <Alert variant="destructive" className="rounded-2xl border-2">
            <AlertCircle className="size-4" />
            <AlertDescription className="font-semibold">
              {errorMessage}
            </AlertDescription>
          </Alert>
        )}

        {/* BƯỚC 1: Thiết lập sức khỏe ví */}
        {step === 1 && (
          <div className="space-y-5 pt-1">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="flex size-24 items-center justify-center rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-pink-50 p-2 shadow-sm">
                <TingViMascot className="size-20" animated />
              </div>
              <h2 className="text-xl font-black tracking-tight">
                Chào mừng đến với Ting<span className="text-primary">Ví</span>!
              </h2>
              <p className="text-sm font-medium text-muted-foreground max-w-sm">
                TingVí giúp bạn nhắc kịp hạn mọi khoản chi cố định, chia bill VietQR 1 chạm và chặn gói dùng thử quên hủy.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border-2 bg-muted/25 p-4">
              <Label
                htmlFor="onboarding-budget"
                className="flex items-center gap-1.5 text-sm font-extrabold"
              >
                <Wallet className="size-4 text-emerald-500" />
                Hạn mức ví mỗi tháng của bạn là bao nhiêu?
              </Label>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {BUDGET_OPTIONS.map((opt) => {
                  const selected = Number(budget) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBudget(String(opt.value))}
                      className={cn(
                        "rounded-2xl border-2 border-b-4 py-2.5 text-xs font-black transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                        selected
                          ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                          : "border-slate-200 border-b-slate-300 bg-white text-foreground hover:bg-slate-50 dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <Input
                  id="onboarding-budget"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100000}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="text-base font-extrabold"
                  placeholder="Hoặc tự nhập số tiền (VNĐ)"
                />
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Dùng để đổi màu thanh Cần đóng tháng này (Xanh / Cam / Đỏ) — bạn có thể sửa lại bất kỳ lúc nào trong Cài đặt.
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={() => void handleStep1Next()}
              disabled={savingStep}
            >
              {savingStep ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <>
                  Tiếp tục
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </div>
        )}

        {/* BƯỚC 2: Chọn nhanh khoản chi hay gặp */}
        {step === 2 && (
          <div className="space-y-4 pt-1">
            <div className="space-y-1 text-center">
              <div className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-3 py-0.5 text-[11px] font-extrabold text-pink-700">
                <Sparkles className="size-3" />
                Tạo nhanh trong 1 chạm
              </div>
              <h2 className="text-xl font-black tracking-tight">
                Bạn hay đóng những khoản nào?
              </h2>
              <p className="text-xs font-semibold text-muted-foreground">
                Tick chọn các khoản có sẵn để TingVí tạo mẫu giúp bạn (có thể sửa lại số tiền sau).
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {onboardingPresets.map((preset) => {
                const selected = selectedPresetIds.includes(preset.id);
                const visual = getServiceVisualByKey(preset.serviceKey);
                const Icon = visual.icon;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => togglePreset(preset.id)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-2xl border-2 border-b-4 p-2.5 text-left transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                      selected
                        ? "border-emerald-500 border-b-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40"
                        : "border-slate-200 border-b-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                    )}
                  >
                    <div
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        visual.bgClass
                      )}
                    >
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-extrabold text-foreground">
                        {preset.name}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
                        <span>{formatVND(preset.suggested_amount)}</span>
                        {preset.split_count > 1 && (
                          <Badge
                            variant="secondary"
                            className="rounded-full px-1.5 py-0 text-[9px] font-extrabold"
                          >
                            Chia {preset.split_count}
                          </Badge>
                        )}
                        {preset.item_type === "trial" && (
                          <Badge className="rounded-full bg-amber-500 text-white px-1.5 py-0 text-[9px] font-extrabold">
                            Dùng thử
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                        selected
                          ? "border-emerald-600 bg-emerald-500 text-white"
                          : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800"
                      )}
                    >
                      {selected && <Check className="size-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setStep(1)}
                disabled={savingStep}
              >
                <ArrowLeft className="size-4" />
                Quay lại
              </Button>
              <Button
                type="button"
                size="lg"
                className="flex-1"
                onClick={() => void handleStep2Next()}
                disabled={savingStep}
              >
                {savingStep ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang tạo khoản mẫu...
                  </>
                ) : selectedPresetIds.length > 0 ? (
                  <>
                    Tiếp tục ({selectedPresetIds.length} khoản)
                    <ArrowRight className="size-4" />
                  </>
                ) : (
                  <>
                    Bỏ qua bước này
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* BƯỚC 3: Bật chuông nhắc & Bắt đầu */}
        {step === 3 && (
          <div className="space-y-4 pt-1">
            <div className="flex flex-col items-center text-center space-y-2">
              <TingViHealthMascot mood="happy" className="size-24" />
              <h2 className="text-xl font-black tracking-tight">
                Sẵn sàng rồi! {createdCount > 0 && `Đã thêm ${createdCount} khoản 🎉`}
              </h2>
              <p className="text-xs font-semibold text-muted-foreground max-w-sm">
                Chỉ cần nhớ 3 thao tác siêu gọn này là ví của bạn lúc nào cũng an toàn:
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-3 rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
                  <Home className="size-4.5" />
                </div>
                <p className="text-xs font-bold leading-snug">
                  <strong>1. Xem Trang chủ:</strong> Mở app biết ngay tổng cần đóng tháng này &amp; khoản sắp tới hạn.
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border-2 border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900 dark:bg-amber-950/30">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <CheckCircle2 className="size-4.5" />
                </div>
                <p className="text-xs font-bold leading-snug">
                  <strong>2. Bấm &ldquo;Đã đóng / Hủy&rdquo;:</strong> Tự động nhảy lịch kỳ sau hoặc dẹp gọn gói Dùng thử khỏi danh sách.
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border-2 border-pink-200 bg-pink-50/60 p-3 dark:border-pink-900 dark:bg-pink-950/30">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pink-500 text-white">
                  <QrCode className="size-4.5" />
                </div>
                <p className="text-xs font-bold leading-snug">
                  <strong>3. Tạo mã VietQR chia tiền:</strong> Tự tính phần mỗi bạn &amp; copy tin nhắn dán thẳng vào Zalo nhóm.
                </p>
              </div>
            </div>

            {pushFeedback && (
              <Alert
                variant={pushFeedback.ok ? "default" : "destructive"}
                className={cn(
                  "rounded-2xl border-2",
                  pushFeedback.ok &&
                    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                )}
              >
                {pushFeedback.ok ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="size-4" />
                )}
                <AlertDescription className="text-xs font-semibold">
                  {pushFeedback.text}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2.5 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={() => void handleEnableNotifications()}
                disabled={enablingPush}
              >
                {enablingPush ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <BellRing className="size-4" />
                )}
                Bật thông báo ngay
              </Button>

              <Button
                type="button"
                size="lg"
                className="w-full text-base"
                onClick={handleFinish}
              >
                Vào TingVí thôi! 🚀
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
