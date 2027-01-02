"use client";

import * as React from "react";
import { Check, CheckCircle2, Clock, Copy, Gift, Share2, Sparkles } from "lucide-react";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { notifyCoinReward } from "@/components/mascot/mascot-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface InvitedFriendRow {
  id: string;
  name: string;
  signup_points: number;
  active_bonus_points: number;
  active_bonus_awarded: boolean;
  created_at: string;
}

interface ReferralInfoResponse {
  referral_code: string;
  share_url: string;
  total_referred: number;
  total_earned_points: number;
  reward_coins: number;
  referred_welcome_points: number;
  active_bonus_points: number;
  active_min_days: number;
  weekly_share_points: number;
  can_claim_share_reward: boolean;
  next_share_reward_in_days: number;
  invited_friends: InvitedFriendRow[];
}

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function ReferralCard() {
  const [info, setInfo] = React.useState<ReferralInfoResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [copiedType, setCopiedType] = React.useState<"code" | "link" | null>(
    null
  );
  const [shareNote, setShareNote] = React.useState<string | null>(null);
  const [canNativeShare, setCanNativeShare] = React.useState(false);

  const loadReferral = React.useCallback(async () => {
    try {
      const res = await fetch("/api/referral", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.referral_code) {
        setInfo(json as ReferralInfoResponse);
      }
    } catch {
      // Không làm ảnh hưởng trang chính
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
    void loadReferral();
  }, [loadReferral]);

  async function claimWeeklyShareReward() {
    if (!info?.can_claim_share_reward) return;
    try {
      const res = await fetch("/api/rewards/share", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.awarded) {
        notifyCoinReward({
          granted: Number(json.granted ?? 10),
          ting_coins: Number(json.ting_coins),
          label: `+${json.granted ?? 10} Điểm Ting chia sẻ tuần này!`,
        });
        setShareNote(json.message || "Đã nhận +10 Điểm Ting chia sẻ tuần này!");
        setInfo((prev) =>
          prev
            ? {
                ...prev,
                can_claim_share_reward: false,
                next_share_reward_in_days: 7,
              }
            : prev
        );
      }
    } catch {
      // Bỏ qua lỗi mạng nền
    }
  }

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
    if (type === "link") {
      await claimWeeklyShareReward();
    }
  }

  async function handleShareLink() {
    if (!info) return;
    if (canNativeShare) {
      try {
        await navigator.share({
          title: "Dùng TingVí cùng mình nhé!",
          text: `Mình đang dùng TingVí ghi chi tiêu 3 giây & tích Điểm Ting nhận Lì xì 20K. Vào link của mình để nhận +${info.referred_welcome_points} Điểm Ting nhé!`,
          url: info.share_url,
        });
        playCoinTing();
        triggerSparkleBurst();
        await claimWeeklyShareReward();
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
    return <Skeleton className="h-48 w-full rounded-3xl" />;
  }

  if (!info) {
    return null;
  }

  return (
    <Card className="border-amber-200 bg-gradient-to-br from-[#FEF3C7]/75 via-card to-[#FFE4EC]/55 dark:border-amber-900/70 dark:from-amber-950/35 dark:via-card dark:to-rose-950/25">
      <CardContent className="p-4 space-y-3.5">
        {/* Tiêu đề & Mã 6 ký tự */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFE4EC] text-rose-500 shadow-xs dark:bg-rose-950/70 dark:text-rose-300">
              <Gift className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-foreground">
                Mời bạn &amp; Chia sẻ app
              </h2>
              <p className="text-[11px] font-bold text-muted-foreground leading-snug">
                +{info.reward_coins} điểm khi bạn đăng ký · +{info.active_bonus_points} điểm khi bạn ghi {info.active_min_days} ngày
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

        {/* Thống kê thành tích mời bạn */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-amber-200/80 bg-card/85 px-3 py-2.5 dark:border-amber-900/60 dark:bg-card/70">
          <div className="text-xs font-extrabold text-foreground">
            Đã mời{" "}
            <strong className="text-rose-600 dark:text-rose-400 tabular-nums">
              {info.total_referred}
            </strong>{" "}
            người · Kiếm được{" "}
            <strong className="text-amber-700 dark:text-amber-300 tabular-nums">
              {info.total_earned_points}
            </strong>{" "}
            Điểm Ting
          </div>
          <Sparkles className="size-4 shrink-0 text-amber-500" />
        </div>

        {/* Nút Chia sẻ 1 chạm (+10 Điểm/tuần) & Copy link */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="default"
              onClick={() => void handleShareLink()}
              className="flex-1 min-w-[140px]"
            >
              <Share2 className="size-4" />
              <span>
                {info.can_claim_share_reward
                  ? `Chia sẻ nhận +${info.weekly_share_points} điểm`
                  : "Chia sẻ link mời"}
              </span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void copyText(info.share_url, "link")}
              className="shrink-0"
            >
              {copiedType === "link" ? (
                <Check className="size-4 text-emerald-500" />
              ) : (
                <Copy className="size-4" />
              )}
              <span>{copiedType === "link" ? "Đã chép" : "Copy link"}</span>
            </Button>
          </div>

          <p className="text-[11px] font-bold text-muted-foreground">
            {shareNote
              ? `✨ ${shareNote}`
              : info.can_claim_share_reward
                ? `🎁 Tặng ngay +${info.weekly_share_points} Điểm Ting cho lần chia sẻ đầu tiên tuần này!`
                : `Bạn đã nhận quà chia sẻ tuần này · nhận tiếp sau ${info.next_share_reward_in_days} ngày.`}
          </p>
        </div>

        {/* Danh sách bạn bè đã tham gia */}
        {info.invited_friends.length > 0 && (
          <div className="space-y-1.5 border-t border-amber-200/70 pt-2.5 dark:border-amber-900/50">
            <p className="text-[11px] font-black text-foreground">
              Bạn bè đã tham gia ({info.invited_friends.length})
            </p>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
              {info.invited_friends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/85 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-extrabold text-foreground">
                      {friend.name}
                    </p>
                    <p className="text-[10px] font-semibold text-muted-foreground">
                      Tham gia {formatShortDate(friend.created_at)} · +{friend.signup_points}đ
                    </p>
                  </div>
                  {friend.active_bonus_awarded ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8FBF3] px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      <CheckCircle2 className="size-3" />
                      +{friend.active_bonus_points}đ
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                      <Clock className="size-3" />
                      Chờ {info.active_min_days} ngày
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
