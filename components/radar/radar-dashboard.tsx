"use client";

import * as React from "react";
import { AlertCircle, RotateCw, Search } from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import {
  calculateDaysLeft,
  calculateTotalMonthlyBurn,
  formatVND,
  getTodayInHoChiMinh,
  type SurvivalLevel,
} from "@/src/lib/billing-date";
import {
  readClientCache,
  writeClientCache,
} from "@/src/lib/client-cache";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GroupContributionDTO, GroupDTO } from "@/src/lib/groups";
import type { InstallmentLike } from "@/src/lib/installments";
import type { PersonalDebtDTO } from "@/src/lib/debts";
import type { StudentPreset } from "@/src/lib/presets";
import {
  getVnDateKey,
  getVnMonthKey,
  hasStaleTrackingGap,
  isBalanceAdjustmentCategory,
  type TransactionDTO,
  type WalletDTO,
} from "@/src/lib/wallets";
import { AnnouncementBanner } from "@/components/home/announcement-banner";
import { HomeBillsList } from "@/components/home/home-bills-list";
import { HomeHeroCard } from "@/components/home/home-hero-card";
import { HomeJournalList } from "@/components/home/home-journal-list";
import { HomeTopBar } from "@/components/home/home-top-bar";
import { ItemDetailDialog } from "@/components/items/item-detail-dialog";
import { ItemFormDialog } from "@/components/items/item-form-dialog";
import { PayItemDialog } from "@/components/items/pay-item-dialog";
import type { ProfileDTO, RecurringItemDTO } from "@/components/items/types";
import { VietQRModal } from "@/components/items/vietqr-modal";
import {
  BillCardListSkeleton,
  WalletHealthSkeleton,
} from "@/components/shared/tingvi-skeletons";
import { QuickPinsBar } from "@/components/transactions/quick-pins-bar";
import { ReconcileWalletDialog } from "@/components/wallets/reconcile-wallet-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { usePrivacy } from "@/components/privacy/privacy-context";

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface AnalyticsDTO {
  monthly_burn: number;
  budget_limit: number;
  budget_percent: number;
  survival_level: SurvivalLevel;
  due_7d_total: number;
  due_7d_count: number;
  overdue_total: number;
  overdue_count: number;
  active_trials_count: number;
  urgent_trials_count: number;
  collectible_from_friends: number;
  category_breakdown: CategoryBreakdownItem[];
}

interface HomeCachePayload {
  items: RecurringItemDTO[];
  groups: GroupDTO[];
  profile: ProfileDTO | null;
  displayName: string;
  streakCount: number;
  wallets: WalletDTO[];
  transactions: TransactionDTO[];
  installments: InstallmentLike[];
  debts: PersonalDebtDTO[];
}

const HOME_CACHE_KEY = "tingvi:home:v1";

export function RadarDashboard() {
  const { hideAmounts } = usePrivacy();
  const currentMonthKey = React.useMemo(() => getVnMonthKey(), []);
  const todayKey = React.useMemo(() => getTodayInHoChiMinh(), []);

  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [displayName, setDisplayName] = React.useState("Bạn");
  const [streakCount, setStreakCount] = React.useState(0);
  const [wallets, setWallets] = React.useState<WalletDTO[]>([]);
  const [transactions, setTransactions] = React.useState<TransactionDTO[]>([]);
  const [installments, setInstallments] = React.useState<InstallmentLike[]>([]);
  const [debts, setDebts] = React.useState<PersonalDebtDTO[]>([]);

  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [mainTab, setMainTab] = React.useState<"today" | "all" | "bills">("all");
  const [searchOpen, setSearchOpen] = React.useState(false);

  const [togglingItemId, setTogglingItemId] = React.useState<string | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<RecurringItemDTO | null>(null);
  const [initialPreset, setInitialPreset] = React.useState<StudentPreset | null>(null);
  const [detailItemId, setDetailItemId] = React.useState<string | null>(null);
  const [payingItem, setPayingItem] = React.useState<RecurringItemDTO | null>(null);
  const [qrItem, setQrItem] = React.useState<RecurringItemDTO | null>(null);
  const [reconcileOpen, setReconcileOpen] = React.useState(false);

  const fetchAll = React.useCallback(async (silent = false) => {
    if (!silent) setErrorMessage(null);
    try {
      const [itemsRes, profileRes, groupsRes, txRes, installmentsRes, debtsRes] =
        await Promise.all([
          fetch("/api/items?status=active", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
          fetch("/api/groups", { cache: "no-store" }),
          fetch("/api/transactions?limit=150", { cache: "no-store" }),
          fetch("/api/installments", { cache: "no-store" }),
          fetch("/api/debts", { cache: "no-store" }),
        ]);

      const [itemsJson, profileJson, groupsJson, txJson, installmentsJson, debtsJson] =
        (await Promise.all([
          itemsRes.ok ? itemsRes.json().catch(() => ({})) : {},
          profileRes.ok ? profileRes.json().catch(() => ({})) : {},
          groupsRes.ok ? groupsRes.json().catch(() => ({})) : {},
          txRes.ok ? txRes.json().catch(() => ({})) : {},
          installmentsRes.ok
            ? installmentsRes.json().catch(() => ({}))
            : {},
          debtsRes.ok ? debtsRes.json().catch(() => ({})) : {},
        ])) as [
          { items?: RecurringItemDTO[] },
          {
            profile?: ProfileDTO & { resolved_display_name?: string };
            gamification?: { currentStreak?: number };
          },
          { groups?: GroupDTO[] },
          { wallets?: WalletDTO[]; transactions?: TransactionDTO[] },
          { installments?: InstallmentLike[] },
          { debts?: PersonalDebtDTO[] },
        ];

      if (!itemsRes.ok && !txRes.ok) {
        if (!silent) {
          setErrorMessage(
            toFriendlyErrorMessage(
              { status: itemsRes.status === 401 || txRes.status === 401 ? 401 : 500 },
              "Chưa tải được dữ liệu Trang chủ, bạn thử lại nhé."
            )
          );
        }
        return;
      }

      const nextItems = (itemsJson.items ?? []) as RecurringItemDTO[];
      const nextGroups = (groupsJson.groups ?? []) as GroupDTO[];
      const nextProfile = (profileJson.profile ?? null) as ProfileDTO | null;
      const nextName =
        profileJson.profile?.resolved_display_name ||
        profileJson.profile?.display_name ||
        profileJson.profile?.full_name ||
        "Bạn";
      const nextStreak = Number(profileJson.gamification?.currentStreak ?? 0);
      const nextWallets = (txJson.wallets ?? []) as WalletDTO[];
      const nextTransactions = (txJson.transactions ?? []) as TransactionDTO[];
      const nextInstallments = (installmentsJson.installments ??
        []) as InstallmentLike[];
      const nextDebts = (debtsJson.debts ?? []) as PersonalDebtDTO[];

      setItems(nextItems);
      setGroups(nextGroups);
      setProfile(nextProfile);
      setDisplayName(nextName);
      setStreakCount(nextStreak);
      setWallets(nextWallets);
      setTransactions(nextTransactions);
      setInstallments(nextInstallments);
      setDebts(nextDebts);

      writeClientCache<HomeCachePayload>(HOME_CACHE_KEY, {
        items: nextItems,
        groups: nextGroups,
        profile: nextProfile,
        displayName: nextName,
        streakCount: nextStreak,
        wallets: nextWallets,
        transactions: nextTransactions,
        installments: nextInstallments,
        debts: nextDebts,
      });
    } catch (err) {
      console.error("[RadarDashboard] fetchAll error:", err);
      if (!silent) {
        setErrorMessage(
          toFriendlyErrorMessage(
            err,
            "Chưa tải được dữ liệu Trang chủ, bạn thử lại nhé."
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Hydrate ngay từ client cache (0ms) rồi làm mới ngầm
  React.useEffect(() => {
    const cached = readClientCache<HomeCachePayload>(HOME_CACHE_KEY);
    if (cached) {
      setItems(cached.items);
      setGroups(cached.groups);
      setProfile(cached.profile);
      setDisplayName(cached.displayName);
      setStreakCount(cached.streakCount);
      setWallets(cached.wallets);
      setTransactions(cached.transactions);
      setInstallments(cached.installments ?? []);
      setDebts(cached.debts ?? []);
      setLoading(false);
      void fetchAll(true);
    } else {
      void fetchAll(false);
    }
  }, [fetchAll]);

  // Optimistic UI (<50ms) cho mọi thao tác ghi/sửa/xóa giao dịch và hóa đơn
  React.useEffect(() => {
    const onOptimistic = (event: Event) => {
      const tx = (event as CustomEvent<{ tx?: TransactionDTO }>).detail?.tx;
      if (!tx) return;
      setTransactions((prev) => [tx, ...prev]);
      const delta = tx.type === "income" ? tx.amount : -tx.amount;
      setWallets((prev) => {
        if (prev.length === 0) return prev;
        const targetId =
          tx.wallet_id ??
          prev.find((w) => w.is_default)?.id ??
          prev[0]?.id;
        return prev.map((w) =>
          w.id === targetId ? { ...w, balance: w.balance + delta } : w
        );
      });
    };

    const onConfirmed = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          tempId?: string;
          tx?: TransactionDTO;
          wallet?: WalletDTO | null;
        }>
      ).detail;
      if (detail?.tempId && detail.tx) {
        setTransactions((prev) =>
          prev.map((row) => (row.id === detail.tempId ? detail.tx! : row))
        );
      }
      if (detail?.wallet) {
        setWallets((prev) =>
          prev.map((w) => (w.id === detail.wallet!.id ? detail.wallet! : w))
        );
      }
      void fetchAll(true);
    };

    const onRollback = (event: Event) => {
      const detail = (
        event as CustomEvent<{ tempId?: string; error?: string }>
      ).detail;
      if (detail?.tempId) {
        setTransactions((prev) =>
          prev.filter((row) => row.id !== detail.tempId)
        );
      }
      if (detail?.error) {
        setErrorMessage(
          toFriendlyErrorMessage(
            detail.error,
            "Chưa lưu được giao dịch, bạn thử lại nhé."
          )
        );
      }
      void fetchAll(true);
    };

    const onUndone = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          txId?: string;
          walletId?: string | null;
          amount?: number;
          type?: "expense" | "income";
        }>
      ).detail;
      if (detail?.txId) {
        setTransactions((prev) =>
          prev.filter((row) => row.id !== detail.txId)
        );
      }
      if (detail?.walletId && typeof detail.amount === "number") {
        const undoDelta =
          detail.type === "income" ? -detail.amount : detail.amount;
        setWallets((prev) =>
          prev.map((w) =>
            w.id === detail.walletId
              ? { ...w, balance: w.balance + undoDelta }
              : w
          )
        );
      }
      void fetchAll(true);
    };

    const onRefresh = () => void fetchAll(true);
    const onProfileUpdated = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          displayName?: string | null;
          avatarUrl?: string | null;
        }>
      ).detail;
      if (detail?.displayName) setDisplayName(detail.displayName);
      if (detail && "avatarUrl" in detail) {
        setProfile((prev) =>
          prev ? { ...prev, avatar_url: detail.avatarUrl ?? null } : prev
        );
      }
    };

    window.addEventListener("tingvi:tx-optimistic", onOptimistic);
    window.addEventListener("tingvi:tx-confirmed", onConfirmed);
    window.addEventListener("tingvi:tx-rollback", onRollback);
    window.addEventListener("tingvi:tx-undone", onUndone);
    window.addEventListener("tingvi:tx-changed", onRefresh);
    window.addEventListener("tingvi:recurring-changed", onRefresh);
    window.addEventListener("tingvi:data-updated", onRefresh);
    window.addEventListener("tingvi:prefs-updated", onRefresh);
    window.addEventListener("tingvi:profile-updated", onProfileUpdated);
    return () => {
      window.removeEventListener("tingvi:tx-optimistic", onOptimistic);
      window.removeEventListener("tingvi:tx-confirmed", onConfirmed);
      window.removeEventListener("tingvi:tx-rollback", onRollback);
      window.removeEventListener("tingvi:tx-undone", onUndone);
      window.removeEventListener("tingvi:tx-changed", onRefresh);
      window.removeEventListener("tingvi:recurring-changed", onRefresh);
      window.removeEventListener("tingvi:data-updated", onRefresh);
      window.removeEventListener("tingvi:prefs-updated", onRefresh);
      window.removeEventListener("tingvi:profile-updated", onProfileUpdated);
    };
  }, [fetchAll]);

  async function handleDeleteTx(tx: TransactionDTO) {
    const prevTxs = transactions;
    const prevWallets = wallets;
    setTransactions((prev) => prev.filter((row) => row.id !== tx.id));
    if (tx.wallet_id) {
      const undoDelta = tx.type === "income" ? -tx.amount : tx.amount;
      setWallets((prev) =>
        prev.map((w) =>
          w.id === tx.wallet_id ? { ...w, balance: w.balance + undoDelta } : w
        )
      );
    }

    try {
      const res = await fetch(`/api/transactions/${tx.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setTransactions(prevTxs);
        setWallets(prevWallets);
        return;
      }
      window.dispatchEvent(new CustomEvent("tingvi:tx-changed"));
    } catch {
      setTransactions(prevTxs);
      setWallets(prevWallets);
    }
  }

  async function handleToggleContribution(item: RecurringItemDTO) {
    if (togglingItemId) return;
    setTogglingItemId(item.id);
    try {
      const res = await fetch("/api/groups/contributions/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_id: item.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? {
                  ...row,
                  my_contributed: Boolean(json.contributed),
                  group_contributions: (json.contributions ??
                    row.group_contributions) as GroupContributionDTO[],
                }
              : row
          )
        );
      }
    } finally {
      setTogglingItemId(null);
    }
  }

  async function handleUpdateItemStatus(
    item: RecurringItemDTO,
    nextStatus: ItemStatus
  ) {
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) void fetchAll(true);
  }

  async function handleDeleteItem(item: RecurringItemDTO) {
    const prevItems = items;
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setDetailItemId(null);
    try {
      const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
      if (!res.ok) setItems(prevItems);
      else void fetchAll(true);
    } catch {
      setItems(prevItems);
    }
  }

  const totalWalletBalance = React.useMemo(
    () => wallets.reduce((sum, w) => sum + Number(w.balance ?? 0), 0),
    [wallets]
  );

  const defaultWalletId = React.useMemo(
    () => wallets.find((w) => w.is_default)?.id ?? wallets[0]?.id ?? null,
    [wallets]
  );

  const monthTransactions = React.useMemo(
    () =>
      transactions.filter(
        (tx) => getVnMonthKey(tx.occurred_at) === currentMonthKey
      ),
    [transactions, currentMonthKey]
  );

  const monthlyExpense = React.useMemo(
    () =>
      monthTransactions
        .filter(
          (tx) =>
            tx.type === "expense" && !isBalanceAdjustmentCategory(tx.category)
        )
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions]
  );

  const isStaleTracking = React.useMemo(
    () => hasStaleTrackingGap(transactions),
    [transactions]
  );

  const monthlyRecurringBurn = React.useMemo(
    () => calculateTotalMonthlyBurn(items),
    [items]
  );

  const urgentFinancialTasks = React.useMemo(() => {
    const tasks = [
      ...installments
        .filter((installment) => installment.status === "active")
        .flatMap((installment) => {
          if (!installment.next_due_date) return [];
          const daysUntilDue = calculateDaysLeft(installment.next_due_date, todayKey);
          if (daysUntilDue > 3) return [];
          return [{
            id: `installment-${installment.id ?? installment.name}`,
            name: installment.name ?? "Khoản trả góp",
            detail: daysUntilDue < 0 ? `Quá hạn ${Math.abs(daysUntilDue)} ngày` :
              daysUntilDue === 0 ? "Đến hạn hôm nay" : `Còn ${daysUntilDue} ngày`,
            amount: installment.amount,
            href: `/wallets?tab=installments&pay=${encodeURIComponent(installment.id ?? "")}`,
            daysUntilDue,
            kind: "Trả góp",
          }];
        }),
      ...debts
        .filter((debt) => !debt.is_settled && Boolean(debt.due_date))
        .flatMap((debt) => {
          if (!debt.due_date) return [];
          const daysUntilDue = calculateDaysLeft(debt.due_date, todayKey);
          if (daysUntilDue > 3) return [];
          return [{
            id: `debt-${debt.id}`,
            name: debt.person_name,
            detail: daysUntilDue < 0 ? `Quá hạn ${Math.abs(daysUntilDue)} ngày` :
              daysUntilDue === 0 ? "Đến hạn hôm nay" : `Còn ${daysUntilDue} ngày`,
            amount: debt.remaining_amount,
            href: `/wallets?tab=debts&pay=${encodeURIComponent(debt.id)}`,
            daysUntilDue,
            kind: debt.direction === "lent" ? "Cần thu" : "Cần trả",
          }];
        }),
    ];
    return tasks.sort((a, b) => a.daysUntilDue - b.daysUntilDue).slice(0, 3);
  }, [installments, debts, todayKey]);

  const detailItem = React.useMemo(
    () => items.find((i) => i.id === detailItemId) ?? null,
    [items, detailItemId]
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <WalletHealthSkeleton />
        <BillCardListSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Thanh trên cùng 1 dòng */}
      <HomeTopBar displayName={displayName} />

      {/* Chỉ hiện nếu Quản trị viên có bật thông báo toàn app */}
      <AnnouncementBanner />

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="min-w-0 flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={() => void fetchAll(false)}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-black text-foreground transition-colors hover:bg-background active:scale-95 cursor-pointer"
            >
              <RotateCw className="size-3" />
              <span>Thử lại</span>
            </button>
          </AlertDescription>
        </Alert>
      )}

      {/* Khối 1: Thẻ tiền chính tự biến hình theo mục tiêu */}
      <HomeHeroCard
        totalWalletBalance={totalWalletBalance}
        monthlyExpense={monthlyExpense}
        monthlyRecurringBurn={monthlyRecurringBurn}
        monthlyBudgetLimit={Number(profile?.monthly_budget_limit ?? 5_000_000)}
        streakCount={streakCount}
        items={items}
        transactions={monthTransactions}
        installments={installments}
        groups={groups}
        onOpenReconcile={
          wallets.length > 0 ? () => setReconcileOpen(true) : undefined
        }
        showStaleReconcileHint={isStaleTracking}
      />

      {urgentFinancialTasks.length > 0 && (
        <section
          aria-label="Sắp đến hạn"
          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/25"
        >
          <p className="mb-2 text-xs font-black text-amber-900 dark:text-amber-200">
            Sắp đến hạn
          </p>
          <div className="space-y-1.5">
            {urgentFinancialTasks.map((task) => (
              <a
                key={task.id}
                href={task.href}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-background/80 px-3 py-2 text-sm transition-colors hover:bg-background"
              >
                <span className="min-w-0">
                  <span className="block truncate font-bold">
                    {task.kind} · {task.name}
                  </span>
                  <span className="block text-[11px] font-semibold text-muted-foreground">
                    {task.detail}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-black tabular-nums">
                  {hideAmounts ? "••••" : formatVND(task.amount)}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Khối 2: Hàng Ghim nhanh 1 chạm theo đối tượng */}
      <QuickPinsBar />

      {/* Khối 3: Giao dịch gần đây (Hôm nay | Tất cả | Định kỳ) + tìm kiếm Tactile */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Chế độ xem danh sách"
            className="inline-flex items-center gap-1 rounded-2xl border-2 border-slate-200 bg-slate-100 p-1 dark:border-[#2A3E48] dark:bg-[#162329]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mainTab === "today"}
              onClick={() => setMainTab("today")}
              className={cn(
                "min-h-8 rounded-xl px-3 text-xs whitespace-nowrap transition-all cursor-pointer",
                mainTab === "today"
                  ? "tactile-chip border-slate-200 bg-white font-black text-slate-900 dark:border-[#344C59] dark:bg-[#243640] dark:text-white"
                  : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              )}
            >
              Hôm nay
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mainTab === "all"}
              onClick={() => setMainTab("all")}
              className={cn(
                "min-h-8 rounded-xl px-3 text-xs whitespace-nowrap transition-all cursor-pointer",
                mainTab === "all"
                  ? "tactile-chip border-slate-200 bg-white font-black text-slate-900 dark:border-[#344C59] dark:bg-[#243640] dark:text-white"
                  : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              )}
            >
              Tất cả
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mainTab === "bills"}
              onClick={() => setMainTab("bills")}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 text-xs whitespace-nowrap transition-all cursor-pointer",
                mainTab === "bills"
                  ? "tactile-chip border-[#6D28D9] bg-[#8B5CF6] font-black text-white"
                  : "font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              )}
            >
              <span>Định kỳ</span>
              {items.length > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums",
                    mainTab === "bills"
                      ? "bg-white/25 text-white"
                      : "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300"
                  )}
                >
                  {items.length}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Tìm kiếm"
            className={cn(
              "tactile-chip flex size-9 shrink-0 items-center justify-center cursor-pointer",
              searchOpen
                ? "border-[#047857] bg-[#10B981] text-white"
                : "border-slate-200 bg-card text-slate-500 hover:text-slate-900 dark:border-[#2A3E48] dark:text-slate-400 dark:hover:text-slate-100"
            )}
          >
            <Search className="size-4" />
          </button>
        </div>

        {mainTab !== "bills" ? (
          <HomeJournalList
            transactions={
              mainTab === "today"
                ? transactions.filter(
                    (tx) => getVnDateKey(tx.occurred_at) === todayKey
                  )
                : transactions
            }
            todayKey={todayKey}
            searchOpen={searchOpen}
            onCloseSearch={() => setSearchOpen(false)}
            onDeleteTx={(tx) => void handleDeleteTx(tx)}
            emptyMode={mainTab === "today" ? "today" : "all"}
            totalAllCount={transactions.length}
            onSwitchToAll={() => setMainTab("all")}
          />
        ) : (
          <HomeBillsList
            items={items}
            searchOpen={searchOpen}
            onCloseSearch={() => setSearchOpen(false)}
            togglingItemId={togglingItemId}
            onAddNew={(preset) => {
              setEditingItem(null);
              setInitialPreset(preset ?? null);
              setFormOpen(true);
            }}
            onOpenDetail={(item) => setDetailItemId(item.id)}
            onPay={(item) => setPayingItem(item)}
            onToggleContribution={(item) =>
              void handleToggleContribution(item)
            }
            onOpenQR={(item) => setQrItem(item)}
            onEdit={(item) => {
              setEditingItem(item);
              setInitialPreset(null);
              setFormOpen(true);
            }}
            onUpdateStatus={(item, nextStatus) =>
              void handleUpdateItemStatus(item, nextStatus)
            }
            onDelete={(item) => void handleDeleteItem(item)}
          />
        )}
      </section>

      {/* Modals dùng chung cho Hóa đơn */}
      <ItemFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        initialPreset={initialPreset}
        groups={groups}
        onSaved={() => void fetchAll(true)}
      />

      <ItemDetailDialog
        item={detailItem}
        open={Boolean(detailItem)}
        reminderHour={profile?.reminder_hour}
        onOpenChange={(open) => {
          if (!open) setDetailItemId(null);
        }}
        onPay={(item) => {
          setDetailItemId(null);
          setPayingItem(item);
        }}
        onToggleContribution={(item) => void handleToggleContribution(item)}
        onOpenQR={(item) => {
          setDetailItemId(null);
          setQrItem(item);
        }}
        onEdit={(item) => {
          setDetailItemId(null);
          setEditingItem(item);
          setInitialPreset(null);
          setFormOpen(true);
        }}
        onUpdateStatus={(item, nextStatus) =>
          void handleUpdateItemStatus(item, nextStatus)
        }
        onDelete={(item) => void handleDeleteItem(item)}
      />

      <PayItemDialog
        item={payingItem}
        open={Boolean(payingItem)}
        onOpenChange={(open) => {
          if (!open) setPayingItem(null);
        }}
        onPaid={() => void fetchAll(true)}
      />

      <VietQRModal
        item={qrItem}
        profile={profile}
        open={Boolean(qrItem)}
        onOpenChange={(open) => {
          if (!open) setQrItem(null);
        }}
        onProfileUpdated={(updated) => setProfile(updated)}
      />

      <ReconcileWalletDialog
        open={reconcileOpen}
        onOpenChange={setReconcileOpen}
        wallets={wallets}
        initialWalletId={defaultWalletId}
        onReconciled={(updatedWallet) => {
          setWallets((prev) =>
            prev.map((w) => (w.id === updatedWallet.id ? updatedWallet : w))
          );
          void fetchAll(true);
        }}
      />
    </div>
  );
}
