"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Gift,
  Loader2,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import type {
  DailyQuestItemDTO,
  DailyQuestKey,
} from "@/app/api/quests/route";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { usePro } from "@/components/pro/pro-context";
import { notifyCoinReward, useMascot } from "./mascot-context";

export function DailyQuestsDialog() {
  const router = useRouter();
  const { isPro } = usePro();
  const { questsOpen, setQuestsOpen, refreshQuests, tingCoins } = useMascot();
  const [quests, setQuests] = React.useState<DailyQuestItemDTO[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [claimingKey, setClaimingKey] = React.useState<DailyQuestKey | null>(
    null
  );
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadQuests = React.useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/quests", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Không tải được nhiệm vụ hôm nay.");
        return;
      }
      setQuests((json.quests ?? []) as DailyQuestItemDTO[]);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (questsOpen) {
      void loadQuests();
    }
  }, [questsOpen, loadQuests]);

  async function handleClaim(quest: DailyQuestItemDTO) {
    setClaimingKey(quest.key);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/quests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quest_key: quest.key }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Chưa nhận được quà lúc này.");
        return;
      }

      if (Array.isArray(json.quests)) {
        setQuests(json.quests as DailyQuestItemDTO[]);
      } else {
        setQuests((prev) =>
          prev.map((q) => (q.key === quest.key ? { ...q, claimed: true } : q))
        );
      }

      triggerSparkleBurst();
      notifyCoinReward({
        granted: Number(json.reward_coins ?? quest.reward_coins),
        ting_coins:
          typeof json.ting_coins === "number" ? json.ting_coins : undefined,
        is_pro: isPro,
        label:
          typeof json.label === "string"
            ? json.label
            : isPro
              ? `👑 +${json.reward_coins ?? quest.reward_coins} Điểm Ting (x2 Pro!)`
              : `+${json.reward_coins ?? quest.reward_coins} Điểm Ting!`,
      });
      await refreshQuests();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ.");
    } finally {
      setClaimingKey(null);
    }
  }

  function handleQuickGo(key: DailyQuestKey) {
    setQuestsOpen(false);
    if (key === "log_tx") {
      window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"));
    } else if (key === "feed_piggy") {
      router.push("/wallets?tab=installments");
    }
  }

  return (
    <Dialog open={questsOpen} onOpenChange={setQuestsOpen}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                <Gift className="size-4.5" />
              </span>
              <span>Nhiệm vụ hôm nay</span>
            </DialogTitle>
          </DialogHeader>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-amber-300 bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-black text-amber-950 tabular-nums dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200">
            ✨ {tingCoins} điểm
          </span>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-5">
          {/* Header gọn */}
          <div className="flex items-center gap-3 rounded-3xl border-2 border-amber-200/90 bg-gradient-to-r from-[#FEF3C7]/75 via-card to-[#FFE4EC]/55 p-3 dark:border-amber-900/60 dark:from-amber-950/35 dark:via-card dark:to-rose-950/25">
            <TingViMascot variant="happy" animated className="size-12 shrink-0" />
            <p className="text-xs font-extrabold leading-snug text-foreground">
              Giữ thói quen tốt mỗi ngày để tích{" "}
              <strong className="text-amber-700 dark:text-amber-300">
                {isPro ? "Điểm Ting (x2 Pro 👑)" : "Điểm Ting"}
              </strong>{" "}
              đổi Thẻ Pro 3–7 ngày &amp; lượt Xuất Excel miễn phí!
            </p>
          </div>

          {errorMessage && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full rounded-2xl" />
              <Skeleton className="h-16 w-full rounded-2xl" />
              <Skeleton className="h-16 w-full rounded-2xl" />
            </div>
          ) : (
            <div className="space-y-2.5">
              {quests.map((q) => {
                const canClaim = q.completed && !q.claimed;
                const isGift = q.key === "complete_all";
                return (
                  <div
                    key={q.key}
                    className={cn(
                      "flex items-center justify-between gap-2.5 rounded-2xl border-2 p-3",
                      q.claimed
                        ? "border-emerald-200 bg-[#E8FBF3]/55 dark:border-emerald-900/60 dark:bg-emerald-950/25"
                        : canClaim
                          ? "border-amber-300 bg-[#FEF3C7]/75 dark:border-amber-700 dark:bg-amber-950/40"
                          : isGift
                            ? "border-dashed border-rose-200 bg-[#FFE4EC]/30 dark:border-rose-900/60 dark:bg-rose-950/20"
                            : "border-border bg-card"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-card text-xl shadow-xs ring-1 ring-border">
                        {q.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-black text-foreground leading-snug">
                          {q.title}
                        </p>
                        <p className="text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                          ✨ +{q.reward_coins} Điểm Ting
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {q.claimed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <CheckCircle2 className="size-3.5" />
                          Đã nhận
                        </span>
                      ) : canClaim ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="accent"
                          disabled={claimingKey === q.key}
                          onClick={() => void handleClaim(q)}
                        >
                          {claimingKey === q.key ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="size-3.5" />
                          )}
                          Nhận quà
                        </Button>
                      ) : q.key !== "complete_all" ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => handleQuickGo(q.key)}
                        >
                          Làm ngay
                        </Button>
                      ) : (
                        <span className="text-[11px] font-bold text-muted-foreground">
                          Chưa mở
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
