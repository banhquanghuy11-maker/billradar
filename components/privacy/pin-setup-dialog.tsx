"use client";

import * as React from "react";
import { Delete, Lock } from "lucide-react";
import { cn } from "cn";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const KEYPAD_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

interface PinSetupDialogProps {
  open: boolean;
  mode: "setup" | "disable";
  onOpenChange: (open: boolean) => void;
  onEnablePin: (pin4: string) => Promise<void>;
  onDisablePin: () => void;
  onVerifyPin: (pin4: string) => Promise<boolean>;
  onSuccessToast?: (msg: string) => void;
}

export function PinSetupDialog({
  open,
  mode,
  onOpenChange,
  onEnablePin,
  onDisablePin,
  onVerifyPin,
  onSuccessToast,
}: PinSetupDialogProps) {
  const [step, setStep] = React.useState<"enter" | "confirm">("enter");
  const [firstPin, setFirstPin] = React.useState("");
  const [digits, setDigits] = React.useState("");
  const [errorText, setErrorText] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setStep("enter");
      setFirstPin("");
      setDigits("");
      setErrorText(null);
      setBusy(false);
    }
  }, [open, mode]);

  async function handleTapDigit(d: string) {
    if (busy || digits.length >= 4) return;
    setErrorText(null);
    const next = `${digits}${d}`;
    setDigits(next);

    if (next.length < 4) return;

    if (mode === "disable") {
      setBusy(true);
      const ok = await onVerifyPin(next);
      setBusy(false);
      if (ok) {
        onDisablePin();
        onOpenChange(false);
        onSuccessToast?.("Đã tắt khóa mã PIN trên máy này.");
      } else {
        setErrorText("Mã PIN chưa đúng, thử lại nhé!");
        setDigits("");
      }
      return;
    }

    // Mode "setup"
    if (step === "enter") {
      setFirstPin(next);
      setDigits("");
      setStep("confirm");
      return;
    }

    if (next !== firstPin) {
      setErrorText("2 lần nhập chưa khớp, bạn nhập lại nhé!");
      setDigits("");
      return;
    }

    setBusy(true);
    await onEnablePin(next);
    setBusy(false);
    playCoinTing();
    triggerSparkleBurst();
    onOpenChange(false);
    onSuccessToast?.("Đã bật khóa mã PIN 4 số trên máy này!");
  }

  function handleBackspace() {
    if (busy || digits.length === 0) return;
    setErrorText(null);
    setDigits((prev) => prev.slice(0, -1));
  }

  const title =
    mode === "disable"
      ? "Tắt khóa mã PIN"
      : step === "enter"
        ? "Tạo mã PIN 4 số"
        : "Nhập lại mã PIN";

  const subtitle =
    mode === "disable"
      ? "Nhập mã PIN hiện tại để xác nhận"
      : step === "enter"
        ? "Chỉ lưu riêng tư ngay trên thiết bị này"
        : "Nhập lại 4 số vừa chọn cho chắc nhé!";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] md:max-w-sm">
        <DialogHeader className="items-center text-center">
          <div className="relative mb-1 flex size-16 items-center justify-center rounded-full border-2 border-emerald-200 bg-[#E8FBF3] dark:border-emerald-800 dark:bg-emerald-950/50">
            <TingViMascot variant="happy" className="size-13" />
            <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-amber-300 bg-[#FEF3C7] text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <Lock className="size-3" />
            </span>
          </div>
          <DialogTitle className="text-lg font-black">{title}</DialogTitle>
          <p className="text-xs font-bold text-muted-foreground">{subtitle}</p>
        </DialogHeader>

        <div className="flex flex-col items-center space-y-4 pt-1">
          {/* 4 chấm tròn */}
          <div className="flex items-center gap-3.5">
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <span
                  key={idx}
                  className={cn(
                    "size-3.5 rounded-full border-2 transition-all duration-150",
                    filled
                      ? "scale-110 border-emerald-600 bg-emerald-500"
                      : errorText
                        ? "border-rose-400 bg-rose-100 dark:bg-rose-950/40"
                        : "border-border bg-card"
                  )}
                />
              );
            })}
          </div>

          <p className="min-h-4 text-xs font-extrabold text-rose-500">
            {errorText || ""}
          </p>

          {/* Bàn phím Chibi 3×4 */}
          <div className="grid w-full max-w-[248px] grid-cols-3 gap-3">
            {KEYPAD_DIGITS.map((num) => (
              <button
                key={num}
                type="button"
                disabled={busy}
                onClick={() => void handleTapDigit(num)}
                className="mx-auto flex size-14 items-center justify-center rounded-full border-2 border-border border-b-4 border-b-[#DCD3C4] bg-card text-xl font-black text-foreground transition-all hover:bg-muted/60 active:border-b-0 active:translate-y-[3px] disabled:opacity-50 dark:border-b-[#0B0E17] cursor-pointer"
              >
                {num}
              </button>
            ))}

            <div />

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleTapDigit("0")}
              className="mx-auto flex size-14 items-center justify-center rounded-full border-2 border-border border-b-4 border-b-[#DCD3C4] bg-card text-xl font-black text-foreground transition-all hover:bg-muted/60 active:border-b-0 active:translate-y-[3px] disabled:opacity-50 dark:border-b-[#0B0E17] cursor-pointer"
            >
              0
            </button>

            <button
              type="button"
              disabled={busy || digits.length === 0}
              onClick={handleBackspace}
              aria-label="Xóa 1 số"
              className="mx-auto flex size-14 items-center justify-center rounded-full border-2 border-border border-b-4 border-b-[#DCD3C4] bg-muted/60 text-foreground transition-all hover:bg-muted active:border-b-0 active:translate-y-[3px] disabled:opacity-40 dark:border-b-[#0B0E17] cursor-pointer"
            >
              <Delete className="size-5" />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
