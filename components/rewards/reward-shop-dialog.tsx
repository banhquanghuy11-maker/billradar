"use client";

import * as React from "react";
import {
  AlertCircle,
  ChevronDown,
  Crown,
  Gift,
  HelpCircle,
  History,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import {
  computeProRewardProgress,
  EARN_POINTS_TIPS,
  REWARD_SHOP_ITEMS,
  type CashRewardAvailabilityStatus,
  type RewardCode,
  type RewardShopItem,
} from "@/src/lib/reward-shop";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import {
  useMascot,
  type RewardShopTabKey,
} from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LuckyWheel } from "./lucky-wheel";
import {
  PayoutClaimDialog,
  type PayoutClaimTarget,
} from "./payout-claim-dialog";
import { TingCoinIcon, TingPointBadge } from "./ting-coin-badge";

interface RedemptionHistoryRow {
  id: string;
  reward_code: string;
  points_spent: number;
  reward_label: string;
  created_at: string;
}

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

const DEFAULT_CASH_STATUS: CashRewardAvailabilityStatus = {
  available: false,
  lockedByBudget: true,
  reason: "Quỹ thưởng tháng này chưa đủ hạn mức để mở Lì xì 20.000đ.",
  remainingBudgetVnd: 0,
  remainingWeeklyVnd: 0,
};

export function RewardShopDialog() {
  const { refreshProStatus, isPro } = usePro();
  const {
    tingCoins,
    streakFreezes,
    claimableQuestsCount,
    rewardShopTab,
    setRewardShopTab,
    rewardShopOpen,
    setRewardShopOpen,
    openQuests,
    syncRewardBalances,
  } = useMascot();

  const [tab, setTab] = React.useState<RewardShopTabKey>(rewardShopTab);
  const [isLifetime, setIsLifetime] = React.useState(false);
  const [cashStatus, setCashStatus] =
    React.useState<CashRewardAvailabilityStatus>(DEFAULT_CASH_STATUS);
  const [savedBank, setSavedBank] = React.useState<{
    bank_bin: string | null;
    bank_account_no: string | null;
    bank_account_name: string | null;
  }>({
    bank_bin: null,
    bank_account_no: null,
    bank_account_name: null,
  });
  const [claimTarget, setClaimTarget] =
    React.useState<PayoutClaimTarget | null>(null);
  const [history, setHistory] = React.useState<RedemptionHistoryRow[]>([]);
  const [redeemingCode, setRedeemingCode] = React.useState<RewardCode | null>(
    null
  );
  const [tipsOpen, setTipsOpen] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadShop = React.useCallback(async () => {
    try {
      const res = await fetch("/api/rewards", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      syncRewardBalances({
        tingCoins: Number(json.ting_coins ?? tingCoins),
        excelExportCredits: Number(json.excel_export_credits ?? 0),
        streakFreezes: Number(json.streak_freezes ?? streakFreezes),
      });
      setIsLifetime(Boolean(json.is_lifetime));
      if (json.cash_reward_status) {
        setCashStatus(json.cash_reward_status as CashRewardAvailabilityStatus);
      }
      if (json.saved_bank) {
        setSavedBank(json.saved_bank);
      }
      setHistory((json.history ?? []) as RedemptionHistoryRow[]);
    } catch {
      // Giữ trạng thái hiện tại
    }
  }, [syncRewardBalances, tingCoins, streakFreezes]);

  React.useEffect(() => {
    setTab(rewardShopTab);
  }, [rewardShopTab]);

  React.useEffect(() => {
    if (rewardShopOpen) {
      setTab(rewardShopTab);
      setFeedback(null);
      void loadShop();
    }
  }, [rewardShopOpen, rewardShopTab, loadShop]);

  async function handleRedeem(item: RewardShopItem) {
    if (redeemingCode) return;
    setRedeemingCode(item.code);
    setFeedback(null);
    try {
      const res = await fetch("/api/rewards/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reward_code: item.code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json.error || "Chưa thể đổi quà lúc này.",
        });
        return;
      }

      syncRewardBalances({
        tingCoins: Number(json.ting_coins),
        excelExportCredits: Number(json.excel_export_credits),
        streakFreezes: Number(json.streak_freezes),
      });
      if (json.redemption) {
        setHistory((prev) => [
          json.redemption as RedemptionHistoryRow,
          ...prev.slice(0, 19),
        ]);
      }

      playPiggyComplete();
      triggerSparkleBurst();

      setFeedback({
        type: "success",
        text: json.message || `Đã đổi thành công ${item.title}!`,
      });

      if (item.code === "pro_7d" || item.code === "pro_30d") {
        await refreshProStatus();
      }
      if (json.requires_payout && json.payout_target) {
        setClaimTarget(json.payout_target as PayoutClaimTarget);
        void loadShop();
      }
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
    } catch {
      setFeedback({ type: "error", text: "Lỗi kết nối máy chủ." });
    } finally {
      setRedeemingCode(null);
    }
  }

  const proProgress = computeProRewardProgress(tingCoins);

  return (
    <Dialog
      open={rewardShopOpen}
      onOpenChange={setRewardShopOpen}
    >
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Header gọn + số Điểm Ting + nút ? Hướng dẫn (không chật trên 360px) */}
        <div className="shrink-0 space-y-2 px-4 pt-3 pb-2 md:px-5 md:pt-4">
          <div className="pr-10">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-black">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <Crown className="size-4.5" />
                </span>
                <span className="truncate">Cửa hàng Điểm Ting</span>
              </DialogTitle>
              <DialogDescription className="pl-10 text-[11px] font-semibold leading-snug">
                Ghi chi tiêu nhận Điểm Ting → Quay thưởng hoặc Đổi quà Pro
                &amp; Lì xì
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-400 px-3 py-2 shadow-sm dark:border-emerald-900">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-white/85">Số dư của bạn</p>
              <TingPointBadge
                points={tingCoins}
                label="Điểm Ting"
                size="lg"
                className="mt-1 border-white/60"
              />
            </div>
            <span className="shrink-0 rounded-full border border-white/40 bg-white/20 px-2.5 py-1 text-[10px] font-black text-white">
              {isPro ? "x2 Pro" : "Tích mỗi ngày"}
            </span>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Mẹo đổi thưởng"
              title="Mẹo đổi thưởng"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-border bg-muted/60 text-foreground transition-colors hover:bg-muted active:scale-95 cursor-pointer"
            >
              <HelpCircle className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            </button>
          </div>

          {/* Hai tab gọn gàng: Vòng quay và Đổi quà */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-border bg-muted/50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "wheel"}
              onClick={() => {
                setTab("wheel");
                setRewardShopTab("wheel");
                setFeedback(null);
              }}
              className={cn(
                "min-h-9 rounded-xl text-xs font-black transition-all cursor-pointer",
                tab === "wheel"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              🎡 Vòng quay
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "pro"}
              onClick={() => {
                setTab("pro");
                setRewardShopTab("pro");
                setFeedback(null);
              }}
              className={cn(
                "min-h-9 rounded-xl text-xs font-black transition-all cursor-pointer",
                tab === "pro"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              🎁 Đổi quà
            </button>
          </div>
        </div>

        {/* Nội dung cuộn mượt */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:px-5">
          {feedback && (
            <Alert
              variant={feedback.type === "error" ? "destructive" : "default"}
              className={cn(
                "rounded-2xl border-2",
                feedback.type === "success" &&
                  "border-emerald-200 bg-[#E8FBF3] text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
              )}
            >
              {feedback.type === "error" ? (
                <AlertCircle className="size-4" />
              ) : (
                <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <AlertDescription className="text-xs font-bold">
                {feedback.text}
              </AlertDescription>
            </Alert>
          )}

          {tab === "wheel" ? (
            <LuckyWheel
              onFeedback={setFeedback}
              onSwitchToDirect={() => {
                setTab("pro");
                setRewardShopTab("pro");
              }}
            />
          ) : (
            <>
              {/* Lối tắt nhận điểm nhiệm vụ nếu đang có quà chờ */}
              {claimableQuestsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRewardShopOpen(false);
                    openQuests();
                  }}
                  className="flex w-full items-center justify-between rounded-2xl border-2 border-rose-300 bg-[#FFE4EC] px-3.5 py-2.5 text-left text-xs font-black text-rose-900 active:scale-[0.99] cursor-pointer dark:border-rose-800 dark:bg-rose-950/55 dark:text-rose-200"
                >
                  <span className="inline-flex items-center gap-2">
                    <Gift className="size-4 text-rose-500" />
                    <span>
                      Bạn có {claimableQuestsCount} mốc thói quen chờ nhận điểm!
                    </span>
                  </span>
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] text-white">
                    Nhận
                  </span>
                </button>
              )}

              {/* Thanh tiến độ tới mốc TingVí Pro 7 ngày */}
              <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-[#FEF3C7]/75 via-card to-[#E8FBF3]/60 p-3 space-y-2 dark:border-amber-900/60 dark:from-amber-950/35">
                <div className="flex items-center justify-between gap-2 text-xs font-black">
                  <span className="text-foreground">
                    {proProgress.canRedeem
                      ? "🎉 Đã đủ điểm đổi TingVí Pro 7 ngày!"
                      : (
                        <>
                          Còn thiếu{" "}
                          <TingPointBadge points={proProgress.remaining} size="sm" />{" "}
                          để đổi Pro 7 ngày
                        </>
                      )}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <TingPointBadge points={proProgress.current} size="sm" />
                    <span className="text-muted-foreground">/</span>
                    <TingPointBadge points={proProgress.target} size="sm" />
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-500"
                    style={{ width: `${proProgress.percent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                  <span>🛡️ Khiên giữ chuỗi: {streakFreezes}</span>
                  <span>
                    🧧 Lì xì 20K:{" "}
                    <strong
                      className={cn(
                        cashStatus.available
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground"
                      )}
                    >
                      {cashStatus.available ? "Đang mở" : "Tạm khóa"}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 4 Món Đổi quà gọn, lịch sự */}
              <div className="space-y-2">
                {REWARD_SHOP_ITEMS.map((item) => {
                  const isProDay =
                    item.code === "pro_7d" || item.code === "pro_30d";
                  const isCash = item.code === "cash_20k";
                  const blockedLifetime = isProDay && isLifetime;
                  const blockedCash = isCash && !cashStatus.available;
                  const enough = tingCoins >= item.points;
                  const busy = redeemingCode === item.code;

                  return (
                    <div
                      key={item.code}
                      className={cn(
                        "flex flex-col gap-2 rounded-2xl border-2 bg-card p-3",
                        blockedCash
                          ? "border-border/80 bg-muted/20"
                          : "border-border"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span
                            className={cn(
                              "flex size-10 shrink-0 items-center justify-center rounded-2xl text-xl",
                              item.code === "streak_freeze_1x"
                                ? "bg-sky-100 dark:bg-sky-950/70"
                                : item.code === "pro_7d" || item.code === "pro_30d"
                                  ? "bg-violet-100 dark:bg-violet-950/70"
                                  : "bg-amber-100 dark:bg-amber-950/70"
                            )}
                          >
                            {item.emoji}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-black text-foreground">
                                {item.title}
                              </p>
                              {blockedCash ? (
                                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-slate-200/90 px-1.5 py-0.5 text-[9px] font-black text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  <Lock className="size-2.5" />
                                  {cashStatus.lockedByBudget
                                    ? "Quỹ đang khóa"
                                    : "Chưa mở khóa"}
                                </span>
                              ) : item.badge ? (
                                <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-black text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                  {item.badge}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug text-muted-foreground">
                              {item.description}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant={
                            enough && !blockedLifetime && !blockedCash
                              ? "default"
                              : "outline"
                          }
                          disabled={
                            Boolean(redeemingCode) ||
                            blockedLifetime ||
                            blockedCash ||
                            !enough
                          }
                          onClick={() => void handleRedeem(item)}
                          aria-label={
                            blockedLifetime
                              ? `${item.title}: Trọn đời`
                              : blockedCash
                                ? `${item.title}: Tạm khóa`
                                : enough
                                  ? `Đổi ${item.title} bằng ${item.points} Điểm Ting`
                                  : `Thiếu ${item.points - tingCoins} Điểm Ting để đổi ${item.title}`
                          }
                          className="shrink-0 gap-1.5 rounded-full px-2.5 tabular-nums"
                        >
                          {busy ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : blockedLifetime ? (
                            "Trọn đời"
                          ) : blockedCash ? (
                            <>
                              <Lock className="size-3" />
                              <span>Đang khóa</span>
                            </>
                          ) : enough ? (
                            <>
                              <span>Đổi</span>
                              <TingCoinIcon size={17} />
                              <span>{item.points}</span>
                            </>
                          ) : (
                            <>
                              <span>Thiếu</span>
                              <TingCoinIcon size={17} />
                              <span>{item.points - tingCoins}</span>
                            </>
                          )}
                        </Button>
                      </div>
                      {blockedCash && cashStatus.reason && (
                        <p className="rounded-xl bg-muted/60 px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground">
                          🔒 {cashStatus.reason}
                        </p>
                      )}
                      {!enough && !blockedLifetime && !blockedCash && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              Đang có <TingPointBadge points={tingCoins} size="sm" />
                            </span>
                            <span className="inline-flex items-center gap-1">
                              Cần <TingPointBadge points={item.points} size="sm" />
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500"
                              style={{
                                width: `${Math.min(100, (tingCoins / item.points) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mục thu gọn: Cách kiếm điểm nhanh */}
              <div className="rounded-2xl border-2 border-border bg-muted/25">
                <button
                  type="button"
                  onClick={() => setTipsOpen((v) => !v)}
                  className="flex min-h-10 w-full items-center justify-between px-3 py-2 text-xs font-black text-foreground cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-amber-500" />
                    Cách kiếm điểm nhanh
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-4 text-muted-foreground transition-transform",
                      tipsOpen && "rotate-180"
                    )}
                  />
                </button>
                {tipsOpen && (
                  <div className="space-y-1.5 border-t border-border/60 px-3 py-2.5">
                    {EARN_POINTS_TIPS.map((tip) => (
                      <div
                        key={tip.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold text-foreground">
                          {tip.emoji} {tip.title}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {(tip.id === "log_tx"
                            ? [5, 10]
                            : tip.id === "pay_bill"
                              ? [10]
                              : tip.id === "under_budget"
                                ? [15]
                                : [20]
                          ).map((points) => (
                            <TingPointBadge
                              key={points}
                              points={points}
                              size="sm"
                            />
                          ))}
                        </span>
                      </div>
                    ))}
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setRewardShopOpen(false);
                        openQuests();
                      }}
                      className="mt-1.5 w-full"
                    >
                      <Gift className="size-3.5 text-rose-500" />
                      Mở bảng nhiệm vụ hôm nay
                    </Button>
                  </div>
                )}
              </div>

              {/* Mục thu gọn: Lịch sử đã đổi */}
              <div className="rounded-2xl border-2 border-border bg-muted/25">
                <button
                  type="button"
                  onClick={() => setHistoryOpen((v) => !v)}
                  className="flex min-h-10 w-full items-center justify-between px-3 py-2 text-xs font-black text-foreground cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <History className="size-3.5 text-sky-500" />
                    Lịch sử đã đổi ({history.length})
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-4 text-muted-foreground transition-transform",
                      historyOpen && "rotate-180"
                    )}
                  />
                </button>
                {historyOpen && (
                  <div className="border-t border-border/60 px-3 py-2.5 space-y-1.5">
                    {history.length === 0 ? (
                      <p className="text-xs font-bold text-muted-foreground">
                        Chưa có lượt đổi quà nào.
                      </p>
                    ) : (
                      history.map((row) => (
                        <div
                          key={row.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-foreground">
                              {row.reward_label}
                            </p>
                            <p className="text-[10px] font-semibold text-muted-foreground">
                              {formatShortDate(row.created_at)}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-0.5">
                            <span className="text-xs font-black text-rose-600 dark:text-rose-300">
                              −
                            </span>
                            <TingPointBadge
                              points={row.points_spent}
                              size="sm"
                              className="text-rose-700 dark:text-rose-200"
                            />
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
          <DialogContent className="max-h-[90dvh] flex flex-col overflow-y-auto rounded-3xl p-4 sm:max-w-sm">
            <DialogHeader className="text-left">
              <DialogTitle className="text-base font-black">
                Đổi quà thật nhanh
              </DialogTitle>
              <DialogDescription className="text-xs font-semibold">
                Ba điều cần biết về Điểm Ting:
              </DialogDescription>
            </DialogHeader>
            <ul className="space-y-2 text-xs font-bold leading-relaxed text-foreground">
              <li className="rounded-2xl bg-muted/50 p-3">
                Ghi chi tiêu mỗi ngày để nhận Điểm Ting.
              </li>
              <li className="rounded-2xl bg-muted/50 p-3">
                Dùng điểm quay thưởng hoặc đổi TingVí Pro, Khiên giữ chuỗi và Lì xì 20.000đ.
              </li>
              <li className="rounded-2xl bg-muted/50 p-3">
                Yêu cầu nhận Lì xì chuyển khoản sẽ hiện trạng thái ngay trong ứng dụng.
              </li>
            </ul>
            <Button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-full font-black"
            >
              Đã hiểu
            </Button>
          </DialogContent>
        </Dialog>

        <PayoutClaimDialog
          open={Boolean(claimTarget)}
          onOpenChange={(open) => {
            if (!open) setClaimTarget(null);
          }}
          target={claimTarget}
          savedBank={savedBank}
          onSubmitted={(_created, msg) => {
            setFeedback({ type: "success", text: msg });
            void loadShop();
            window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
