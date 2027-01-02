"use client";

import * as React from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ChevronDown,
  Crown,
  Disc3,
  Flame,
  Gift,
  HelpCircle,
  History,
  Loader2,
  Lock,
  PenLine,
  Shield,
  Sparkles,
  Target,
  X,
  Zap,
} from "lucide-react";
import { cn } from "cn";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import {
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
  DialogClose,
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
import { TingCoinIcon } from "./ting-coin-badge";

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
  reason: "Mở tự động khi quỹ thưởng đủ điều kiện.",
  remainingBudgetVnd: 0,
  remainingWeeklyVnd: 0,
};

function RewardItemIcon({ code }: { code: RewardCode }) {
  if (code === "streak_freeze_1x") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-600 dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-300">
        <Shield className="size-4.5" strokeWidth={1.9} />
      </span>
    );
  }
  if (code === "pro_7d") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-600 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300">
        <Zap className="size-4.5" strokeWidth={1.9} />
      </span>
    );
  }
  if (code === "pro_30d") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-600 dark:border-indigo-400/25 dark:bg-indigo-400/10 dark:text-indigo-300">
        <Crown className="size-4.5" strokeWidth={1.9} />
      </span>
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
      <Banknote className="size-4.5" strokeWidth={1.9} />
    </span>
  );
}

function EarnTipIcon({ id }: { id: string }) {
  if (id === "log_tx") {
    return <PenLine className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={1.9} />;
  }
  if (id === "pay_bill") {
    return <CheckCircle2 className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" strokeWidth={1.9} />;
  }
  if (id === "under_budget") {
    return <Target className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" strokeWidth={1.9} />;
  }
  return <Flame className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" strokeWidth={1.9} />;
}

export function RewardShopDialog() {
  const { refreshProStatus } = usePro();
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
        text: json.message || `Đã đổi thành công ${item.title}.`,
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

  return (
    <Dialog open={rewardShopOpen} onOpenChange={setRewardShopOpen}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col overflow-hidden p-0 pb-0 md:max-w-[420px] md:p-0"
      >
        {/* Header gọn 1 dòng + Banner số dư mảnh + Tabs đồng nhất Lucide */}
        <div className="shrink-0 space-y-2 px-4 pt-1 pb-2.5 md:px-5 md:pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <DialogHeader className="min-w-0 flex-row items-center gap-2 space-y-0">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300">
                <Crown className="size-4" strokeWidth={1.9} />
              </span>
              <DialogTitle className="truncate text-[15px] font-bold tracking-tight text-foreground">
                Cửa hàng Điểm Ting
              </DialogTitle>
              <DialogDescription className="sr-only">
                Quay thưởng và đổi quà bằng Điểm Ting
              </DialogDescription>
            </DialogHeader>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                aria-label="Hướng dẫn Điểm Ting"
                title="Hướng dẫn Điểm Ting"
                className="inline-flex size-8 items-center justify-center rounded-full border border-border/80 bg-muted/40 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer"
              >
                <HelpCircle className="size-4" strokeWidth={1.9} />
              </button>
              <DialogClose
                aria-label="Đóng"
                className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95 cursor-pointer"
              >
                <X className="size-4" strokeWidth={2} />
              </DialogClose>
            </div>
          </div>

          {/* Banner số dư mảnh & tinh gọn */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-3.5 py-2.5 text-white shadow-xs dark:border-emerald-500/20 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900">
            <div className="flex min-w-0 items-center gap-2">
              <TingCoinIcon size={20} />
              <span className="truncate text-sm font-extrabold tracking-tight tabular-nums">
                {tingCoins}{" "}
                <span className="font-semibold text-white/90">Điểm Ting</span>
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-xs tabular-nums">
              <Shield className="size-3.5 text-sky-200" strokeWidth={2} />
              <span>
                Khiên giữ chuỗi: <strong className="font-bold text-white">{streakFreezes}</strong>
              </span>
            </span>
          </div>

          {/* 2 tab gọn: Vòng quay · Đổi quà */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-muted/60 p-1"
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
                "inline-flex min-h-8.5 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                tab === "wheel"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Disc3 className="size-3.5" strokeWidth={2} />
              <span>Vòng quay</span>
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
                "inline-flex min-h-8.5 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                tab === "pro"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Gift className="size-3.5" strokeWidth={2} />
              <span>Đổi quà</span>
            </button>
          </div>
        </div>

        {/* Nội dung cuộn mượt */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-2.5 px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] md:px-5">
          {feedback && (
            <Alert
              variant={feedback.type === "error" ? "destructive" : "default"}
              className={cn(
                "rounded-xl border py-2.5",
                feedback.type === "success" &&
                  "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-100"
              )}
            >
              {feedback.type === "error" ? (
                <AlertCircle className="size-4" strokeWidth={1.9} />
              ) : (
                <CheckCircle2
                  className="size-4 text-emerald-600 dark:text-emerald-400"
                  strokeWidth={1.9}
                />
              )}
              <AlertDescription className="text-xs font-semibold leading-snug">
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
              {/* Lối tắt nhận điểm nhiệm vụ nếu đang có mốc chờ */}
              {claimableQuestsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRewardShopOpen(false);
                    openQuests();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-left text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-500/12 active:scale-[0.99] cursor-pointer dark:border-emerald-500/25 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Sparkles
                      className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      strokeWidth={2}
                    />
                    <span className="truncate">
                      Có {claimableQuestsCount} mốc thói quen chờ nhận điểm
                    </span>
                  </span>
                  <span className="shrink-0 rounded-lg bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    Nhận
                  </span>
                </button>
              )}

              {/* 4 Thẻ Đổi quà sạch, không lặp số dư, không cắt chữ */}
              <div className="space-y-2.5">
                {REWARD_SHOP_ITEMS.map((item) => {
                  const isProDay =
                    item.code === "pro_7d" || item.code === "pro_30d";
                  const isCash = item.code === "cash_20k";
                  const blockedLifetime = isProDay && isLifetime;
                  const blockedCash = isCash && !cashStatus.available;
                  const enough = tingCoins >= item.points;
                  const busy = redeemingCode === item.code;
                  const missingPoints = Math.max(0, item.points - tingCoins);

                  return (
                    <div
                      key={item.code}
                      className={cn(
                        "rounded-2xl border p-3.5 transition-colors",
                        blockedCash
                          ? "border-border/70 bg-muted/25"
                          : "border-border/80 bg-card"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <RewardItemIcon code={item.code} />

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-[13.5px] font-bold leading-snug text-foreground">
                                {item.title}
                              </p>
                              {blockedCash ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                  <Lock className="size-2.5" strokeWidth={2} />
                                  Tạm khóa
                                </span>
                              ) : item.badge && item.code === "pro_7d" ? (
                                <span className="shrink-0 rounded-full bg-violet-500/12 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">
                                  {item.badge}
                                </span>
                              ) : null}
                            </div>

                            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                              {item.description}
                            </p>

                            {blockedCash && (
                              <p className="pt-0.5 inline-flex items-start gap-1 text-[11px] font-medium leading-snug text-muted-foreground">
                                <Lock
                                  className="mt-0.5 size-3 shrink-0"
                                  strokeWidth={2}
                                />
                                <span>
                                  {cashStatus.reason ||
                                    "Mở tự động khi quỹ thưởng đủ điều kiện."}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                          {blockedLifetime ? (
                            <span className="inline-flex h-8 items-center rounded-xl border border-border bg-muted/60 px-2.5 text-xs font-semibold text-muted-foreground">
                              Trọn đời
                            </span>
                          ) : blockedCash ? (
                            <button
                              type="button"
                              disabled
                              aria-label={`${item.title}: Tạm khóa`}
                              className="inline-flex h-8 items-center gap-1 rounded-xl border border-border/80 bg-muted/70 px-2.5 text-xs font-semibold text-muted-foreground cursor-not-allowed tabular-nums"
                            >
                              <Lock className="size-3" strokeWidth={2} />
                              <span>{item.points}đ</span>
                            </button>
                          ) : enough ? (
                            <Button
                              type="button"
                              size="sm"
                              disabled={Boolean(redeemingCode)}
                              onClick={() => void handleRedeem(item)}
                              aria-label={`Đổi ${item.title} bằng ${item.points} Điểm Ting`}
                              className="h-8 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 tabular-nums"
                            >
                              {busy ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <span>Đổi · {item.points}đ</span>
                              )}
                            </Button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled
                                aria-label={`Thiếu ${missingPoints} Điểm Ting để đổi ${item.title}`}
                                className="inline-flex h-8 items-center rounded-xl border border-border/80 bg-muted/75 px-3 text-xs font-bold text-muted-foreground cursor-not-allowed tabular-nums"
                              >
                                {item.points}đ
                              </button>
                              <span className="text-[10.5px] font-medium text-muted-foreground tabular-nums">
                                Thiếu {missingPoints}đ
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mục thu gọn: Cách kiếm điểm nhanh */}
              <div className="rounded-xl border border-border/80 bg-muted/20">
                <button
                  type="button"
                  onClick={() => setTipsOpen((v) => !v)}
                  className="flex min-h-10 w-full items-center justify-between px-3 py-2 text-xs font-semibold text-foreground cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Sparkles
                      className="size-3.5 text-amber-500"
                      strokeWidth={1.9}
                    />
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
                  <div className="space-y-2 border-t border-border/60 px-3 py-2.5">
                    {EARN_POINTS_TIPS.map((tip) => (
                      <div
                        key={tip.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="inline-flex min-w-0 items-center gap-2 font-medium text-foreground">
                          <EarnTipIcon id={tip.id} />
                          <span className="truncate">{tip.title}</span>
                        </span>
                        <span className="shrink-0 text-[11px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {tip.rewardLabel}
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
                      className="mt-1 w-full rounded-xl text-xs font-semibold"
                    >
                      <Gift className="size-3.5" strokeWidth={1.9} />
                      Mở bảng nhiệm vụ hôm nay
                    </Button>
                  </div>
                )}
              </div>

              {/* Mục thu gọn: Lịch sử đã đổi */}
              <div className="rounded-xl border border-border/80 bg-muted/20">
                <button
                  type="button"
                  onClick={() => setHistoryOpen((v) => !v)}
                  className="flex min-h-10 w-full items-center justify-between px-3 py-2 text-xs font-semibold text-foreground cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <History
                      className="size-3.5 text-sky-500"
                      strokeWidth={1.9}
                    />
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
                  <div className="space-y-2 border-t border-border/60 px-3 py-2.5">
                    {history.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Chưa có lượt đổi quà nào.
                      </p>
                    ) : (
                      history.map((row) => (
                        <div
                          key={row.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {row.reward_label}
                            </p>
                            <p className="text-[10.5px] text-muted-foreground">
                              {formatShortDate(row.created_at)}
                            </p>
                          </div>
                          <span className="shrink-0 font-bold text-rose-600 tabular-nums dark:text-rose-400">
                            -{row.points_spent}đ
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

        {/* Hộp thoại hướng dẫn ngắn gọn */}
        <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
          <DialogContent className="flex max-h-[85dvh] flex-col overflow-y-auto rounded-3xl p-4 sm:max-w-sm">
            <DialogHeader className="text-left">
              <DialogTitle className="text-base font-bold">
                Cách dùng Điểm Ting
              </DialogTitle>
              <DialogDescription className="text-xs">
                Ba điểm chính bạn cần biết:
              </DialogDescription>
            </DialogHeader>
            <ul className="space-y-2 text-xs leading-relaxed text-foreground">
              <li className="rounded-xl border border-border/70 bg-muted/35 p-3">
                Ghi chi tiêu đều đặn mỗi ngày để tích lũy Điểm Ting.
              </li>
              <li className="rounded-xl border border-border/70 bg-muted/35 p-3">
                Dùng điểm để quay thưởng hoặc đổi Khiên giữ chuỗi, TingVí Pro và
                Lì xì 20.000đ.
              </li>
              <li className="rounded-xl border border-border/70 bg-muted/35 p-3">
                Trạng thái yêu cầu chuyển khoản Lì xì hiển thị trực tiếp trong
                tab Vòng quay.
              </li>
            </ul>
            <Button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-full rounded-xl font-bold"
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
