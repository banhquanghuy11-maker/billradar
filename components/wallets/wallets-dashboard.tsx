"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Plus,
  RotateCw,
  Scale,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { readClientCache, writeClientCache } from "@/src/lib/client-cache";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { FREE_LIMITS } from "@/src/lib/pro-entitlements";
import {
  getVnMonthKey,
  getWalletVisual,
  type TransactionDTO,
  type WalletDTO,
} from "@/src/lib/wallets";
import { WeeklyWrappedDialog } from "@/components/insights/weekly-wrapped-dialog";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { usePro } from "@/components/pro/pro-context";
import { StoryShareDialog } from "@/components/recap/story-share-dialog";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryBudgetsSection } from "./category-budgets-section";
import { DebtsSection } from "./debts-section";
import { InstallmentsSection } from "./installments-section";
import { ReconcileWalletDialog } from "./reconcile-wallet-dialog";
import type { SixMonthTrendPoint } from "./six-month-trend-chart";
import { WalletFormDialog, WalletTransferDialog } from "./wallet-dialogs";
import { WalletStatsTab, type MonthlyTxSummary } from "./wallet-stats-tab";

type WalletSubTab = "wallets" | "installments" | "debts" | "stats";

const SUB_TABS: Array<{ id: WalletSubTab; label: string }> = [
  { id: "wallets", label: "Ví" },
  { id: "installments", label: "Trả góp" },
  { id: "debts", label: "Vay & Nợ" },
  { id: "stats", label: "Thống kê" },
];

interface WalletsCachePayload {
  wallets: WalletDTO[];
  summary: MonthlyTxSummary | null;
  sixMonthTrend: SixMonthTrendPoint[];
}

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function WalletTabUrlSync({
  onTabChange,
}: {
  onTabChange: (tab: WalletSubTab) => void;
}) {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  React.useEffect(() => {
    if (
      tabParam === "wallets" ||
      tabParam === "installments" ||
      tabParam === "debts" ||
      tabParam === "stats"
    ) {
      onTabChange(tabParam);
    } else if (tabParam === "piggy") {
      onTabChange("installments");
    }
  }, [tabParam, onTabChange]);

  return null;
}

export function WalletsDashboard() {
  const { isPro, openUpsell } = usePro();
  const { hideAmounts, toggleHideAmounts } = usePrivacy();

  const [activeTab, setActiveTab] = React.useState<WalletSubTab>("wallets");
  const [monthKey, setMonthKey] = React.useState<string>(() => getVnMonthKey());
  const [wallets, setWallets] = React.useState<WalletDTO[]>([]);
  const [summary, setSummary] = React.useState<MonthlyTxSummary | null>(null);
  const [sixMonthTrend, setSixMonthTrend] = React.useState<
    SixMonthTrendPoint[]
  >([]);

  const [loading, setLoading] = React.useState(true);
  const [loadingMonth, setLoadingMonth] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [walletDialogOpen, setWalletDialogOpen] = React.useState(false);
  const [editingWallet, setEditingWallet] = React.useState<WalletDTO | null>(
    null
  );
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [reconcileWalletId, setReconcileWalletId] = React.useState<string | null>(
    null
  );
  const [storyOpen, setStoryOpen] = React.useState(false);
  const [weeklyOpen, setWeeklyOpen] = React.useState(false);

  const handleSelectTab = React.useCallback((nextTab: WalletSubTab) => {
    setActiveTab(nextTab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      window.history.replaceState({}, "", `${url.pathname}?${url.searchParams.toString()}`);
    } catch {
      // Bỏ qua
    }
  }, []);

  const fetchMonthData = React.useCallback(
    async (targetMonth: string, isSwitch = false) => {
      const cacheKey = `tingvi:wallets:v2:${targetMonth}`;
      const cached = readClientCache<WalletsCachePayload>(cacheKey);
      if (cached) {
        setWallets(cached.wallets);
        setSummary(cached.summary);
        setSixMonthTrend(cached.sixMonthTrend);
        setLoading(false);
        setLoadingMonth(false);
      } else if (isSwitch) {
        setLoadingMonth(true);
      }

      try {
        const res = await fetch(
          `/api/transactions?month=${targetMonth}&trend=1`,
          { cache: "no-store" }
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          console.error("[WalletsDashboard] fetchMonthData error:", json);
          if (!cached) {
            setErrorMessage(
              toFriendlyErrorMessage(
                json?.error ?? { status: res.status },
                "Chưa tải được dữ liệu ví, bạn thử lại nhé."
              )
            );
          }
          return;
        }
        setErrorMessage(null);
        const nextWallets = (json.wallets ?? []) as WalletDTO[];
        const nextSummary = (json.summary ?? null) as MonthlyTxSummary | null;
        const nextTrend = Array.isArray(json.six_month_trend)
          ? (json.six_month_trend as SixMonthTrendPoint[])
          : [];

        setWallets(nextWallets);
        setSummary(nextSummary);
        setSixMonthTrend(nextTrend);
        writeClientCache<WalletsCachePayload>(cacheKey, {
          wallets: nextWallets,
          summary: nextSummary,
          sixMonthTrend: nextTrend,
        });
      } catch (err) {
        console.error("[WalletsDashboard] fetchMonthData network error:", err);
        if (!cached) {
          setErrorMessage(
            toFriendlyErrorMessage(
              err,
              "Chưa tải được dữ liệu ví, bạn thử lại nhé."
            )
          );
        }
      } finally {
        setLoading(false);
        setLoadingMonth(false);
      }
    },
    []
  );

  React.useEffect(() => {
    void fetchMonthData(monthKey, !loading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKey]);

  // Optimistic sync khi ghi giao dịch từ bất cứ đâu
  React.useEffect(() => {
    const onOptimistic = (event: Event) => {
      const tx = (event as CustomEvent<{ tx?: TransactionDTO }>).detail?.tx;
      if (!tx || !tx.wallet_id) return;
      const delta = tx.type === "income" ? tx.amount : -tx.amount;
      setWallets((prev) =>
        prev.map((w) =>
          w.id === tx.wallet_id ? { ...w, balance: w.balance + delta } : w
        )
      );
    };
    const onRefresh = () => void fetchMonthData(monthKey, false);

    window.addEventListener("tingvi:tx-optimistic", onOptimistic);
    window.addEventListener("tingvi:tx-confirmed", onRefresh);
    window.addEventListener("tingvi:tx-rollback", onRefresh);
    window.addEventListener("tingvi:tx-changed", onRefresh);
    window.addEventListener("tingvi:recurring-changed", onRefresh);
    window.addEventListener("tingvi:data-updated", onRefresh);
    return () => {
      window.removeEventListener("tingvi:tx-optimistic", onOptimistic);
      window.removeEventListener("tingvi:tx-confirmed", onRefresh);
      window.removeEventListener("tingvi:tx-rollback", onRefresh);
      window.removeEventListener("tingvi:tx-changed", onRefresh);
      window.removeEventListener("tingvi:recurring-changed", onRefresh);
      window.removeEventListener("tingvi:data-updated", onRefresh);
    };
  }, [fetchMonthData, monthKey]);

  const totalBalance = React.useMemo(
    () => wallets.reduce((s, w) => s + Number(w.balance ?? 0), 0),
    [wallets]
  );

  const monthSpentByCategory = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of summary?.category_breakdown ?? []) {
      map[item.category] = item.amount;
    }
    return map;
  }, [summary]);

  const walletLimitReached =
    !isPro && wallets.length >= (FREE_LIMITS.maxWallets ?? 3);

  function handleOpenCreateWallet() {
    if (walletLimitReached) {
      openUpsell("wallets");
      return;
    }
    setEditingWallet(null);
    setWalletDialogOpen(true);
  }

  return (
    <div className="space-y-4">
      <React.Suspense fallback={null}>
        <WalletTabUrlSync onTabChange={setActiveTab} />
      </React.Suspense>

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="min-w-0 flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={() => void fetchMonthData(monthKey, false)}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-black text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
            >
              <RotateCw className="size-3" />
              <span>Thử lại</span>
            </button>
          </AlertDescription>
        </Alert>
      )}

      {/* 1. HERO WALLET SUMMARY — Đúng 1 thẻ gọn */}
      <section className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-[#E8FBF3]/95 via-card to-[#E0F2FE]/45 p-4 shadow-[0_4px_0_0_rgba(15,23,42,0.04)] space-y-3.5 dark:border-emerald-900/70 dark:from-emerald-950/35 dark:via-card dark:to-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-muted-foreground">
              Tổng số dư
            </p>
            <p className="mt-0.5 text-3xl sm:text-4xl font-black tracking-tight text-foreground tabular-nums">
              {loading ? (
                <Skeleton className="h-9 w-40 rounded-xl" />
              ) : hideAmounts ? (
                "••••••••"
              ) : (
                <AnimatedNumber value={totalBalance} />
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleHideAmounts}
            aria-label={hideAmounts ? "Hiện số tiền" : "Ẩn số tiền"}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-border bg-card/90 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {hideAmounts ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4 text-sky-600 dark:text-sky-400" />
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            size="sm"
            data-tour-id="pro-wallets-add"
            onClick={handleOpenCreateWallet}
            className="w-full"
          >
            <Plus className="size-4" />
            Thêm ví
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={wallets.length < 2}
            onClick={() => setTransferOpen(true)}
            className="w-full"
          >
            <ArrowLeftRight className="size-4 text-emerald-600 dark:text-emerald-400" />
            Chuyển ví
          </Button>
        </div>
      </section>

      {/* 2. THANH CHUYỂN TAB VIÊN THUỐC (4 TAB NGANG) */}
      <div
        role="tablist"
        aria-label="Mục quản lý ví"
        className="grid grid-cols-4 gap-1 rounded-2xl border-2 border-border bg-muted/45 p-1"
      >
        {SUB_TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectTab(t.id)}
              className={cn(
                "min-h-9 rounded-xl px-1.5 text-xs font-black whitespace-nowrap transition-all cursor-pointer",
                active
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 3. NỘI DUNG TỪNG TAB */}
      {activeTab === "wallets" && (
        <div className="space-y-4">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full rounded-2xl" />
              <Skeleton className="h-16 w-full rounded-2xl" />
              <Skeleton className="h-16 w-full rounded-2xl" />
            </div>
          ) : wallets.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-border bg-card/60 px-4 py-7 text-center space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-black text-foreground">
                  Chưa có ví nào
                </p>
                <p className="mx-auto max-w-xs text-xs font-medium leading-relaxed text-muted-foreground">
                  Tạo ví Tiền mặt hoặc Ngân hàng để tách riêng từng nguồn tiền và xem tổng số dư rõ ràng.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenCreateWallet}
                className="rounded-xl font-bold"
              >
                <Plus className="size-4" />
                <span>Tạo ví đầu tiên</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {wallets.map((w) => {
                const vis = getWalletVisual(w.color, w.type);
                return (
                  <div
                    key={w.id}
                    className="flex w-full items-center justify-between gap-2.5 rounded-2xl border-2 border-border bg-card px-3.5 py-3 transition-all hover:border-emerald-300 dark:hover:border-emerald-800"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWallet(w);
                        setWalletDialogOpen(true);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-2xl text-lg shadow-xs",
                          vis.badgeBg
                        )}
                      >
                        {vis.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-black text-foreground">
                            {w.name}
                          </p>
                          {w.is_default && (
                            <span className="shrink-0 rounded-full bg-[#E8FBF3] px-1.5 py-0.5 text-[9px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                              Chính
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-black text-foreground tabular-nums whitespace-nowrap">
                          {hideAmounts ? "••••••" : formatVND(w.balance)}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReconcileWalletId(w.id)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-border bg-muted/50 px-2.5 text-[11px] font-extrabold text-foreground transition-colors hover:border-emerald-300 hover:bg-[#E8FBF3]/60 active:scale-95 cursor-pointer dark:hover:bg-emerald-950/40"
                    >
                      <Scale className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Sửa số dư</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Giới hạn danh mục gọn ngay bên dưới danh sách Ví */}
          <CategoryBudgetsSection
            monthSpentByCategory={monthSpentByCategory}
            hideNumbers={hideAmounts}
          />
        </div>
      )}

      {activeTab === "installments" && (
        <InstallmentsSection
          wallets={wallets}
          hideNumbers={hideAmounts}
          onWalletBalanceChanged={(updatedWallet) => {
            setWallets((prev) =>
              prev.map((w) => (w.id === updatedWallet.id ? updatedWallet : w))
            );
          }}
        />
      )}

      {activeTab === "debts" && (
        <DebtsSection
          wallets={wallets}
          hideNumbers={hideAmounts}
          onWalletBalanceChanged={(updatedWallet) => {
            setWallets((prev) =>
              prev.map((w) => (w.id === updatedWallet.id ? updatedWallet : w))
            );
          }}
        />
      )}

      {activeTab === "stats" && (
        <WalletStatsTab
          monthKey={monthKey}
          loadingMonth={loadingMonth}
          hideNumbers={hideAmounts}
          summary={summary}
          sixMonthTrend={sixMonthTrend}
          onChangeMonth={(delta) =>
            setMonthKey((prev) => shiftMonthKey(prev, delta))
          }
          onOpenStory={() => setStoryOpen(true)}
          onOpenWeekly={() => setWeeklyOpen(true)}
        />
      )}

      {/* Hộp thoại Thêm/Sửa ví & Chuyển tiền ví (Optimistic UI) */}
      <WalletFormDialog
        open={walletDialogOpen}
        onOpenChange={setWalletDialogOpen}
        editingWallet={editingWallet}
        canDelete={wallets.length > 1}
        onOptimisticSave={(nextWallet, isEdit) => {
          setWallets((prev) =>
            isEdit
              ? prev.map((w) => (w.id === nextWallet.id ? nextWallet : w))
              : [...prev, nextWallet]
          );
        }}
        onOptimisticDelete={(id) => {
          setWallets((prev) => prev.filter((w) => w.id !== id));
        }}
        onSynced={() => void fetchMonthData(monthKey, false)}
      />

      <WalletTransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        wallets={wallets}
        onOptimisticTransfer={(fromId, toId, amount) => {
          setWallets((prev) =>
            prev.map((w) =>
              w.id === fromId
                ? { ...w, balance: w.balance - amount }
                : w.id === toId
                  ? { ...w, balance: w.balance + amount }
                  : w
            )
          );
        }}
        onSynced={() => void fetchMonthData(monthKey, false)}
      />

      <ReconcileWalletDialog
        open={Boolean(reconcileWalletId)}
        onOpenChange={(open) => {
          if (!open) setReconcileWalletId(null);
        }}
        wallets={wallets}
        initialWalletId={reconcileWalletId}
        onReconciled={(updatedWallet) => {
          setWallets((prev) =>
            prev.map((w) => (w.id === updatedWallet.id ? updatedWallet : w))
          );
          void fetchMonthData(monthKey, false);
        }}
      />

      <StoryShareDialog
        open={storyOpen}
        onOpenChange={setStoryOpen}
        initialMonthKey={monthKey}
      />

      <WeeklyWrappedDialog open={weeklyOpen} onOpenChange={setWeeklyOpen} />
    </div>
  );
}
