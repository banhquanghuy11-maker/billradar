"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, PiggyBank, X } from "lucide-react";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { formatShortCompactVnd, type PiggyBankDTO } from "@/src/lib/piggy";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useUserPrefs } from "@/components/layout/user-prefs-context";

interface IncomeEventDetail {
  amount: number;
  walletId?: string | null;
}

/**
 * Thanh gợi ý 1 chạm khi người dùng có mục tiêu `save_goal` vừa ghi nhận 1 khoản Thu nhập:
 * "Trích ngay 10%" / "Trích 20%" bỏ thẳng vào Ống heo đang mở đầu tiên.
 */
export function SaveGoalNudgeBar() {
  const { financialGoal } = useUserPrefs();
  const [nudge, setNudge] = React.useState<{
    amount: number;
    walletId: string | null;
    piggy: PiggyBankDTO | null;
  } | null>(null);
  const [savingPct, setSavingPct] = React.useState<number | null>(null);
  const timerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const onIncomeSaved = async (event: Event) => {
      if (financialGoal !== "save_goal") return;
      const custom = event as CustomEvent<IncomeEventDetail>;
      const incomeAmt = Math.round(Number(custom.detail?.amount || 0));
      if (incomeAmt < 10_000) return;

      let targetPiggy: PiggyBankDTO | null = null;
      try {
        const res = await fetch("/api/piggy", { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          const list = (json.piggy_banks ?? []) as PiggyBankDTO[];
          targetPiggy = list.find((p) => !p.is_completed) ?? list[0] ?? null;
        }
      } catch {
        targetPiggy = null;
      }

      setNudge({
        amount: incomeAmt,
        walletId: custom.detail?.walletId ?? null,
        piggy: targetPiggy,
      });

      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setNudge(null);
      }, 12_000);
    };

    window.addEventListener("tingvi:income-saved", onIncomeSaved);
    return () => {
      window.removeEventListener("tingvi:income-saved", onIncomeSaved);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [financialGoal]);

  async function handleDepositPercent(percent: 10 | 20) {
    if (!nudge?.piggy || savingPct !== null) return;
    const depositAmount = Math.max(
      1_000,
      Math.round((nudge.amount * percent) / 100)
    );
    setSavingPct(percent);
    try {
      const res = await fetch(`/api/piggy/${nudge.piggy.id}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: depositAmount,
          wallet_id: nudge.walletId,
          note: `Trích ${percent}% từ khoản thu vừa nhận`,
        }),
      });
      if (res.ok) {
        playCoinTing();
        triggerSparkleBurst();
        window.dispatchEvent(
          new CustomEvent("tingvi:toast", {
            detail: {
              text: `Đã trích ${percent}% (+${formatShortCompactVnd(depositAmount)}) vào ${nudge.piggy.name} 🐷`,
            },
          })
        );
        window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
        setNudge(null);
      }
    } finally {
      setSavingPct(null);
    }
  }

  if (!nudge) return null;

  const amt10 = Math.max(1_000, Math.round(nudge.amount * 0.1));
  const amt20 = Math.max(1_000, Math.round(nudge.amount * 0.2));

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(5.4rem+env(safe-area-inset-bottom,0px))] z-[84] mx-auto max-w-md rounded-3xl border-2 border-rose-300 bg-[#FFFDF9] p-3 shadow-xl animate-in fade-in-0 slide-in-from-bottom-3 duration-200 dark:border-rose-800 dark:bg-[#1B2130] md:bottom-6"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#FFE4EC] text-rose-500 dark:bg-rose-950/70">
            <PiggyBank className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-foreground">
              Mới có tiền về! Bỏ ống heo ngay?
            </p>
            <p className="truncate text-[11px] font-bold text-muted-foreground">
              {nudge.piggy
                ? `${nudge.piggy.icon} ${nudge.piggy.name}`
                : "Chưa có ống heo — tạo 1 chạm để tích lũy"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setNudge(null)}
          aria-label="Đóng gợi ý"
          className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {nudge.piggy ? (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={savingPct !== null}
            onClick={() => void handleDepositPercent(10)}
            className="inline-flex min-h-9 items-center justify-center gap-1 rounded-2xl border-2 border-emerald-600 border-b-3 border-b-emerald-700 bg-emerald-500 px-2.5 text-xs font-black text-white active:border-b-0 active:translate-y-0.5 disabled:opacity-60 cursor-pointer"
          >
            {savingPct === 10 ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <span>Trích ngay 10% · {formatShortCompactVnd(amt10)}</span>
            )}
          </button>
          <button
            type="button"
            disabled={savingPct !== null}
            onClick={() => void handleDepositPercent(20)}
            className="inline-flex min-h-9 items-center justify-center gap-1 rounded-2xl border-2 border-rose-500 border-b-3 border-b-rose-700 bg-rose-500 px-2.5 text-xs font-black text-white active:border-b-0 active:translate-y-0.5 disabled:opacity-60 cursor-pointer"
          >
            {savingPct === 20 ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <span>Trích 20% · {formatShortCompactVnd(amt20)}</span>
            )}
          </button>
        </div>
      ) : (
        <Link
          href="/wallets?tab=piggy"
          onClick={() => setNudge(null)}
          className="mt-2.5 flex min-h-9 w-full items-center justify-center rounded-2xl border-2 border-rose-500 border-b-3 border-b-rose-700 bg-rose-500 text-xs font-black text-white"
        >
          Tạo Ống heo ngay 🐷
        </Link>
      )}
    </div>
  );
}
