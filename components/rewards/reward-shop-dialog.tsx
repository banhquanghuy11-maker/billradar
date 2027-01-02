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
  PenLine,
  RotateCw,
  Shield,
  Sparkles,
  Target,
  X,
  Zap,
} from "lucide-react";
import { cn } from "cn";
import { playPiggyComplete } from "@/src/lib/chibi-sound";
import { EARN_POINTS_TIPS } from "@/src/lib/reward-shop";
import {
  CANONICAL_WHEEL_SLICES,
  DEFAULT_DAILY_SPIN_LIMIT,
  DEFAULT_SPIN_COST_POINTS,
  REDEEM_CATALOG,
  type RedeemApiSuccessDTO,
  type RedeemCatalogItem,
  type RedeemRewardCode,
  type RewardStoreStateDTO,
  type SpinApiSuccessDTO,
} from "@/src/lib/reward-store";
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
import { Skeleton } from "@/components/ui/skeleton";
import { LuckyWheel } from "./lucky-wheel";
import {
  PayoutClaimDialog,
  type PayoutClaimTarget,
} from "./payout-claim-dialog";
import { TingCoinIcon } from "./ting-coin-badge";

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

function formatPointsLabel(points: number): string {
  return `${points.toLocaleString("vi-VN")}đ`;
}

function RedeemItemIcon({ code }: { code: RedeemRewardCode }) {
  if (code === "streak_freeze_1x") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
        <Shield className="size-4.5" strokeWidth={1.9} />
      </span>
    );
  }
  if (code === "pro_7d") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
        <Zap className="size-4.5" strokeWidth={1.9} />
      </span>
    );
  }
  if (code === "pro_30d") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
        <Crown className="size-4.5" strokeWidth={1.9} />
      </span>
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
      <Banknote className="size-4.5" strokeWidth={1.9} />
    </span>
  );
}

function EarnTipIcon({ id }: { id: string }) {
  if (id === "log_tx") {
    return (
      <PenLine
        className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
        strokeWidth={1.9}
      />
    );
  }
  if (id === "pay_bill") {
    return (
      <CheckCircle2
        className="size-3.5 shrink-0 text-teal-600 dark:text-teal-400"
        strokeWidth={1.9}
      />
    );
  }
  if (id === "under_budget") {
    return (
      <Target
        className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400"
        strokeWidth={1.9}
      />
    );
  }
  return (
    <Flame
      className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
      strokeWidth={1.9}
    />
  );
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
  const [store, setStore] = React.useState<RewardStoreStateDTO | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [redeemingCode, setRedeemingCode] =
    React.useState<RedeemRewardCode | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [claimTarget, setClaimTarget] =
    React.useState<PayoutClaimTarget | null>(null);
  const [tipsOpen, setTipsOpen] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);

  const loadStore = React.useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const res = await fetch("/api/rewards/store", { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as
          | (RewardStoreStateDTO & { error?: string })
          | null;

        if (!res.ok || !json || !Array.isArray(json.prizes)) {
          setLoadError(
            json?.error || "Chưa tải được Cửa hàng Điểm Ting, bạn thử lại nhé."
          );
          return;
        }

        setStore(json);
        setLoadError(null);
        syncRewardBalances({
          tingCoins: json.ting_coins,
          streakFreezes: json.streak_freezes,
        });
      } catch {
        setLoadError(
          "Không có kết nối mạng. Kiểm tra lại Wi-Fi/4G rồi thử lại nhé."
        );
      } finally {
        setLoading(false);
      }
    },
    [syncRewardBalances]
  );

  React.useEffect(() => {
    setTab(rewardShopTab);
  }, [rewardShopTab]);

  React.useEffect(() => {
    if (rewardShopOpen) {
      setTab(rewardShopTab);
      setFeedback(null);
      setLoadError(null);
      void loadStore();
    }
  }, [rewardShopOpen, rewardShopTab, loadStore]);

  async function handleSpinCommitted(result: SpinApiSuccessDTO) {
    syncRewardBalances({
      tingCoins: result.ting_coins,
      streakFreezes: result.streak_freezes,
    });

    setStore((prev) => {
      if (!prev) return prev;
      const nextUnclaimed = result.requires_payout
        ? [
            {
              source: "spin" as const,
              id: result.spin_id,
              prize_code: result.prize_code,
              prize_label: result.prize_label,
              amount_vnd: result.value_amount || 20_000,
              created_at: new Date().toISOString(),
            },
            ...prev.unclaimed_payouts,
          ]
        : prev.unclaimed_payouts;

      return {
        ...prev,
        ting_coins: result.ting_coins,
        streak_freezes: result.streak_freezes,
        plan: result.plan,
        is_pro: result.plan === "pro" || prev.is_pro,
        pro_expires_at: result.pro_expires_at,
        spins_today: result.spins_today,
        daily_spin_limit: result.daily_spin_limit,
        remaining_spins_today: result.remaining_spins_today,
        unclaimed_payouts: nextUnclaimed,
      };
    });

    if (result.prize_type === "pro_days") {
      await refreshProStatus();
    }
    window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
    void loadStore({ silent: true });
  }

  async function handleRedeem(item: RedeemCatalogItem) {
    if (redeemingCode) return;
    setRedeemingCode(item.code);
    setFeedback(null);
    try {
      const res = await fetch("/api/rewards/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reward_code: item.code }),
      });
      const json = (await res.json().catch(() => null)) as
        | RedeemApiSuccessDTO
        | { ok: false; code?: string; error?: string }
        | null;

      if (!res.ok || !json || !json.ok) {
        setFeedback({
          type: "error",
          text:
            (json && "error" in json && json.error) ||
            "Chưa thể đổi quà lúc này, bạn thử lại nhé.",
        });
        return;
      }

      syncRewardBalances({
        tingCoins: json.ting_coins,
        streakFreezes: json.streak_freezes,
      });

      setStore((prev) => {
        if (!prev) return prev;
        const nextUnclaimed = json.requires_payout
          ? [
              {
                source: "redemption" as const,
                id: json.redemption_id,
                prize_code: "cash_20k",
                prize_label: json.reward_label,
                amount_vnd: json.cash_value_vnd || 20_000,
                created_at: json.redemption.created_at,
              },
              ...prev.unclaimed_payouts,
            ]
          : prev.unclaimed_payouts;

        return {
          ...prev,
          ting_coins: json.ting_coins,
          streak_freezes: json.streak_freezes,
          plan: json.plan,
          is_pro: json.is_pro,
          pro_expires_at: json.pro_expires_at,
          unclaimed_payouts: nextUnclaimed,
          redemption_history: [
            json.redemption,
            ...prev.redemption_history.slice(0, 19),
          ],
        };
      });

      playPiggyComplete();
      triggerSparkleBurst();

      setFeedback({
        type: "success",
        text: json.message || `Đã đổi thành công ${item.title}.`,
      });

      if (item.code === "pro_7d" || item.code === "pro_30d") {
        await refreshProStatus();
      }
      if (json.requires_payout && json.redemption_id) {
        setClaimTarget({
          source: "redemption",
          id: json.redemption_id,
          prizeLabel: json.reward_label,
          amountVnd: json.cash_value_vnd || 20_000,
        });
      }
      window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
      void loadStore({ silent: true });
    } catch {
      setFeedback({
        type: "error",
        text: "Không có kết nối mạng. Kiểm tra lại Wi-Fi/4G rồi thử lại nhé.",
      });
    } finally {
      setRedeemingCode(null);
    }
  }

  const displayCoins = store ? store.ting_coins : tingCoins;
  const displayFreezes = store ? store.streak_freezes : streakFreezes;
  const redeemItems = store?.redeem_items ?? [...REDEEM_CATALOG];
  const fallbackStore: RewardStoreStateDTO = store ?? {
    ting_coins: tingCoins,
    streak_freezes: streakFreezes,
    plan: "free",
    is_pro: false,
    is_lifetime: false,
    pro_expires_at: null,
    spin_cost_points: DEFAULT_SPIN_COST_POINTS,
    daily_spin_limit: DEFAULT_DAILY_SPIN_LIMIT,
    spins_today: 0,
    remaining_spins_today: DEFAULT_DAILY_SPIN_LIMIT,
    allow_cash_redeem: false,
    prizes: [...CANONICAL_WHEEL_SLICES],
    redeem_items: [...REDEEM_CATALOG],
    unclaimed_payouts: [],
    payout_requests: [],
    redemption_history: [],
    saved_bank: {
      bank_bin: null,
      bank_account_no: null,
      bank_account_name: null,
    },
  };

  return (
    <Dialog open={rewardShopOpen} onOpenChange={setRewardShopOpen}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col overflow-hidden p-0 pb-0 md:max-w-[420px] md:p-0"
      >
        {/* Header gọn + Thẻ số dư xanh lục bảo + 2 Tab Lucide nét mảnh */}
        <div className="shrink-0 space-y-2.5 px-4 pt-2 pb-2.5 md:px-5 md:pt-4">
          <div className="flex items-center justify-between gap-2">
            <DialogHeader className="min-w-0 flex-row items-center gap-2 space-y-0">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300">
                <Crown className="size-4" strokeWidth={1.9} />
              </span>
              <DialogTitle className="truncate text-[15px] font-bold tracking-tight text-foreground">
                Cửa hàng Điểm Ting
              </DialogTitle>
              <DialogDescription className="sr-only">
                Vòng quay và đổi quà bằng Điểm Ting
              </DialogDescription>
            </DialogHeader>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                aria-label="Hướng dẫn tích điểm"
                title="Hướng dẫn tích điểm"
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

          {/* Thẻ số dư gradient xanh lục bảo đồng bộ TingVí 2.0 */}
          <div className="relative overflow-hidden flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-3.5 py-3 text-white shadow-[0_8px_20px_-8px_rgba(6,78,59,0.5)] ring-1 ring-inset ring-white/15">
            <div className="flex min-w-0 items-center gap-2">
              <TingCoinIcon size={20} />
              <span className="truncate text-sm font-bold tracking-tight tabular-nums">
                {displayCoins.toLocaleString("vi-VN")}{" "}
                <span className="font-medium text-emerald-100/85">Điểm Ting</span>
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-medium text-white/95 ring-1 ring-inset ring-white/18 backdrop-blur-sm tabular-nums">
              <Shield className="size-3.5 text-teal-200" strokeWidth={2} />
              <span>
                Khiên:{" "}
                <strong className="font-semibold text-white">{displayFreezes}</strong>
              </span>
            </span>
          </div>

          {/* 2 tab segmented sạch chuẩn TingVí 2.0 */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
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
                "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-xs transition-all cursor-pointer",
                tab === "wheel"
                  ? "bg-white font-semibold text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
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
                "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-xs transition-all cursor-pointer",
                tab === "pro"
                  ? "bg-white font-semibold text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              )}
            >
              <Gift className="size-3.5" strokeWidth={2} />
              <span>Đổi quà</span>
            </button>
          </div>
        </div>

        {/* Nội dung chính */}
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-y-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] md:px-5">
          {feedback && (
            <Alert
              variant={feedback.type === "error" ? "destructive" : "default"}
              className={cn(
                "rounded-xl border py-2.5",
                feedback.type === "success" &&
                  "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100"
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

          {loading && !store ? (
            <div className="space-y-3 py-3">
              <Skeleton className="h-9 w-full rounded-xl" />
              <Skeleton className="mx-auto size-[268px] rounded-full" />
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>
          ) : loadError && !store ? (
            <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/25 px-4 py-8 text-center">
              <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-400">
                <AlertCircle className="size-5" strokeWidth={1.9} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">
                  Chưa tải được Cửa hàng Điểm Ting
                </p>
                <p className="mx-auto max-w-[260px] text-xs leading-relaxed text-muted-foreground">
                  {loadError}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => void loadStore()}
                className="rounded-xl px-4 font-bold"
              >
                <RotateCw className="size-3.5" strokeWidth={2} />
                <span>Thử lại</span>
              </Button>
            </div>
          ) : tab === "wheel" ? (
            <LuckyWheel
              store={fallbackStore}
              onSpinCommitted={handleSpinCommitted}
              onOpenPayoutClaim={(target) => setClaimTarget(target)}
            />
          ) : (
            <>
              {claimableQuestsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRewardShopOpen(false);
                    openQuests();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-left text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-500/12 active:scale-[0.99] cursor-pointer dark:bg-emerald-950/40 dark:text-emerald-200"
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

              {/* Danh sách 4 món Đổi quà sạch, không cắt chữ, không lặp số dư, không hiện số suất */}
              <div className="space-y-2.5">
                {redeemItems.map((item) => {
                  const isProDay =
                    item.code === "pro_7d" || item.code === "pro_30d";
                  const isCash = item.code === "cash_20k";
                  const blockedLifetime = isProDay && fallbackStore.is_lifetime;
                  const blockedCash = isCash && !fallbackStore.allow_cash_redeem;
                  const enough = displayCoins >= item.points;
                  const missing = Math.max(0, item.points - displayCoins);
                  const busy = redeemingCode === item.code;

                  return (
                    <div
                      key={item.code}
                      className={cn(
                        "rounded-2xl border p-3.5 transition-colors",
                        blockedCash
                          ? "border-slate-200/60 bg-slate-50/70 dark:border-white/6 dark:bg-slate-800/30"
                          : "border-slate-200/70 bg-white shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] dark:border-white/8 dark:bg-[#131A26] dark:shadow-none"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <RedeemItemIcon code={item.code} />

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-[13.5px] font-bold leading-snug text-foreground">
                                {item.title}
                              </p>
                              {item.badge && item.code === "pro_7d" && (
                                <span className="shrink-0 rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                          {blockedLifetime ? (
                            <span className="inline-flex h-8 items-center rounded-xl border border-border bg-muted/60 px-2.5 text-xs font-semibold text-muted-foreground">
                              Trọn đời
                            </span>
                          ) : blockedCash ? (
                            <span className="inline-flex max-w-[132px] items-center justify-center rounded-xl border border-border/80 bg-muted/70 px-2.5 py-1.5 text-center text-[11px] font-semibold leading-tight text-muted-foreground">
                              Tạm mở theo quỹ tháng
                            </span>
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
                                <span>Đổi · {formatPointsLabel(item.points)}</span>
                              )}
                            </Button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled
                                aria-label={`Cần thêm ${missing} Điểm Ting để đổi ${item.title}`}
                                className="inline-flex h-8 items-center rounded-xl border border-border/80 bg-muted/75 px-3 text-xs font-bold text-muted-foreground cursor-not-allowed tabular-nums"
                              >
                                {formatPointsLabel(item.points)}
                              </button>
                              <span className="text-[10.5px] font-medium text-muted-foreground tabular-nums">
                                Thiếu {formatPointsLabel(missing)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cách kiếm điểm nhanh (thu gọn) */}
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
                      Mở nhiệm vụ hôm nay
                    </Button>
                  </div>
                )}
              </div>

              {/* Lịch sử đã đổi (thu gọn) */}
              <div className="rounded-xl border border-border/80 bg-muted/20">
                <button
                  type="button"
                  onClick={() => setHistoryOpen((v) => !v)}
                  className="flex min-h-10 w-full items-center justify-between px-3 py-2 text-xs font-semibold text-foreground cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <History
                      className="size-3.5 text-teal-600 dark:text-teal-400"
                      strokeWidth={1.9}
                    />
                    Lịch sử đã đổi ({fallbackStore.redemption_history.length})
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
                    {fallbackStore.redemption_history.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Chưa có lượt đổi quà nào.
                      </p>
                    ) : (
                      fallbackStore.redemption_history.map((row) => (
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
                            -{formatPointsLabel(row.points_spent)}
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

        {/* Hộp thoại hướng dẫn tích điểm ngắn gọn (mở từ nút ?) */}
        <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
          <DialogContent className="flex max-h-[85dvh] flex-col overflow-y-auto rounded-3xl p-4 sm:max-w-sm">
            <DialogHeader className="text-left">
              <DialogTitle className="text-base font-bold">
                Cách tích &amp; dùng Điểm Ting
              </DialogTitle>
              <DialogDescription className="text-xs">
                Tóm tắt nhanh trong 3 dòng:
              </DialogDescription>
            </DialogHeader>
            <ul className="space-y-2 text-xs leading-relaxed text-foreground">
              <li className="rounded-xl border border-border/70 bg-muted/35 p-3">
                Ghi chi tiêu hằng ngày, đóng hóa đơn đúng hạn và giữ chuỗi ngày
                để nhận Điểm Ting tự động.
              </li>
              <li className="rounded-xl border border-border/70 bg-muted/35 p-3">
                Dùng điểm để quay Vòng quay mỗi ngày hoặc đổi thẳng Khiên giữ
                chuỗi, TingVí Pro và Lì xì 20.000đ.
              </li>
              <li className="rounded-xl border border-border/70 bg-muted/35 p-3">
                Quà Lì xì 20.000đ được chuyển khoản trực tiếp qua VietQR vào 20h
                Chủ Nhật hằng tuần.
              </li>
            </ul>
            <Button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-full rounded-xl bg-emerald-600 font-bold text-white hover:bg-emerald-700"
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
          savedBank={fallbackStore.saved_bank}
          onSubmitted={(created, msg) => {
            setFeedback({ type: "success", text: msg });
            setStore((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                unclaimed_payouts: prev.unclaimed_payouts.filter((u) =>
                  u.source === "spin"
                    ? u.id !== created.spin_id
                    : u.id !== created.redemption_id
                ),
                payout_requests: [created, ...prev.payout_requests],
              };
            });
            window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
