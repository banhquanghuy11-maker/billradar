"use client";

import * as React from "react";
import { Delete, Loader2, Lock } from "lucide-react";
import { cn } from "cn";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { TingViMascot } from "@/components/brand/tingvi-mascot";

const KEYPAD_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

interface PinLockOverlayProps {
  onVerifyPin: (pin4: string) => Promise<boolean>;
  onForgotPin: () => Promise<void>;
}

export function PinLockOverlay({
  onVerifyPin,
  onForgotPin,
}: PinLockOverlayProps) {
  const [digits, setDigits] = React.useState("");
  const [errorText, setErrorText] = React.useState<string | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  async function handleTapDigit(d: string) {
    if (checking || digits.length >= 4) return;
    setErrorText(null);
    const next = `${digits}${d}`;
    setDigits(next);

    if (next.length === 4) {
      setChecking(true);
      const ok = await onVerifyPin(next);
      setChecking(false);
      if (ok) {
        playCoinTing();
      } else {
        setErrorText("Mã PIN chưa đúng, thử lại nhé!");
        setDigits("");
      }
    }
  }

  function handleBackspace() {
    if (checking || digits.length === 0) return;
    setErrorText(null);
    setDigits((prev) => prev.slice(0, -1));
  }

  async function handleForgot() {
    setSigningOut(true);
    await onForgotPin();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Màn hình khóa mã PIN TingVí"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-between bg-[#FFFBF5] px-5 pt-[calc(2rem+env(safe-area-inset-top,0px))] pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] dark:bg-[#131722]"
    >
      {/* Phần trên: Bé Ví ôm ổ khóa + 4 chấm tròn */}
      <div className="flex flex-col items-center text-center space-y-4 pt-2">
        <div className="relative flex size-28 items-center justify-center rounded-full border-2 border-emerald-200 bg-gradient-to-br from-[#E8FBF3] via-card to-[#FEF3C7]/70 shadow-sm dark:border-emerald-800 dark:from-emerald-950/60 dark:to-amber-950/35">
          <TingViMascot variant="happy" animated className="size-22" />
          <span className="absolute -bottom-1 right-0 flex size-9 items-center justify-center rounded-2xl border-2 border-amber-300 bg-[#FEF3C7] text-amber-700 shadow-sm dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300">
            <Lock className="size-4.5" />
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-black tracking-tight text-foreground">
            Nhập mã PIN mở TingVí
          </h2>
          <p className="min-h-4 text-xs font-bold text-rose-500">
            {errorText || ""}
          </p>
        </div>

        {/* 4 chấm tròn hiển thị tiến độ nhập PIN */}
        <div className="flex items-center gap-3.5 py-1">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={cn(
                  "size-4 rounded-full border-2 transition-all duration-150",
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
      </div>

      {/* Bàn phím số Chibi tròn to dễ bấm */}
      <div className="grid w-full max-w-[272px] grid-cols-3 gap-3.5">
        {KEYPAD_DIGITS.map((num) => (
          <button
            key={num}
            type="button"
            disabled={checking || signingOut}
            onClick={() => void handleTapDigit(num)}
            className="mx-auto flex size-16 items-center justify-center rounded-full border-2 border-border border-b-4 border-b-[#DCD3C4] bg-card text-2xl font-black text-foreground shadow-xs transition-all hover:bg-muted/60 active:border-b-0 active:translate-y-[3px] disabled:opacity-50 dark:border-b-[#0B0E17] cursor-pointer"
          >
            {num}
          </button>
        ))}

        <div />

        <button
          type="button"
          disabled={checking || signingOut}
          onClick={() => void handleTapDigit("0")}
          className="mx-auto flex size-16 items-center justify-center rounded-full border-2 border-border border-b-4 border-b-[#DCD3C4] bg-card text-2xl font-black text-foreground shadow-xs transition-all hover:bg-muted/60 active:border-b-0 active:translate-y-[3px] disabled:opacity-50 dark:border-b-[#0B0E17] cursor-pointer"
        >
          0
        </button>

        <button
          type="button"
          disabled={checking || signingOut || digits.length === 0}
          onClick={handleBackspace}
          aria-label="Xóa 1 số"
          className="mx-auto flex size-16 items-center justify-center rounded-full border-2 border-border border-b-4 border-b-[#DCD3C4] bg-muted/60 text-foreground transition-all hover:bg-muted active:border-b-0 active:translate-y-[3px] disabled:opacity-40 dark:border-b-[#0B0E17] cursor-pointer"
        >
          <Delete className="size-6" />
        </button>
      </div>

      {/* Quên PIN -> Đăng xuất & xóa khóa an toàn */}
      <div className="pt-2">
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleForgot()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-50"
        >
          {signingOut && <Loader2 className="size-3.5 animate-spin" />}
          <span>Quên PIN? Đăng nhập lại</span>
        </button>
      </div>
    </div>
  );
}
