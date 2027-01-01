"use client";

import * as React from "react";
import { Check, Copy, Crown, Gift, Share2 } from "lucide-react";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface ReferralInfoResponse {
  referral_code: string;
  share_url: string;
  total_referred: number;
  inCycleCount: number;
  remainingForNextPro: number;
  proBonusesEarned: number;
  percent: number;
  reward_coins: number;
  milestone_target: number;
  milestone_pro_days: number;
}

export function ReferralCard() {
  const [info, setInfo] = React.useState<ReferralInfoResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [copiedType, setCopiedType] = React.useState<"code" | "link" | null>(
    null
  );
  const [canNativeShare, setCanNativeShare] = React.useState(false);

  React.useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );

    let active = true;
    fetch("/api/referral", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.referral_code) {
          setInfo(json as ReferralInfoResponse);
        }
      })
      .catch(() => {
        // Không làm ảnh hưởng trang chính
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function copyText(text: string, type: "code" | "link") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    playCoinTing();
    triggerSparkleBurst();
    setCopiedType(type);
    window.setTimeout(() => {
      setCopiedType((prev) => (prev === type ? null : prev));
    }, 2400);
  }

  async function handleShareLink() {
    if (!info) return;
    if (canNativeShare) {
      try {
        await navigator.share({
          title: "Cùng nuôi Bé Ví trên TingVí nhé!",
          text: `Vào TingVí qua link của mình để cả hai cùng nhận +${info.reward_coins} Xu mua đồ cho Bé Ví nhé!`,
          url: info.share_url,
        });
        playCoinTing();
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }
    await copyText(info.share_url, "link");
  }

  if (loading) {
    return <Skeleton className="h-44 w-full rounded-3xl" />;
  }

  if (!info) {
    return null;
  }

  return (
    <Card className="border-amber-200 bg-gradient-to-br from-[#FEF3C7]/75 via-card to-[#FFE4EC]/55 dark:border-amber-900/70 dark:from-amber-950/35 dark:via-card dark:to-rose-950/25">
      <CardContent className="p-4 sm:p-5 space-y-3.5">
        {/* Tiêu đề & Câu mời cực ngắn */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFE4EC] text-rose-500 shadow-xs dark:bg-rose-950/70 dark:text-rose-300">
              <Gift className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-foreground">
                Mời bạn bè cùng nuôi Bé Ví
              </h2>
              <p className="text-xs font-bold text-muted-foreground">
                Cả hai cùng nhận 50 Xu mua đồ cho Bé Ví!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void copyText(info.referral_code, "code")}
            title="Chạm để sao chép mã"
            className="inline-flex shrink-0 items-center gap-1 rounded-2xl border-2 border-amber-300 bg-card px-2.5 py-1.5 text-xs font-black tracking-wider text-amber-900 active:scale-95 cursor-pointer dark:border-amber-700 dark:text-amber-200"
          >
            <span>{info.referral_code}</span>
            {copiedType === "code" ? (
              <Check className="size-3.5 text-emerald-500" />
            ) : (
              <Copy className="size-3 text-muted-foreground" />
            )}
          </button>
        </div>

        {/* Thanh tiến độ: Đã mời X/3 bạn -> Nhận 7 ngày Pro */}
        <div className="space-y-1.5 rounded-2xl border-2 border-amber-200/80 bg-card/85 p-3 dark:border-amber-900/60 dark:bg-card/70">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
            <span className="text-foreground tabular-nums">
              Đã mời: {info.inCycleCount}/{info.milestone_target} bạn
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
              <Crown className="size-3.5 text-amber-500" />
              Nhận {info.milestone_pro_days} ngày Pro
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(info.inCycleCount > 0 ? 18 : 6, info.percent))}%`,
              }}
            />
          </div>

          {info.proBonusesEarned > 0 && (
            <p className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
              🎉 Bạn đã mời tổng cộng {info.total_referred} bạn (nhận{" "}
              {info.proBonusesEarned * info.milestone_pro_days} ngày Pro)!
            </p>
          )}
        </div>

        {/* Nút Sao chép link mời & Gửi cho bạn bè */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={() => void copyText(info.share_url, "link")}
            className="flex-1 min-w-[140px]"
          >
            {copiedType === "link" ? (
              <Check className="size-4" />
            ) : (
              <Copy className="size-4" />
            )}
            <span>
              {copiedType === "link" ? "Đã sao chép link!" : "Sao chép link mời"}
            </span>
          </Button>

          {canNativeShare && (
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() => void handleShareLink()}
              className="shrink-0"
            >
              <Share2 className="size-4" />
              <span>Gửi cho bạn bè</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
