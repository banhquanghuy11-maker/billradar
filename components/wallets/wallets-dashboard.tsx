"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeftRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  FileSpreadsheet,
  HandCoins,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { playCoinTing } from "@/src/lib/chibi-sound";
import {
  FREE_LIMITS,
  PRO_LIMIT_REACHED_CODE,
} from "@/src/lib/pro-entitlements";
import {
  getVnMonthKey,
  getWalletVisual,
  WALLET_COLOR_OPTIONS,
  type TransactionDTO,
  type WalletColorKey,
  type WalletDTO,
} from "@/src/lib/wallets";
import { buildWeeklyInsight } from "@/src/lib/weekly-insights";
import type { WalletType } from "@/types/database";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import type { RecurringItemDTO } from "@/components/items/types";
import { useMascot } from "@/components/mascot/mascot-context";
import { WeeklyInsightBubble } from "@/components/mascot/weekly-insight-bubble";
import { PiggyBankSection } from "@/components/piggy/piggy-bank-section";
import { usePro } from "@/components/pro/pro-context";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { StoryShareDialog } from "@/components/recap/story-share-dialog";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { CategoryBudgetsSection } from "./category-budgets-section";
import { DebtsSection } from "./debts-section";
import {
  SixMonthTrendChart,
  type SixMonthTrendPoint,
} from "./six-month-trend-chart";
import {
  SpendingDonutSvg,
  type DonutSliceItem,
} from "./spending-donut-svg";

const WALLET_TYPE_OPTIONS: Array<{ value: WalletType; label: string; emoji: string }> = [
  { value: "cash", label: "Tiền mặt", emoji: "💵" },
  { value: "bank", label: "Ngân hàng", emoji: "🏦" },
  { value: "ewallet", label: "Ví điện tử", emoji: "📱" },
  { value: "other", label: "Khác", emoji: "🐷" },
];

const TRANSFER_QUICK_AMOUNTS = [
  { value: 100_000, label: "100k" },
  { value: 200_000, label: "200k" },
  { value: 500_000, label: "500k" },
  { value: 1_000_000, label: "1tr" },
];

interface MonthlyTxSummary {
  month: string;
  total_expense: number;
  total_income: number;
  net: number;
  count: number;
  category_breakdown: DonutSliceItem[];
}

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthTitle(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `Tháng ${m}/${y}`;
}

export function WalletsDashboard() {
  const { isPro, openUpsell } = usePro();
  const { openWardrobe } = useMascot();
  const { hideAmounts: hideBalance, toggleHideAmounts: toggleHideBalance } =
    usePrivacy();
  const [exportingExcel, setExportingExcel] = React.useState(false);
  const [activeSubTab, setActiveSubTab] = React.useState<
    "overview" | "piggy" | "debts"
  >("overview");
  const [monthKey, setMonthKey] = React.useState<string>(() => getVnMonthKey());
  const [wallets, setWallets] = React.useState<WalletDTO[]>([]);
  const [summary, setSummary] = React.useState<MonthlyTxSummary | null>(null);
  const [sixMonthTrend, setSixMonthTrend] = React.useState<
    SixMonthTrendPoint[]
  >([]);
  const [recentTxForInsight, setRecentTxForInsight] = React.useState<
    TransactionDTO[]
  >([]);
  const [activeBillsForInsight, setActiveBillsForInsight] = React.useState<
    RecurringItemDTO[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [loadingMonth, setLoadingMonth] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = React.useState<string | null>(
    null
  );
  const [storyOpen, setStoryOpen] = React.useState(false);

  // Dialog Thêm / Sửa ví
  const [walletDialogOpen, setWalletDialogOpen] = React.useState(false);
  const [editingWallet, setEditingWallet] = React.useState<WalletDTO | null>(
    null
  );
  const [wName, setWName] = React.useState("");
  const [wType, setWType] = React.useState<WalletType>("cash");
  const [wBalance, setWBalance] = React.useState("0");
  const [wColor, setWColor] = React.useState<WalletColorKey>("emerald");
  const [wDefault, setWDefault] = React.useState(false);
  const [savingWallet, setSavingWallet] = React.useState(false);
  const [deletingWallet, setDeletingWallet] = React.useState(false);
  const [walletFormError, setWalletFormError] = React.useState<string | null>(
    null
  );

  // Dialog Chuyển tiền giữa các ví
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [fromWalletId, setFromWalletId] = React.useState("");
  const [toWalletId, setToWalletId] = React.useState("");
  const [transferAmount, setTransferAmount] = React.useState("");
  const [transferring, setTransferring] = React.useState(false);
  const [transferError, setTransferError] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (tabParam === "piggy") {
        setActiveSubTab("piggy");
      } else if (tabParam === "debts") {
        setActiveSubTab("debts");
      }
    } catch {
      // Bỏ qua
    }
  }, []);

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const fetchMonthData = React.useCallback(
    async (targetMonth: string, isMonthSwitch = false) => {
      setErrorMessage(null);
      if (isMonthSwitch) {
        setLoadingMonth(true);
      }
      try {
        const [monthRes, recentRes, itemsRes] = await Promise.all([
          fetch(`/api/transactions?month=${targetMonth}&trend=1`, {
            cache: "no-store",
          }),
          fetch("/api/transactions?limit=150", { cache: "no-store" }),
          fetch("/api/items?status=active", { cache: "no-store" }),
        ]);
        const json = await monthRes.json().catch(() => ({}));
        if (!monthRes.ok) {
          setErrorMessage(json.error || "Không thể tải dữ liệu ví & thống kê.");
          return;
        }
        setWallets((json.wallets ?? []) as WalletDTO[]);
        setSummary((json.summary ?? null) as MonthlyTxSummary | null);
        if (Array.isArray(json.six_month_trend)) {
          setSixMonthTrend(json.six_month_trend as SixMonthTrendPoint[]);
        }
        setSelectedCategory(null);

        if (recentRes.ok) {
          const recentJson = await recentRes.json().catch(() => ({}));
          setRecentTxForInsight(
            (recentJson.transactions ?? []) as TransactionDTO[]
          );
        }
        if (itemsRes.ok) {
          const itemsJson = await itemsRes.json().catch(() => ({}));
          setActiveBillsForInsight(
            (itemsJson.items ?? []) as RecurringItemDTO[]
          );
        }
      } catch {
        setErrorMessage("Lỗi kết nối máy chủ.");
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

  // Đồng bộ tức thì khi người dùng thêm / sửa giao dịch từ nút + nổi
  React.useEffect(() => {
    const onOptimistic = (event: Event) => {
      const custom = event as CustomEvent<{ tx: TransactionDTO }>;
      const tx = custom.detail?.tx;
      if (!tx || !tx.wallet_id) return;
      const delta = tx.type === "income" ? tx.amount : -tx.amount;
      setWallets((prev) =>
        prev.map((w) =>
          w.id === tx.wallet_id ? { ...w, balance: w.balance + delta } : w
        )
      );
    };

    const onRefresh = () => {
      void fetchMonthData(monthKey, false);
    };

    window.addEventListener("tingvi:tx-optimistic", onOptimistic);
    window.addEventListener("tingvi:tx-confirmed", onRefresh);
    window.addEventListener("tingvi:tx-rollback", onRefresh);
    window.addEventListener("tingvi:tx-changed", onRefresh);

    return () => {
      window.removeEventListener("tingvi:tx-optimistic", onOptimistic);
      window.removeEventListener("tingvi:tx-confirmed", onRefresh);
      window.removeEventListener("tingvi:tx-rollback", onRefresh);
      window.removeEventListener("tingvi:tx-changed", onRefresh);
    };
  }, [fetchMonthData, monthKey]);

  const walletLimitReached =
    !isPro && wallets.length >= (FREE_LIMITS.maxWallets ?? 3);

  function openCreateWallet() {
    if (walletLimitReached) {
      openUpsell("wallets");
      return;
    }
    setEditingWallet(null);
    setWName("");
    setWType("other");
    setWBalance("0");
    setWColor("amber");
    setWDefault(false);
    setWalletFormError(null);
    setWalletDialogOpen(true);
  }

  async function handleExportExcel() {
    if (!isPro) {
      openUpsell("excel_export");
      return;
    }
    setExportingExcel(true);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/transactions/export?month=${encodeURIComponent(monthKey)}`,
        { cache: "no-store" }
      );
      if (res.status === 403) {
        const json = await res.json().catch(() => ({}));
        if (json.code === PRO_LIMIT_REACHED_CODE) {
          openUpsell("excel_export");
          return;
        }
      }
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setErrorMessage(json.error || "Chưa xuất được bảng Excel lúc này.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tingvi-chi-tieu-${monthKey}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      playCoinTing();
      triggerSparkleBurst();
      showToast(`Đã tải bảng Excel ${formatMonthTitle(monthKey)}!`);
    } catch {
      setErrorMessage("Lỗi kết nối khi xuất bảng Excel.");
    } finally {
      setExportingExcel(false);
    }
  }

  function openEditWallet(wallet: WalletDTO) {
    setEditingWallet(wallet);
    setWName(wallet.name);
    setWType(wallet.type);
    setWBalance(String(wallet.balance));
    setWColor(wallet.color);
    setWDefault(wallet.is_default);
    setWalletFormError(null);
    setWalletDialogOpen(true);
  }

  function openTransferDialog() {
    if (wallets.length < 2) {
      showToast("Cần ít nhất 2 ví để chuyển tiền qua lại nhé!");
      return;
    }
    setFromWalletId(wallets[0].id);
    setToWalletId(wallets[1].id);
    setTransferAmount("");
    setTransferError(null);
    setTransferOpen(true);
  }

  async function handleSaveWallet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setWalletFormError(null);
    const trimmedName = wName.trim();
    if (!trimmedName) {
      setWalletFormError("Nhập tên ví nhé!");
      return;
    }
    const bal = Math.round(Number(wBalance || 0));
    if (!Number.isFinite(bal)) {
      setWalletFormError("Số dư không hợp lệ.");
      return;
    }

    setSavingWallet(true);
    try {
      const endpoint = editingWallet
        ? `/api/wallets/${editingWallet.id}`
        : "/api/wallets";
      const method = editingWallet ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          type: wType,
          balance: bal,
          icon: wType,
          color: wColor,
          is_default: wDefault,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403 && json.code === PRO_LIMIT_REACHED_CODE) {
          setWalletDialogOpen(false);
          openUpsell("wallets");
          return;
        }
        setWalletFormError(json.error || "Không thể lưu ví.");
        return;
      }

      setWalletDialogOpen(false);
      triggerSparkleBurst();
      showToast(editingWallet ? "Đã cập nhật ví!" : "Đã thêm ví mới!");
      await fetchMonthData(monthKey, false);
    } catch {
      setWalletFormError("Lỗi kết nối máy chủ.");
    } finally {
      setSavingWallet(false);
    }
  }

  async function handleDeleteWallet() {
    if (!editingWallet) return;
    setWalletFormError(null);
    setDeletingWallet(true);
    try {
      const res = await fetch(`/api/wallets/${editingWallet.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWalletFormError(json.error || "Không thể xóa ví.");
        return;
      }
      setWalletDialogOpen(false);
      showToast(`Đã xóa ví "${editingWallet.name}".`);
      await fetchMonthData(monthKey, false);
    } catch {
      setWalletFormError("Lỗi kết nối máy chủ.");
    } finally {
      setDeletingWallet(false);
    }
  }

  async function handleTransfer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTransferError(null);
    const amount = Math.round(Number(transferAmount));
    if (!Number.isFinite(amount) || amount <= 0) {
      setTransferError("Nhập số tiền lớn hơn 0 nhé!");
      return;
    }
    if (!fromWalletId || !toWalletId || fromWalletId === toWalletId) {
      setTransferError("Chọn 2 ví khác nhau nhé!");
      return;
    }

    setTransferring(true);
    try {
      const res = await fetch("/api/wallets/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_wallet_id: fromWalletId,
          to_wallet_id: toWalletId,
          amount,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTransferError(json.error || "Không thể chuyển tiền.");
        return;
      }

      if (Array.isArray(json.wallets)) {
        setWallets(json.wallets as WalletDTO[]);
      }
      setTransferOpen(false);
      triggerSparkleBurst();
      showToast(json.message || "Đã chuyển tiền giữa các ví!");
    } catch {
      setTransferError("Lỗi kết nối máy chủ.");
    } finally {
      setTransferring(false);
    }
  }

  const totalBalance = React.useMemo(
    () => wallets.reduce((sum, w) => sum + w.balance, 0),
    [wallets]
  );

  const slices = React.useMemo(
    () => summary?.category_breakdown ?? [],
    [summary]
  );
  const monthSpentByCategory = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of slices) {
      map[s.category] = (map[s.category] ?? 0) + s.amount;
    }
    return map;
  }, [slices]);
  const totalExpense = summary?.total_expense ?? 0;
  const totalIncome = summary?.total_income ?? 0;
  const netAmount = totalIncome - totalExpense;

  const weeklyInsight = React.useMemo(
    () =>
      buildWeeklyInsight({
        transactions: recentTxForInsight.map((tx) => ({
          type: tx.type,
          amount: tx.amount,
          category: tx.category,
          occurred_at: tx.occurred_at,
        })),
        recurringItems: activeBillsForInsight.map((it) => ({
          name: it.name,
          amount: it.amount,
          split_count: it.split_count,
          days_left: it.days_left,
          status: it.status,
        })),
      }),
    [recentTxForInsight, activeBillsForInsight]
  );

  return (
    <div className="space-y-4">
      {/* Đầu trang gọn có Bé Ví Chibi ôm đồng xu + Nút Tạo ảnh khoe */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={openWardrobe}
            aria-label="Mở Tủ đồ Bé Ví"
            className="shrink-0 transition-transform active:scale-90 cursor-pointer"
          >
            <TingViMascot variant="piggy" animated className="size-11" />
          </button>
          <h1 className="truncate text-xl sm:text-2xl font-black tracking-tight">
            {activeSubTab === "piggy"
              ? "Ống heo mục tiêu"
              : activeSubTab === "debts"
                ? "Sổ Vay & Nợ"
                : "Ví & Thống kê"}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeSubTab === "overview" && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={exportingExcel}
              onClick={() => void handleExportExcel()}
              className="shrink-0"
            >
              {exportingExcel ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="hidden xs:inline sm:inline">Xuất Excel</span>
              {!isPro && <Crown className="size-3 text-amber-500" />}
            </Button>
          )}
          <Button
            type="button"
            size="xs"
            variant="accent"
            onClick={() => setStoryOpen(true)}
            className="shrink-0"
          >
            <Camera className="size-3.5" />
            <span>Tạo ảnh khoe</span>
          </Button>
        </div>
      </div>

      {/* 3 tab con mượt ở trên cùng: Tổng quan · Ống heo · Vay & Nợ */}
      <div
        role="tablist"
        aria-label="Chuyển Tổng quan, Ống heo và Vay nợ"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-border bg-muted/50 p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === "overview"}
          onClick={() => setActiveSubTab("overview")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1 rounded-2xl border-2 border-b-4 px-2 py-1.5 text-xs sm:text-sm font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
            activeSubTab === "overview"
              ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Wallet className="size-3.5 sm:size-4 shrink-0" />
          <span>Tổng quan</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === "piggy"}
          onClick={() => setActiveSubTab("piggy")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1 rounded-2xl border-2 border-b-4 px-2 py-1.5 text-xs sm:text-sm font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
            activeSubTab === "piggy"
              ? "border-rose-600 border-b-rose-700 bg-rose-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <PiggyBank className="size-3.5 sm:size-4 shrink-0" />
          <span>Ống heo</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === "debts"}
          onClick={() => setActiveSubTab("debts")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1 rounded-2xl border-2 border-b-4 px-2 py-1.5 text-xs sm:text-sm font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
            activeSubTab === "debts"
              ? "border-amber-600 border-b-amber-700 bg-amber-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <HandCoins className="size-3.5 sm:size-4 shrink-0" />
          <span>Vay &amp; Nợ</span>
        </button>
      </div>

      {activeSubTab === "piggy" ? (
        <PiggyBankSection
          wallets={wallets}
          hideNumbers={hideBalance}
          onWalletBalanceChanged={(updatedWallet) => {
            setWallets((prev) =>
              prev.map((w) => (w.id === updatedWallet.id ? updatedWallet : w))
            );
          }}
        />
      ) : activeSubTab === "debts" ? (
        <DebtsSection
          wallets={wallets}
          hideNumbers={hideBalance}
          onWalletBalanceChanged={(updatedWallet) => {
            setWallets((prev) =>
              prev.map((w) => (w.id === updatedWallet.id ? updatedWallet : w))
            );
          }}
        />
      ) : (
        <>

      {toastMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] px-3.5 py-2.5 text-emerald-950 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
        >
          <TingViMascot variant="happy" className="size-8 shrink-0" />
          <p className="text-xs font-extrabold">{toastMessage}</p>
        </div>
      )}

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* ================================================================= */}
      {/* 1. THẺ TỔNG TÀI SẢN + NÚT ẨN/HIỆN + THÊM VÍ & CHUYỂN VÍ           */}
      {/* ================================================================= */}
      {loading ? (
        <Skeleton className="h-36 w-full rounded-3xl" />
      ) : (
        <Card className="border-emerald-200 bg-gradient-to-br from-[#E8FBF3] via-card to-[#FEF3C7]/45 dark:border-emerald-900/70 dark:from-emerald-950/40 dark:via-card dark:to-amber-950/20">
          <CardContent className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-extrabold text-muted-foreground">
                    Tổng tài sản ({wallets.length} ví)
                  </span>
                  {!isPro && (
                    <span className="rounded-full bg-card/85 px-2 py-0.5 text-[10px] font-black text-muted-foreground tabular-nums">
                      Đang dùng {wallets.length}/{FREE_LIMITS.maxWallets} ví
                    </span>
                  )}
                </div>
                <p className="text-3xl sm:text-4xl font-black tracking-tight text-foreground tabular-nums whitespace-nowrap">
                  <AnimatedNumber
                    value={totalBalance}
                    formatter={formatVND}
                    masked={hideBalance}
                    maskText="•••••• đ"
                  />
                </p>
              </div>

              <button
                type="button"
                onClick={toggleHideBalance}
                aria-label={hideBalance ? "Hiện số dư" : "Ẩn số dư"}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl border-2 border-border bg-card text-muted-foreground hover:text-foreground active:scale-95 cursor-pointer"
              >
                {hideBalance ? (
                  <EyeOff className="size-4.5" />
                ) : (
                  <Eye className="size-4.5" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                onClick={openCreateWallet}
                className={cn(
                  "w-full",
                  walletLimitReached &&
                    "border-amber-500 border-b-emerald-700 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-500 text-slate-950 font-black"
                )}
              >
                {walletLimitReached ? (
                  <>
                    <Crown className="size-4" />
                    <span className="truncate">Thêm không giới hạn</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-4" />
                    <span>Thêm ví</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={openTransferDialog}
                className="w-full"
              >
                <ArrowLeftRight className="size-4" />
                <span>Chuyển ví</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* 2. DẢI THẺ CÁC VÍ CUỘN NGANG                                      */}
      {/* ================================================================= */}
      {!loading && wallets.length > 0 && (
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 pr-1">
          {wallets.map((w) => {
            const vis = getWalletVisual(w.color, w.type);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => openEditWallet(w)}
                className={cn(
                  "flex min-w-[164px] max-w-[190px] shrink-0 flex-col justify-between gap-2.5 rounded-3xl border-2 p-3.5 text-left shadow-[0_4px_0_0_rgba(180,165,142,0.15)] transition-transform active:scale-[0.97] dark:shadow-[0_4px_0_0_rgba(0,0,0,0.3)] cursor-pointer",
                  vis.cardBg
                )}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xl leading-none">{vis.emoji}</span>
                  <div className="flex items-center gap-1">
                    {w.is_default && (
                      <Badge className="rounded-full bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/15 px-1.5 py-0 text-[9px] font-black dark:text-emerald-300">
                        Chính
                      </Badge>
                    )}
                    <Pencil className="size-3 text-muted-foreground/70" />
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-muted-foreground">
                    {w.name}
                  </p>
                  <p className="mt-0.5 truncate text-base font-black text-foreground tabular-nums">
                    {hideBalance ? "••••••" : formatVND(w.balance)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Bong bóng Bé Ví nhắc khéo tuần này */}
      {!loading && (
        <WeeklyInsightBubble
          insight={weeklyInsight}
          onOpenWardrobe={openWardrobe}
        />
      )}

      {/* ================================================================= */}
      {/* 3. BIỂU ĐỒ CHI TIÊU THÁNG NÀY (SVG DONUT SIÊU NHẸ)                */}
      {/* ================================================================= */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          {/* Bộ chọn tháng gọn đẹp */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
              aria-label="Tháng trước"
              className="inline-flex size-9 items-center justify-center rounded-2xl border-2 border-border bg-card active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="size-4.5" />
            </button>

            <h2 className="text-sm sm:text-base font-black tracking-tight">
              {formatMonthTitle(monthKey)}
            </h2>

            <button
              type="button"
              onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
              aria-label="Tháng sau"
              className="inline-flex size-9 items-center justify-center rounded-2xl border-2 border-border bg-card active:scale-95 cursor-pointer"
            >
              <ChevronRight className="size-4.5" />
            </button>
          </div>

          {/* 3 ô Tổng thu / Tổng chi / Còn lại */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border-2 border-emerald-200/80 bg-[#E8FBF3]/70 p-2.5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/35">
              <p className="text-[10px] font-extrabold text-muted-foreground">
                Tổng thu
              </p>
              <p className="mt-0.5 truncate text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {hideBalance ? "••••" : formatVND(totalIncome)}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-rose-200/80 bg-[#FFE4EC]/70 p-2.5 text-center dark:border-rose-900/60 dark:bg-rose-950/35">
              <p className="text-[10px] font-extrabold text-muted-foreground">
                Tổng chi
              </p>
              <p className="mt-0.5 truncate text-xs sm:text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums">
                {hideBalance ? "••••" : formatVND(totalExpense)}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-border bg-muted/40 p-2.5 text-center">
              <p className="text-[10px] font-extrabold text-muted-foreground">
                Còn lại
              </p>
              <p
                className={cn(
                  "mt-0.5 truncate text-xs sm:text-sm font-black tabular-nums",
                  netAmount >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                )}
              >
                {hideBalance
                  ? "••••"
                  : `${netAmount > 0 ? "+" : ""}${formatVND(netAmount)}`}
              </p>
            </div>
          </div>

          {loading || loadingMonth ? (
            <div className="flex flex-col items-center gap-4 py-4">
              <Skeleton className="size-48 rounded-full" />
              <div className="w-full space-y-2">
                <Skeleton className="h-12 w-full rounded-2xl" />
                <Skeleton className="h-12 w-full rounded-2xl" />
              </div>
            </div>
          ) : slices.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <TingViMascot variant="happy" animated className="size-18" />
              <p className="text-sm font-black text-foreground">
                Chưa có khoản chi nào trong {formatMonthTitle(monthKey)}
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"))
                }
              >
                <Plus className="size-4" />
                Ghi chi tiêu ngay
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-[220px_1fr] md:items-center">
              {/* Biểu đồ tròn Donut SVG */}
              <SpendingDonutSvg
                slices={slices}
                totalExpense={totalExpense}
                activeCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                hideNumbers={hideBalance}
              />

              {/* Danh sách xếp hạng danh mục chi nhiều nhất */}
              <div className="space-y-2">
                {slices.map((item) => {
                  const isActive = selectedCategory === item.category;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() =>
                        setSelectedCategory(isActive ? null : item.category)
                      }
                      className={cn(
                        "w-full rounded-2xl border-2 px-3 py-2.5 text-left transition-all cursor-pointer",
                        isActive
                          ? "border-emerald-400 bg-[#E8FBF3]/60 dark:border-emerald-700 dark:bg-emerald-950/35"
                          : "border-border bg-card hover:bg-muted/35"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base leading-none">
                            {item.emoji}
                          </span>
                          <span className="truncate text-xs sm:text-sm font-extrabold text-foreground">
                            {item.label}
                          </span>
                          <span className="shrink-0 text-[11px] font-bold text-muted-foreground">
                            ({item.count})
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 shrink-0">
                          <span className="text-xs sm:text-sm font-black text-foreground tabular-nums whitespace-nowrap">
                            {hideBalance ? "••••" : formatVND(item.amount)}
                          </span>
                          <span className="text-[11px] font-extrabold text-muted-foreground tabular-nums">
                            {item.percentage}%
                          </span>
                        </div>
                      </div>

                      {/* Thanh phần trăm màu danh mục */}
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(4, item.percentage))}%`,
                            backgroundColor: item.colorHex,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ================================================================= */}
      {/* 3.5. BIỂU ĐỒ XU HƯỚNG 6 THÁNG (THU VS CHI SVG)                    */}
      {/* ================================================================= */}
      {!loading && sixMonthTrend.length > 0 && (
        <SixMonthTrendChart
          data={sixMonthTrend}
          hideNumbers={hideBalance}
        />
      )}

      {/* ================================================================= */}
      {/* 4. GIỚI HẠN CHI TIÊU THEO DANH MỤC (HŨ CHI TIÊU)                  */}
      {/* ================================================================= */}
      <CategoryBudgetsSection
        monthSpentByCategory={monthSpentByCategory}
        hideNumbers={hideBalance}
      />
        </>
      )}

      {/* THẺ ẢNH STORY 9:16 CHIA SẺ TỔNG KẾT THÁNG */}
      <StoryShareDialog
        open={storyOpen}
        onOpenChange={setStoryOpen}
        initialMonthKey={monthKey}
      />

      {/* ================================================================= */}
      {/* DIALOG THÊM / SỬA VÍ                                              */}
      {/* ================================================================= */}
      <Dialog open={walletDialogOpen} onOpenChange={setWalletDialogOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="text-base font-black">
                {editingWallet ? "Sửa ví tiền" : "Thêm ví mới"}
              </DialogTitle>
            </DialogHeader>
          </div>

          <form
            onSubmit={handleSaveWallet}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
              {walletFormError && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-bold">
                    {walletFormError}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="wallet-name" className="text-xs font-extrabold">
                  Tên ví
                </Label>
                <Input
                  id="wallet-name"
                  placeholder="VD: Vietcombank, MoMo, Heo đất..."
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  maxLength={40}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wallet-balance" className="text-xs font-extrabold">
                  Số dư hiện tại (VNĐ)
                </Label>
                <MoneyInput
                  id="wallet-balance"
                  allowNegative
                  value={wBalance}
                  onValueChange={setWBalance}
                  className="font-black tabular-nums"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-extrabold">Loại ví</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  {WALLET_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setWType(opt.value)}
                      className={cn(
                        "flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border-2 px-2.5 text-xs font-extrabold transition-all cursor-pointer",
                        wType === opt.value
                          ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                          : "border-border bg-card text-foreground"
                      )}
                    >
                      <span>{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-extrabold">Màu sắc</Label>
                <div className="flex flex-wrap gap-2">
                  {WALLET_COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setWColor(c.key)}
                      aria-label={c.label}
                      className={cn(
                        "size-9 rounded-full border-2 transition-transform active:scale-90 cursor-pointer",
                        c.swatchClass,
                        wColor === c.key
                          ? "scale-110 border-foreground ring-2 ring-foreground/20"
                          : "border-transparent opacity-80"
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border-2 bg-muted/35 px-3.5 py-2.5">
                <Label htmlFor="wallet-default" className="text-xs font-extrabold">
                  Đặt làm ví mặc định
                </Label>
                <Switch
                  id="wallet-default"
                  checked={wDefault}
                  onCheckedChange={setWDefault}
                />
              </div>
            </div>

            <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
              {editingWallet && wallets.length > 1 && (
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  disabled={deletingWallet || savingWallet}
                  onClick={() => void handleDeleteWallet()}
                  aria-label="Xóa ví"
                >
                  {deletingWallet ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                disabled={savingWallet || deletingWallet}
                className="flex-1"
              >
                {savingWallet && <Loader2 className="size-4 animate-spin" />}
                <span>{editingWallet ? "Lưu thay đổi" : "Tạo ví mới"}</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG CHUYỂN TIỀN GIỮA CÁC VÍ (2 CHẠM)                           */}
      {/* ================================================================= */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
          <div className="shrink-0 px-4 pt-2 pb-2 pr-12 md:px-5 md:pt-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-black">
                <ArrowLeftRight className="size-4.5 text-primary" />
                <span>Chuyển tiền giữa các ví</span>
              </DialogTitle>
            </DialogHeader>
          </div>

          <form
            onSubmit={handleTransfer}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
              {transferError && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs font-bold">
                    {transferError}
                  </AlertDescription>
                </Alert>
              )}

              {/* Ví nguồn */}
              <div className="space-y-1.5">
                <Label className="text-xs font-extrabold text-muted-foreground">
                  Từ ví
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {wallets.map((w) => {
                    const active = fromWalletId === w.id;
                    const vis = getWalletVisual(w.color, w.type);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          setFromWalletId(w.id);
                          if (toWalletId === w.id) {
                            const other = wallets.find((x) => x.id !== w.id);
                            if (other) setToWalletId(other.id);
                          }
                        }}
                        className={cn(
                          "inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-extrabold transition-all cursor-pointer",
                          active
                            ? "border-rose-400 bg-[#FFE4EC] text-rose-800 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200"
                            : "border-border bg-card text-foreground"
                        )}
                      >
                        <span>{vis.emoji}</span>
                        <span>{w.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-center">
                <span className="flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <ArrowDown className="size-4" />
                </span>
              </div>

              {/* Ví đích */}
              <div className="space-y-1.5">
                <Label className="text-xs font-extrabold text-muted-foreground">
                  Sang ví
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {wallets
                    .filter((w) => w.id !== fromWalletId)
                    .map((w) => {
                      const active = toWalletId === w.id;
                      const vis = getWalletVisual(w.color, w.type);
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setToWalletId(w.id)}
                          className={cn(
                            "inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-extrabold transition-all cursor-pointer",
                            active
                              ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200"
                              : "border-border bg-card text-foreground"
                          )}
                        >
                          <span>{vis.emoji}</span>
                          <span>{w.name}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Số tiền chuyển */}
              <div className="space-y-2">
                <Label htmlFor="transfer-amount" className="text-xs font-extrabold">
                  Số tiền muốn chuyển (VNĐ)
                </Label>
                <MoneyInput
                  id="transfer-amount"
                  placeholder="0"
                  value={transferAmount}
                  onValueChange={setTransferAmount}
                  className="text-lg font-black tabular-nums"
                  required
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {TRANSFER_QUICK_AMOUNTS.map((pick) => (
                    <button
                      key={pick.value}
                      type="button"
                      onClick={() => setTransferAmount(String(pick.value))}
                      className="min-h-9 rounded-full border-2 border-border border-b-3 border-b-[#DCD3C4] bg-card text-xs font-black tabular-nums active:border-b-0 active:translate-y-0.5 dark:border-b-[#151A28] cursor-pointer"
                    >
                      {pick.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 z-10 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
              <Button
                type="submit"
                size="lg"
                disabled={transferring}
                className="w-full"
              >
                {transferring && <Loader2 className="size-4 animate-spin" />}
                <span>Chuyển tiền ngay</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
