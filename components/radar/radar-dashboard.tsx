"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarClock,
  CalendarSync,
  Crown,
  Eye,
  EyeOff,
  Gift,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Shirt,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import {
  calculateTotalMonthlyBurn,
  formatVND,
  getTodayInHoChiMinh,
  type SurvivalLevel,
} from "@/src/lib/billing-date";
import {
  computeMonthForecast,
  getMascotPetQuote,
} from "@/src/lib/finance-forecast";
import type { GroupContributionDTO, GroupDTO } from "@/src/lib/groups";
import { STUDENT_PRESETS, type StudentPreset } from "@/src/lib/presets";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import type { PaymentHistoryRecord } from "@/src/lib/spending-history";
import {
  ALL_TX_CATEGORIES,
  calculateDailyAllowance,
  getTxCategoryMeta,
  getVnDateKey,
  getVnMonthKey,
  type TransactionDTO,
} from "@/src/lib/wallets";
import { buildWeeklyInsight } from "@/src/lib/weekly-insights";
import {
  TingViHealthMascot,
  TingViRelaxIllustration,
  type WalletMood,
} from "@/components/brand/tingvi-illustrations";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { useMascot } from "@/components/mascot/mascot-context";
import { WeeklyInsightBubble } from "@/components/mascot/weekly-insight-bubble";
import { CalendarSyncSheet } from "@/components/calendar/calendar-sync-sheet";
import { BillCard } from "@/components/items/bill-card";
import { ItemDetailDialog } from "@/components/items/item-detail-dialog";
import { ItemFormDialog } from "@/components/items/item-form-dialog";
import { PayItemDialog } from "@/components/items/pay-item-dialog";
import type { ProfileDTO, RecurringItemDTO } from "@/components/items/types";
import { VietQRModal } from "@/components/items/vietqr-modal";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { AnnouncementBanner } from "@/components/home/announcement-banner";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { QuickPinsBar } from "@/components/transactions/quick-pins-bar";
import {
  getGroupIdFromSpace,
  makeGroupSpaceFilter,
  matchesSpaceFilter,
  SpaceTabs,
  type SpaceFilter,
} from "@/components/shared/space-tabs";
import {
  BillCardListSkeleton,
  WalletHealthSkeleton,
} from "@/components/shared/tingvi-skeletons";
import { SinkingFundSection } from "@/components/sinking/sinking-fund-section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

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

type HomeMainTab = "journal" | "bills";
type HomeStatusTab = "upcoming" | "all" | "paid" | "saving";

const EMPTY_QUICK_PRESETS: Array<{
  emoji: string;
  label: string;
  preset: StudentPreset;
}> = [
  {
    emoji: "🏠",
    label: "Tiền phòng trọ",
    preset:
      STUDENT_PRESETS.find((p) => p.id === "rent") ?? STUDENT_PRESETS[0],
  },
  {
    emoji: "📱",
    label: "Gói 4G / Wifi",
    preset:
      STUDENT_PRESETS.find((p) => p.id === "telecom") ?? STUDENT_PRESETS[2],
  },
  {
    emoji: "🎬",
    label: "Gói dùng thử (CapCut/Canva)",
    preset: {
      id: "trial-capcut-canva",
      label: "Dùng thử CapCut/Canva",
      name: "Dùng thử CapCut / Canva",
      category: "AI & Công cụ",
      item_type: "trial",
      suggested_amount: 199_000,
      is_variable_amount: false,
      split_count: 1,
      billing_cycle: "monthly",
      payment_source: "App Store / Google Play",
      serviceKey: "trial",
      notes: "Hủy trước ngày hết hạn để không bị tự gia hạn",
    },
  },
];

function getAllowanceTheme(mood: WalletMood) {
  if (mood === "alert") {
    return {
      cardClass:
        "border-rose-200 bg-gradient-to-br from-[#FFE4EC]/90 via-card to-[#FEF3C7]/40 dark:border-rose-900/70 dark:from-rose-950/35 dark:via-card dark:to-card",
      barClass: "bg-gradient-to-r from-rose-400 to-rose-500",
      amountClass: "text-rose-600 dark:text-rose-400",
      pillClass:
        "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800",
    };
  }
  if (mood === "worried") {
    return {
      cardClass:
        "border-amber-200 bg-gradient-to-br from-[#FEF3C7]/85 via-card to-[#FFE4EC]/30 dark:border-amber-900/70 dark:from-amber-950/35 dark:via-card dark:to-card",
      barClass: "bg-gradient-to-r from-amber-400 to-orange-400",
      amountClass: "text-amber-700 dark:text-amber-400",
      pillClass:
        "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
    };
  }
  return {
    cardClass:
      "border-emerald-200 bg-gradient-to-br from-[#E8FBF3]/95 via-card to-[#E0F2FE]/45 dark:border-emerald-900/70 dark:from-emerald-950/35 dark:via-card dark:to-card",
    barClass: "bg-gradient-to-r from-emerald-400 to-emerald-500",
    amountClass: "text-emerald-600 dark:text-emerald-400",
    pillClass:
      "bg-[#E8FBF3] text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
  };
}

function formatVnShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatVnTimeOnly(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function formatDayGroupHeader(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return "Hôm nay";
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const yesterdayDate = new Date(Date.UTC(ty, tm - 1, td - 1));
  const yesterdayKey = `${yesterdayDate.getUTCFullYear()}-${String(
    yesterdayDate.getUTCMonth() + 1
  ).padStart(2, "0")}-${String(yesterdayDate.getUTCDate()).padStart(2, "0")}`;
  if (dateKey === yesterdayKey) return "Hôm qua";
  const [, m, d] = dateKey.split("-");
  return `${d}/${m}`;
}

export function RadarDashboard() {
  const { isPro, openUpgradeModal } = usePro();
  const { hideAmounts, toggleHideAmounts } = usePrivacy();
  const {
    openWardrobe,
    openQuests,
    claimableQuestsCount,
    allQuestsClaimed,
    mascotAffection,
    petMascot,
  } = useMascot();
  const currentMonthKey = React.useMemo(() => getVnMonthKey(), []);
  const todayKey = React.useMemo(() => getTodayInHoChiMinh(), []);
  const [insightHidden, setInsightHidden] = React.useState(false);

  // Tương tác xoa đầu Bé Ví trực tiếp trên thẻ Hero
  const [petWiggle, setPetWiggle] = React.useState(false);
  const [petTapCount, setPetTapCount] = React.useState(0);
  const [petSpeech, setPetSpeech] = React.useState<string | null>(null);
  const [petHearts, setPetHearts] = React.useState<Array<{ id: number; left: number }>>([]);
  const petSpeechTimerRef = React.useRef<number | null>(null);

  // Tìm kiếm & lọc Sổ hôm nay
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [txSearch, setTxSearch] = React.useState("");
  const [txCatFilter, setTxCatFilter] = React.useState<string>("all");
  const [txWalletFilter, setTxWalletFilter] = React.useState<string>("all");

  const [analytics, setAnalytics] = React.useState<AnalyticsDTO | null>(null);
  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [transactions, setTransactions] = React.useState<TransactionDTO[]>([]);
  const [recentPayments, setRecentPayments] = React.useState<
    PaymentHistoryRecord[]
  >([]);
  const [loadingPaid, setLoadingPaid] = React.useState(false);

  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [togglingItemId, setTogglingItemId] = React.useState<string | null>(
    null
  );

  const [mainTab, setMainTab] = React.useState<HomeMainTab>("journal");
  const [spaceFilter, setSpaceFilter] = React.useState<SpaceFilter>("all");
  const [statusTab, setStatusTab] = React.useState<HomeStatusTab>("upcoming");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [initialPreset, setInitialPreset] =
    React.useState<StudentPreset | null>(null);
  const [detailItemId, setDetailItemId] = React.useState<string | null>(null);
  const [payingItem, setPayingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [qrItem, setQrItem] = React.useState<RecurringItemDTO | null>(null);
  const [calendarSyncOpen, setCalendarSyncOpen] = React.useState(false);

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Tải song song toàn bộ dữ liệu với Promise.all
  const fetchAll = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const [analyticsRes, itemsRes, profileRes, groupsRes, txRes] =
        await Promise.all([
          fetch("/api/analytics", { cache: "no-store" }),
          fetch("/api/items?status=active", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
          fetch("/api/groups", { cache: "no-store" }),
          fetch("/api/transactions?limit=200", {
            cache: "no-store",
          }),
        ]);

      const [analyticsJson, itemsJson] = await Promise.all([
        analyticsRes.json(),
        itemsRes.json(),
      ]);

      if (!analyticsRes.ok) {
        setErrorMessage(
          analyticsJson.error || "Không thể tải dữ liệu Trang chủ."
        );
        return;
      }

      if (!itemsRes.ok) {
        setErrorMessage(
          itemsJson.error || "Không thể tải danh sách khoản chi."
        );
        return;
      }

      setAnalytics(analyticsJson);
      setItems(itemsJson.items ?? []);

      if (profileRes.ok) {
        const profileJson = await profileRes.json();
        if (profileJson.profile) {
          setProfile(profileJson.profile);
        }
      }

      if (groupsRes.ok) {
        const groupsJson = await groupsRes.json();
        setGroups(groupsJson.groups ?? []);
      }

      if (txRes.ok) {
        const txJson = await txRes.json();
        setTransactions((txJson.transactions ?? []) as TransactionDTO[]);
      }
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchRecentPayments = React.useCallback(async () => {
    setLoadingPaid(true);
    try {
      const res = await fetch("/api/analytics/history", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setRecentPayments(json.recent_payments ?? []);
      }
    } catch {
      // Bỏ qua lỗi phụ
    } finally {
      setLoadingPaid(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Lắng nghe Optimistic UI từ Bottom Sheet Ghi nhanh 3 giây
  React.useEffect(() => {
    const onOptimistic = (event: Event) => {
      const custom = event as CustomEvent<{ tx: TransactionDTO }>;
      const tx = custom.detail?.tx;
      if (!tx) return;
      setTransactions((prev) => [tx, ...prev]);
      const cat = getTxCategoryMeta(tx.category, tx.type);
      showToast(
        `${cat.emoji} Đã ghi ${tx.type === "income" ? "+" : "-"}${formatVND(tx.amount)}`
      );
    };

    const onConfirmed = (event: Event) => {
      const custom = event as CustomEvent<{
        tempId: string;
        tx: TransactionDTO;
      }>;
      if (!custom.detail?.tx) return;
      setTransactions((prev) =>
        prev.map((row) =>
          row.id === custom.detail.tempId ? custom.detail.tx : row
        )
      );
    };

    const onRollback = (event: Event) => {
      const custom = event as CustomEvent<{ tempId: string; error?: string }>;
      if (!custom.detail?.tempId) return;
      setTransactions((prev) =>
        prev.filter((row) => row.id !== custom.detail.tempId)
      );
      if (custom.detail.error) {
        setErrorMessage(custom.detail.error);
      }
    };

    const onTxChanged = () => {
      void fetchAll();
    };

    const onRecurringChanged = () => {
      void fetchAll();
    };

    window.addEventListener("tingvi:tx-optimistic", onOptimistic);
    window.addEventListener("tingvi:tx-confirmed", onConfirmed);
    window.addEventListener("tingvi:tx-rollback", onRollback);
    window.addEventListener("tingvi:tx-changed", onTxChanged);
    window.addEventListener("tingvi:recurring-changed", onRecurringChanged);

    return () => {
      window.removeEventListener("tingvi:tx-optimistic", onOptimistic);
      window.removeEventListener("tingvi:tx-confirmed", onConfirmed);
      window.removeEventListener("tingvi:tx-rollback", onRollback);
      window.removeEventListener("tingvi:tx-changed", onTxChanged);
      window.removeEventListener(
        "tingvi:recurring-changed",
        onRecurringChanged
      );
    };
  }, [fetchAll, showToast]);

  // Hỗ trợ shortcut PWA /?action=add
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "add") {
      window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"));
      params.delete("action");
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }
  }, []);

  React.useEffect(() => {
    if (mainTab === "bills" && statusTab === "paid") {
      void fetchRecentPayments();
    }
  }, [mainTab, statusTab, fetchRecentPayments]);

  React.useEffect(() => {
    const handleRefresh = () => {
      void fetchAll();
      if (mainTab === "bills" && statusTab === "paid") {
        void fetchRecentPayments();
      }
    };
    window.addEventListener("tingvi:data-updated", handleRefresh);
    return () =>
      window.removeEventListener("tingvi:data-updated", handleRefresh);
  }, [fetchAll, fetchRecentPayments, mainTab, statusTab]);

  function openQuickAdd(preset: StudentPreset | null = null) {
    setEditingItem(null);
    setInitialPreset(preset);
    setFormOpen(true);
  }

  function openEdit(item: RecurringItemDTO) {
    setInitialPreset(null);
    setEditingItem(item);
    setFormOpen(true);
  }

  async function handleDeleteTx(tx: TransactionDTO) {
    if (tx.id.startsWith("temp-")) return;
    // Optimistic delete
    const previous = transactions;
    setTransactions((prev) => prev.filter((row) => row.id !== tx.id));
    showToast("Đã xóa giao dịch!");
    try {
      const res = await fetch(`/api/transactions/${tx.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setTransactions(previous);
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || "Không thể xóa giao dịch.");
      }
    } catch {
      setTransactions(previous);
      setErrorMessage("Mất kết nối, không thể xóa giao dịch.");
    }
  }

  async function handleUpdateStatus(
    item: RecurringItemDTO,
    nextStatus: ItemStatus
  ) {
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(
          data.error || "Không thể cập nhật trạng thái khoản chi."
        );
        return;
      }

      const msg =
        nextStatus === "cancelled"
          ? `Đã đánh dấu "${item.name}" là Đã hủy.`
          : nextStatus === "paused"
            ? `Đã tạm dừng "${item.name}".`
            : `Đã kích hoạt lại "${item.name}".`;
      showToast(msg);
      await fetchAll();
    } catch {
      setErrorMessage("Lỗi kết nối khi cập nhật trạng thái khoản chi.");
    }
  }

  async function handleDelete(item: RecurringItemDTO) {
    const confirmed = window.confirm(
      `Bạn chắc chắn muốn xóa khoản "${item.name}"? Lịch sử thanh toán liên quan cũng sẽ bị xóa.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast(`Đã xóa "${item.name}".`);
        await fetchAll();
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || "Không thể xóa khoản chi.");
      }
    } catch {
      setErrorMessage("Lỗi kết nối khi xóa khoản chi.");
    }
  }

  async function handleToggleContribution(item: RecurringItemDTO) {
    if (!item.group_id) return;
    setTogglingItemId(item.id);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/groups/contributions/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: item.id,
          due_date: item.next_due_date,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(
          data.error || "Không thể cập nhật trạng thái đóng phần của bạn."
        );
        return;
      }

      const nextContribs = (data.contributions ?? []) as GroupContributionDTO[];
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                group_contributions: nextContribs,
                my_contributed: Boolean(data.contributed),
              }
            : row
        )
      );
      if (data.contributed) {
        triggerSparkleBurst();
      }
      showToast(
        data.message ||
          (data.contributed
            ? `Đã tích bạn đã đóng "${item.name}"!`
            : `Đã bỏ tích "${item.name}".`)
      );
    } catch {
      setErrorMessage("Lỗi kết nối khi cập nhật trạng thái đóng tiền.");
    } finally {
      setTogglingItemId(null);
    }
  }

  const activeItems = React.useMemo(
    () => items.filter((item) => item.status === "active"),
    [items]
  );

  const spaceCounts = React.useMemo(() => {
    const counts: Record<string, number> = {
      all: activeItems.length,
      personal: activeItems.filter((i) => !i.group_id).length,
    };
    for (const g of groups) {
      counts[makeGroupSpaceFilter(g.id)] = activeItems.filter(
        (i) => i.group_id === g.id
      ).length;
    }
    return counts;
  }, [activeItems, groups]);

  const scopedItems = React.useMemo(
    () => activeItems.filter((item) => matchesSpaceFilter(item, spaceFilter)),
    [activeItems, spaceFilter]
  );

  const selectedGroupId = getGroupIdFromSpace(spaceFilter);
  const detailItem = React.useMemo(
    () => items.find((i) => i.id === detailItemId) ?? null,
    [items, detailItemId]
  );

  // Giao dịch thuộc tháng hiện tại (cho chỉ số Hôm nay được tiêu & Sổ hôm nay)
  const monthTransactions = React.useMemo(
    () =>
      transactions.filter(
        (tx) => getVnMonthKey(tx.occurred_at) === currentMonthKey
      ),
    [transactions, currentMonthKey]
  );

  // Tổng đã chi hằng ngày trong tháng này
  const dailyExpenseThisMonth = React.useMemo(
    () =>
      monthTransactions
        .filter((tx) => tx.type === "expense")
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions]
  );

  // Lời nhắc khéo hằng tuần của Bé Ví (so sánh 7 ngày qua vs 7 ngày trước đó)
  const weeklyInsight = React.useMemo(
    () =>
      buildWeeklyInsight({
        transactions: transactions.map((tx) => ({
          type: tx.type,
          amount: tx.amount,
          category: tx.category,
          occurred_at: tx.occurred_at,
        })),
        recurringItems: activeItems.map((it) => ({
          name: it.name,
          amount: it.amount,
          split_count: it.split_count,
          days_left: it.days_left,
          status: it.status,
        })),
        todayISO: todayKey,
      }),
    [transactions, activeItems, todayKey]
  );

  const monthlyBudget =
    analytics?.budget_limit ?? profile?.monthly_budget_limit ?? 5_000_000;

  const recurringMonthlyTotal = React.useMemo(() => {
    if (analytics) return analytics.monthly_burn;
    return calculateTotalMonthlyBurn(
      activeItems.map((item) => ({
        amount: item.amount,
        split_count: item.split_count,
        billing_cycle: item.billing_cycle,
        custom_interval_days: item.custom_interval_days,
        item_type: item.item_type,
        status: item.status,
      }))
    );
  }, [analytics, activeItems]);

  const due7dTotal = React.useMemo(() => {
    let total = 0;
    for (const item of activeItems) {
      if (item.item_type === "trial") continue;
      if (item.days_left <= 7) {
        total += item.my_share;
      }
    }
    return total;
  }, [activeItems]);

  // Chỉ số "Hôm nay được tiêu" + Dự báo cuối tháng
  const dailyAllowance = React.useMemo(
    () =>
      calculateDailyAllowance({
        monthlyBudget,
        recurringMonthlyTotal,
        dailyExpenseThisMonth,
        todayISO: todayKey,
      }),
    [monthlyBudget, recurringMonthlyTotal, dailyExpenseThisMonth, todayKey]
  );

  const monthForecast = React.useMemo(
    () =>
      computeMonthForecast({
        monthlyBudget,
        recurringMonthlyTotal,
        dailyExpenseThisMonth,
        todayISO: todayKey,
      }),
    [monthlyBudget, recurringMonthlyTotal, dailyExpenseThisMonth, todayKey]
  );

  function handlePetMascot() {
    const nextTap = petTapCount + 1;
    setPetTapCount(nextTap);
    setPetWiggle(true);
    window.setTimeout(() => setPetWiggle(false), 520);

    const heartId = Date.now() + nextTap;
    const left = 35 + ((nextTap * 19) % 35);
    setPetHearts((prev) => [...prev.slice(-4), { id: heartId, left }]);
    window.setTimeout(() => {
      setPetHearts((prev) => prev.filter((h) => h.id !== heartId));
    }, 950);

    const hourVn = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        hour12: false,
      }).format(new Date())
    );
    const quote = getMascotPetQuote({
      hourVn: Number.isFinite(hourVn) ? hourVn : 12,
      status: monthForecast.status,
      affection: mascotAffection + 1,
      tapCount: nextTap,
    });
    setPetSpeech(quote);
    if (petSpeechTimerRef.current) window.clearTimeout(petSpeechTimerRef.current);
    petSpeechTimerRef.current = window.setTimeout(() => {
      setPetSpeech(null);
    }, 3600);

    void petMascot();
  }

  const { overdueItems, urgentItems, upcomingItems, allSortedItems } =
    React.useMemo(() => {
      const sorted = [...scopedItems].sort((a, b) => a.days_left - b.days_left);

      const overdue = sorted.filter((item) => item.days_left < 0);
      const urgent = sorted
        .filter((item) => item.days_left >= 0 && item.days_left <= 2)
        .sort((a, b) => {
          const aTrial = a.item_type === "trial";
          const bTrial = b.item_type === "trial";
          if (aTrial !== bTrial) return aTrial ? -1 : 1;
          return a.days_left - b.days_left;
        });
      const upcoming = sorted.filter(
        (item) => item.days_left >= 3 && item.days_left <= 7
      );

      return {
        overdueItems: overdue,
        urgentItems: urgent,
        upcomingItems: upcoming,
        allSortedItems: sorted,
      };
    }, [scopedItems]);

  // Danh sách ví xuất hiện trong giao dịch tháng để tạo chip lọc nhanh
  const txWalletOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const tx of monthTransactions) {
      if (tx.wallet_id && tx.wallet_name) {
        map.set(tx.wallet_id, tx.wallet_name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [monthTransactions]);

  const hasActiveTxFilter =
    txSearch.trim().length > 0 ||
    txCatFilter !== "all" ||
    txWalletFilter !== "all";

  const filteredMonthTransactions = React.useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return monthTransactions.filter((tx) => {
      if (txCatFilter !== "all" && tx.category !== txCatFilter) return false;
      if (txWalletFilter !== "all" && tx.wallet_id !== txWalletFilter) {
        return false;
      }
      if (q) {
        const cat = getTxCategoryMeta(tx.category, tx.type);
        const hay = `${tx.note} ${cat.label} ${tx.wallet_name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [monthTransactions, txSearch, txCatFilter, txWalletFilter]);

  const filteredTotals = React.useMemo(() => {
    let expense = 0;
    let income = 0;
    for (const tx of filteredMonthTransactions) {
      if (tx.type === "income") income += tx.amount;
      else expense += tx.amount;
    }
    return { expense, income, count: filteredMonthTransactions.length };
  }, [filteredMonthTransactions]);

  // Nhóm giao dịch Sổ hôm nay theo ngày (Hôm nay, Hôm qua, dd/MM)
  const groupedTransactions = React.useMemo(() => {
    const map = new Map<
      string,
      { dateKey: string; label: string; dayExpense: number; list: TransactionDTO[] }
    >();
    for (const tx of filteredMonthTransactions) {
      const dateKey = getVnDateKey(tx.occurred_at);
      const existing = map.get(dateKey);
      if (existing) {
        existing.list.push(tx);
        if (tx.type === "expense") existing.dayExpense += tx.amount;
      } else {
        map.set(dateKey, {
          dateKey,
          label: formatDayGroupHeader(dateKey, todayKey),
          dayExpense: tx.type === "expense" ? tx.amount : 0,
          list: [tx],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      b.dateKey.localeCompare(a.dateKey)
    );
  }, [filteredMonthTransactions, todayKey]);

  const allowanceWalletMood: WalletMood =
    dailyAllowance.mood === "alarm" ? "alert" : dailyAllowance.mood;
  const allowanceTheme = getAllowanceTheme(allowanceWalletMood);
  const clampedPercent = Math.min(100, Math.max(0, dailyAllowance.usedPercent));
  const upcomingTotalCount =
    overdueItems.length + urgentItems.length + upcomingItems.length;

  function renderCard(item: RecurringItemDTO) {
    return (
      <BillCard
        key={item.id}
        item={item}
        togglingContribution={togglingItemId === item.id}
        onOpenDetail={(target) => setDetailItemId(target.id)}
        onPay={setPayingItem}
        onToggleContribution={(target) => void handleToggleContribution(target)}
        onOpenQR={setQrItem}
        onEdit={openEdit}
        onUpdateStatus={(target, status) =>
          void handleUpdateStatus(target, status)
        }
        onDelete={(target) => void handleDelete(target)}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Banner thông báo toàn app từ Admin (nếu có) */}
      <AnnouncementBanner />

      {/* Gợi ý cài app ra màn hình chính 1 lần có nút đóng */}
      <InstallAppCard variant="banner" />

      {/* ĐẦU TRANG 1 HÀNG GỌN */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
          Trang chủ
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          {/* Nút icon Đồng bộ Lịch gọn góc phải */}
          <button
            type="button"
            title="Đồng bộ Lịch điện thoại"
            aria-label="Đồng bộ Lịch điện thoại"
            onClick={() => {
              if (isPro) {
                setCalendarSyncOpen(true);
              } else {
                openUpgradeModal("calendar_sync");
              }
            }}
            className="relative inline-flex h-9 w-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-2xl border-2 border-sky-200 border-b-3 border-b-sky-300 bg-[#E0F2FE] text-sky-700 transition-all hover:bg-sky-100 active:translate-y-0.5 active:border-b-0 cursor-pointer dark:border-sky-800 dark:border-b-sky-900 dark:bg-sky-950/50 dark:text-sky-300"
          >
            <CalendarSync className="size-4.5 shrink-0" />
            <span className="hidden sm:inline text-xs font-extrabold whitespace-nowrap">
              Đồng bộ lịch
            </span>
            {!isPro && (
              <>
                <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-amber-400 text-amber-950 ring-2 ring-background sm:hidden">
                  <Crown className="size-2.5 fill-amber-950/20" />
                </span>
                <ProCrownBadge size="xs" className="hidden sm:inline-flex" />
              </>
            )}
          </button>

          {/* Desktop nút Ghi nhanh 3 giây */}
          <Button
            size="sm"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"))
            }
            className="hidden sm:inline-flex h-9"
          >
            <Zap className="size-4" />
            <span>Ghi Chi / Thu</span>
          </Button>
        </div>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] px-3.5 py-2.5 text-emerald-950 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
        >
          <TingViMascot variant="happy" className="size-8 shrink-0" />
          <p className="text-xs font-extrabold leading-snug">{toastMessage}</p>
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
      {/* THẺ CHÍNH TRÊN CÙNG — "HÔM NAY ĐƯỢC TIÊU"                         */}
      {/* ================================================================= */}
      {loading ? (
        <WalletHealthSkeleton />
      ) : (
        <Card className={cn("overflow-hidden", allowanceTheme.cardClass)}>
          <CardContent className="p-4 pr-3 sm:p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-black text-muted-foreground">
                      Hôm nay được tiêu
                    </span>
                    <button
                      type="button"
                      onClick={toggleHideAmounts}
                      aria-label={hideAmounts ? "Hiện số tiền" : "Ẩn số tiền"}
                      title={hideAmounts ? "Hiện số tiền" : "Ẩn số tiền"}
                      className="inline-flex size-6 items-center justify-center rounded-full bg-card/85 text-muted-foreground hover:text-foreground active:scale-90 cursor-pointer"
                    >
                      {hideAmounts ? (
                        <EyeOff className="size-3.5" />
                      ) : (
                        <Eye className="size-3.5" />
                      )}
                    </button>
                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full border px-2 py-0 text-[10px] font-black",
                        allowanceTheme.pillClass
                      )}
                    >
                      {dailyAllowance.isOverBudget
                        ? "Hôm nay bóp miệng nhẹ nha!"
                        : `Còn ${dailyAllowance.daysRemaining} ngày`}
                    </Badge>
                  </div>

                  <p
                    className={cn(
                      "text-3xl sm:text-4xl font-black tracking-tight tabular-nums whitespace-nowrap",
                      allowanceTheme.amountClass
                    )}
                  >
                    <AnimatedNumber
                      value={dailyAllowance.dailyAmount}
                      formatter={formatVND}
                      masked={hideAmounts}
                    />
                  </p>

                  {/* 1 dòng dự báo cuối tháng thông minh */}
                  <p
                    className={cn(
                      "text-xs font-extrabold leading-snug",
                      monthForecast.status === "warning" ||
                        monthForecast.status === "over"
                        ? "text-rose-600 dark:text-rose-300"
                        : "text-emerald-700 dark:text-emerald-300"
                    )}
                  >
                    {hideAmounts ? "✨ Bật hiển thị để xem dự báo cuối tháng" : monthForecast.message}
                  </p>
                </div>

                {/* Bé Ví tương tác trực tiếp: chạm để xoa đầu + lối tắt Tủ đồ */}
                <div className="relative flex shrink-0 flex-col items-center gap-1">
                  {petHearts.map((heart) => (
                    <span
                      key={heart.id}
                      aria-hidden="true"
                      style={{ left: `${heart.left}%` }}
                      className="pointer-events-none absolute -top-2 z-20 text-base animate-heart-float"
                    >
                      💖
                    </span>
                  ))}

                  <button
                    type="button"
                    onClick={handlePetMascot}
                    title="Chạm để xoa đầu Bé Ví!"
                    aria-label="Xoa đầu Bé Ví"
                    className={cn(
                      "relative shrink-0 transition-transform active:scale-90 cursor-pointer",
                      petWiggle && "[animation:tingvi-wiggle_0.45s_ease-in-out]"
                    )}
                  >
                    <TingViHealthMascot
                      mood={allowanceWalletMood}
                      className="size-16 sm:size-20"
                    />
                  </button>

                  <div className="flex items-center gap-1">
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100/90 px-1.5 py-0.5 text-[10px] font-black text-rose-700 tabular-nums dark:bg-rose-950/70 dark:text-rose-200">
                      ❤️ {mascotAffection}
                    </span>
                    <button
                      type="button"
                      onClick={openWardrobe}
                      aria-label="Mở Tủ đồ Bé Ví"
                      className="inline-flex items-center gap-0.5 rounded-full border border-rose-300 bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white shadow-xs transition-transform active:scale-90 cursor-pointer"
                    >
                      <Shirt className="size-2.5" />
                      <span>Tủ đồ</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Lời thoại Bé Ví khi vừa xoa đầu */}
              {petSpeech && (
                <div className="rounded-2xl border-2 border-emerald-200/90 bg-white/90 px-3 py-1.5 text-xs font-extrabold text-foreground shadow-xs animate-in fade-in-0 zoom-in-95 duration-150 dark:border-emerald-800/70 dark:bg-[#171C24]/95">
                  💬 {petSpeech}
                </div>
              )}

              {/* Thanh tiến độ ngân sách tháng */}
              <div className="space-y-2">
                <div className="relative h-3 w-full overflow-hidden rounded-full border border-black/5 bg-white/90 dark:bg-[#131722]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      allowanceTheme.barClass
                    )}
                    style={{ width: `${clampedPercent}%` }}
                  />
                </div>

                {/* Đúng 2 thông tin cực ngắn 1 hàng */}
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="truncate text-muted-foreground tabular-nums">
                    Đã chi tháng này:{" "}
                    <strong className="font-black text-foreground">
                      {hideAmounts ? "••••••" : formatVND(dailyExpenseThisMonth)}
                    </strong>
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums whitespace-nowrap">
                    Sắp đến hạn:{" "}
                    <strong className="font-black text-foreground">
                      {hideAmounts ? "••••••" : formatVND(due7dTotal)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dải Ghim Chi 1 Chạm (kèm Undo 5 giây) */}
      {!loading && <QuickPinsBar />}

      {/* Bong bóng Bé Ví nhắc khéo tuần này (bấm tắt gọn được) */}
      {!loading && !insightHidden && (
        <WeeklyInsightBubble
          insight={weeklyInsight}
          compact
          dismissible
          onDismiss={() => setInsightHidden(true)}
          onOpenWardrobe={openWardrobe}
        />
      )}

      {/* Thanh rút gọn 1 dòng Nhiệm vụ hôm nay (chỉ hiện khi chưa nhận hết quà) */}
      {!loading && !allQuestsClaimed && (
        <button
          type="button"
          onClick={openQuests}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border-2 border-amber-200 border-b-4 border-b-amber-300 bg-[#FEF3C7]/80 px-3.5 py-2 text-left transition-all hover:bg-[#FEF3C7] active:border-b-0 active:translate-y-[3px] dark:border-amber-800 dark:border-b-amber-950 dark:bg-amber-950/40 cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="relative flex size-7 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-amber-950">
              <Gift className="size-4" />
              {claimableQuestsCount > 0 && (
                <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-rose-500 ring-2 ring-[#FEF3C7] animate-ping" />
              )}
            </span>
            <span className="truncate text-xs font-black text-amber-950 dark:text-amber-100">
              {claimableQuestsCount > 0
                ? `Bạn có ${claimableQuestsCount} quà nhiệm vụ đang chờ nhận!`
                : "Nhiệm vụ vui hôm nay · Nhận tối đa +50 Xu"}
            </span>
          </span>
          <span className="shrink-0 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-black text-white">
            {claimableQuestsCount > 0 ? "Nhận ngay" : "Mở"}
          </span>
        </button>
      )}

      {/* ================================================================= */}
      {/* DẢI 2 TAB CHÍNH: SỔ HÔM NAY | HÓA ĐƠN SẮP TỚI                     */}
      {/* ================================================================= */}
      <div
        role="tablist"
        aria-label="Chuyển mục Trang chủ"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-border bg-muted/50 p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "journal"}
          onClick={() => setMainTab("journal")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 px-2.5 py-1.5 text-xs sm:text-sm font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
            mainTab === "journal"
              ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <NotebookPen className="size-4 shrink-0" />
          <span>Sổ hôm nay</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "bills"}
          onClick={() => setMainTab("bills")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 px-2.5 py-1.5 text-xs sm:text-sm font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
            mainTab === "bills"
              ? "border-rose-600 border-b-rose-700 bg-rose-500 text-white"
              : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <CalendarClock className="size-4 shrink-0" />
          <span>Hóa đơn sắp tới</span>
          {upcomingTotalCount > 0 && (
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums",
                mainTab === "bills"
                  ? "bg-white/25 text-white"
                  : "bg-rose-500 text-white"
              )}
            >
              {upcomingTotalCount}
            </span>
          )}
        </button>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: SỔ HÔM NAY (CHI / THU HẰNG NGÀY THEO NGÀY)                 */}
      {/* ================================================================= */}
      {mainTab === "journal" && (
        <section className="space-y-3">
          {/* Thanh tiêu đề + nút kính lúp mở tìm kiếm & lọc nhanh */}
          {!loading && monthTransactions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-muted-foreground">
                  {hasActiveTxFilter
                    ? `Đang lọc ${filteredTotals.count} khoản`
                    : `${monthTransactions.length} giao dịch tháng này`}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    if (searchOpen && hasActiveTxFilter) {
                      setTxSearch("");
                      setTxCatFilter("all");
                      setTxWalletFilter("all");
                    }
                    setSearchOpen((v) => !v);
                  }}
                  aria-label="Tìm kiếm và lọc giao dịch"
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-extrabold transition-all active:scale-95 cursor-pointer",
                    searchOpen || hasActiveTxFilter
                      ? "border-emerald-500 bg-[#E8FBF3] text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "border-border bg-card text-foreground hover:bg-muted/50"
                  )}
                >
                  {searchOpen ? (
                    <X className="size-3.5" />
                  ) : (
                    <Search className="size-3.5" />
                  )}
                  <span>{searchOpen ? "Đóng lọc" : "Tìm kiếm"}</span>
                </button>
              </div>

              {(searchOpen || hasActiveTxFilter) && (
                <div className="space-y-2 rounded-2xl border-2 border-border bg-card p-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="search"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder='Tìm ghi chú: "trà sữa", "xăng"...'
                      className="h-10 w-full rounded-xl border-2 border-input bg-background pl-9 pr-3 text-base font-semibold outline-none focus:border-primary md:text-sm"
                    />
                  </div>

                  {/* Lọc nhanh theo danh mục */}
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setTxCatFilter("all")}
                      className={cn(
                        "min-h-8 shrink-0 rounded-full border px-2.5 text-[11px] font-extrabold cursor-pointer",
                        txCatFilter === "all"
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-border bg-muted/40 text-muted-foreground"
                      )}
                    >
                      Tất cả
                    </button>
                    {ALL_TX_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setTxCatFilter(cat.id)}
                        className={cn(
                          "min-h-8 shrink-0 rounded-full border px-2.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer",
                          txCatFilter === cat.id
                            ? "border-rose-400 bg-rose-500 text-white"
                            : "border-border bg-muted/40 text-muted-foreground"
                        )}
                      >
                        {cat.emoji} {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Lọc nhanh theo Ví (nếu có > 1 ví) */}
                  {txWalletOptions.length > 1 && (
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setTxWalletFilter("all")}
                        className={cn(
                          "min-h-7 shrink-0 rounded-full border px-2.5 text-[11px] font-extrabold cursor-pointer",
                          txWalletFilter === "all"
                            ? "border-sky-500 bg-sky-500 text-white"
                            : "border-border bg-muted/30 text-muted-foreground"
                        )}
                      >
                        Mọi ví
                      </button>
                      {txWalletOptions.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setTxWalletFilter(w.id)}
                          className={cn(
                            "min-h-7 shrink-0 rounded-full border px-2.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer",
                            txWalletFilter === w.id
                              ? "border-sky-500 bg-sky-500 text-white"
                              : "border-border bg-muted/30 text-muted-foreground"
                          )}
                        >
                          {w.name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Tổng tiền của các khoản đang lọc */}
                  {hasActiveTxFilter && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-1.5 text-xs font-extrabold tabular-nums">
                      <span className="text-rose-600 dark:text-rose-400">
                        Chi:{" "}
                        {hideAmounts
                          ? "••••••"
                          : `-${formatVND(filteredTotals.expense)}`}
                      </span>
                      {filteredTotals.income > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Thu:{" "}
                          {hideAmounts
                            ? "••••••"
                            : `+${formatVND(filteredTotals.income)}`}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setTxSearch("");
                          setTxCatFilter("all");
                          setTxWalletFilter("all");
                        }}
                        className="text-[11px] text-primary hover:underline cursor-pointer"
                      >
                        Xóa lọc
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {loading ? (
            <BillCardListSkeleton count={3} />
          ) : hasActiveTxFilter && groupedTransactions.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center gap-2 py-7 text-center">
                <p className="text-sm font-black text-foreground">
                  Không tìm thấy giao dịch nào khớp bộ lọc
                </p>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setTxSearch("");
                    setTxCatFilter("all");
                    setTxWalletFilter("all");
                  }}
                >
                  Xem lại tất cả
                </Button>
              </CardContent>
            </Card>
          ) : groupedTransactions.length === 0 ? (
            <Card className="border-2 border-dashed border-emerald-200 bg-gradient-to-b from-[#E8FBF3]/45 via-card to-card dark:border-emerald-900/70 dark:from-emerald-950/20">
              <CardContent className="flex flex-col items-center gap-3 px-4 py-8 text-center">
                <TingViMascot variant="happy" animated className="size-20" />
                <div className="space-y-1">
                  <p className="text-base font-black text-foreground">
                    Hôm nay chưa tốn đồng nào!
                  </p>
                  <p className="text-xs font-semibold text-muted-foreground max-w-xs">
                    Gõ nhanh 3 giây kiểu &ldquo;cơm tấm 40k&rdquo; hay &ldquo;trà sữa 35k&rdquo; để TingVí giữ ví giúp bạn nhé.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("tingvi:open-quick-add")
                    )
                  }
                >
                  <Plus className="size-4" />
                  Ghi khoản đầu tiên
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {groupedTransactions.map((group) => (
                <div key={group.dateKey} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </span>
                    {group.dayExpense > 0 && (
                      <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                        {hideAmounts
                          ? "••••••"
                          : `-${formatVND(group.dayExpense)}`}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {group.list.map((tx) => {
                      const cat = getTxCategoryMeta(tx.category, tx.type);
                      const isIncome = tx.type === "income";
                      const title = tx.note?.trim() || cat.label;
                      const isPending = tx.id.startsWith("temp-");

                      return (
                        <div
                          key={tx.id}
                          className={cn(
                            "flex items-center justify-between gap-2.5 rounded-3xl border-2 border-border bg-card px-3 py-2.5 shadow-[0_3px_0_0_rgba(180,165,142,0.12)] transition-opacity dark:shadow-[0_3px_0_0_rgba(0,0,0,0.28)]",
                            isPending && "opacity-75"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              window.dispatchEvent(
                                new CustomEvent("tingvi:open-quick-add", {
                                  detail: { tx },
                                })
                              )
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                          >
                            <span
                              className={cn(
                                "flex size-10 shrink-0 items-center justify-center rounded-2xl text-lg",
                                cat.softBgClass
                              )}
                            >
                              {cat.emoji}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-black text-foreground">
                                {title}
                              </p>
                              <p className="truncate text-[11px] font-bold text-muted-foreground">
                                {cat.label}
                                {tx.wallet_name ? ` · ${tx.wallet_name}` : ""}
                                {" · "}
                                {formatVnTimeOnly(tx.occurred_at)}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={cn(
                                "text-sm font-black tabular-nums whitespace-nowrap",
                                isIncome
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              )}
                            >
                              {hideAmounts
                                ? "••••••"
                                : `${isIncome ? "+" : "-"}${formatVND(tx.amount)}`}
                            </span>

                            {!isPending && (
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    window.dispatchEvent(
                                      new CustomEvent("tingvi:open-quick-add", {
                                        detail: { tx },
                                      })
                                    )
                                  }
                                  aria-label="Sửa giao dịch"
                                  className="hidden sm:inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                                >
                                  <Pencil className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteTx(tx)}
                                  aria-label="Xóa giao dịch"
                                  className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 active:scale-90 dark:hover:bg-rose-950/50 cursor-pointer"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="pt-1 text-center">
                <Link
                  href="/wallets"
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-primary hover:underline"
                >
                  Xem biểu đồ chi tiêu &amp; số dư các ví →
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 2: HÓA ĐƠN SẮP TỚI (GIỮ NGUYÊN 100% TÍNH NĂNG ĐỊNH KỲ CŨ)     */}
      {/* ================================================================= */}
      {mainTab === "bills" && (
        <section className="space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <SpaceTabs
                  value={spaceFilter}
                  onChange={setSpaceFilter}
                  groups={groups}
                  counts={spaceCounts}
                />
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() => openQuickAdd(null)}
                className="shrink-0"
              >
                <Plus className="size-3.5" />
                <span>Thêm lịch</span>
              </Button>
            </div>

            <div
              role="tablist"
              aria-label="Lọc trạng thái hóa đơn"
              className="grid grid-cols-4 gap-1 rounded-2xl border-2 border-border bg-muted/40 p-1"
            >
              {(
                [
                  {
                    key: "upcoming",
                    label:
                      upcomingTotalCount > 0
                        ? `Sắp tới (${upcomingTotalCount})`
                        : "Sắp tới",
                  },
                  { key: "all", label: "Tất cả" },
                  { key: "paid", label: "Đã đóng" },
                  { key: "saving", label: "Tiết kiệm" },
                ] as const
              ).map((tab) => {
                const active = statusTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusTab(tab.key)}
                    className={cn(
                      "flex h-9 items-center justify-center rounded-xl px-1.5 text-xs font-extrabold whitespace-nowrap transition-all active:scale-[0.98] cursor-pointer",
                      active
                        ? "bg-card text-foreground shadow-xs ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <BillCardListSkeleton count={3} />
          ) : statusTab === "saving" ? (
            <SinkingFundSection
              items={scopedItems}
              onItemUpdated={(updated) => {
                setItems((prev) =>
                  prev.map((row) => (row.id === updated.id ? updated : row))
                );
              }}
              onOpenAddLongTerm={() => openQuickAdd(null)}
              onToast={showToast}
            />
          ) : statusTab === "paid" ? (
            loadingPaid ? (
              <BillCardListSkeleton count={3} />
            ) : recentPayments.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
                  <TingViRelaxIllustration className="h-20 w-32" />
                  <p className="text-sm font-black text-foreground">
                    Chưa có khoản nào đã đóng
                  </p>
                  <p className="text-xs font-semibold text-muted-foreground max-w-xs">
                    Bấm nút &ldquo;Đã đóng&rdquo; ở mỗi khoản chi khi thanh toán để lưu lại lịch sử nhé.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {recentPayments.map((rec) => {
                  const visual = resolveServiceVisual({
                    name: rec.item_name,
                    category: rec.item_category,
                    item_type: rec.item_type,
                  });
                  const Icon = visual.icon;
                  return (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border-2 bg-card px-3 py-2.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex size-10 shrink-0 items-center justify-center rounded-xl",
                            visual.bgClass
                          )}
                        >
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-foreground">
                            {rec.item_name}
                          </p>
                          <p className="text-xs font-semibold text-muted-foreground tabular-nums">
                            Đã đóng · {formatVnShortDate(rec.paid_at)}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                        {hideAmounts ? "••••••" : formatVND(rec.my_share_amount)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )
          ) : activeItems.length === 0 ? (
            <Card className="border-2 border-dashed border-emerald-200 bg-gradient-to-b from-[#E8FBF3]/40 via-card to-card dark:border-emerald-900/70 dark:from-emerald-950/20">
              <CardContent className="flex flex-col items-center gap-3.5 px-4 py-7 text-center">
                <TingViMascot className="size-20" animated />
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-black text-foreground">
                    Thêm hóa đơn định kỳ trong 5 giây!
                  </h2>
                  <p className="text-xs font-semibold text-muted-foreground max-w-xs mx-auto">
                    Chạm 1 mẫu quen thuộc bên dưới để thử ngay:
                  </p>
                </div>

                <div className="flex w-full max-w-sm flex-col gap-2 pt-1">
                  {EMPTY_QUICK_PRESETS.map((sample) => (
                    <button
                      key={sample.preset.id}
                      type="button"
                      onClick={() => openQuickAdd(sample.preset)}
                      className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border-2 border-border border-b-4 border-b-[#DCD3C4] bg-card px-4 py-2.5 text-left text-sm font-extrabold text-foreground transition-all hover:border-emerald-300 hover:bg-[#E8FBF3]/50 active:border-b-0 active:translate-y-[3px] cursor-pointer dark:border-b-[#151A28]"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="text-lg leading-none">
                          {sample.emoji}
                        </span>
                        <span className="truncate">{sample.label}</span>
                      </span>
                      <Plus className="size-4 shrink-0 text-emerald-600" />
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : scopedItems.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                <TingViMascot className="size-16" />
                <p className="text-sm font-black text-foreground">
                  Chưa có khoản chi nào ở mục này
                </p>
                <Button size="sm" onClick={() => openQuickAdd(null)}>
                  <Plus className="size-4" />
                  Thêm hóa đơn mới
                </Button>
              </CardContent>
            </Card>
          ) : statusTab === "all" ? (
            <div className="space-y-2">{allSortedItems.map(renderCard)}</div>
          ) : upcomingTotalCount === 0 ? (
            <Card className="border-emerald-200 bg-gradient-to-br from-[#E8FBF3]/60 via-card to-[#E0F2FE]/30 dark:border-emerald-900/60 dark:from-emerald-950/20">
              <CardContent className="flex flex-col items-center gap-2.5 py-7 text-center">
                <TingViRelaxIllustration className="h-20 w-32" />
                <p className="text-base font-black text-emerald-700 dark:text-emerald-300">
                  Thảnh thơi rồi! 🎉
                </p>
                <p className="text-xs font-semibold text-muted-foreground">
                  7 ngày tới không có khoản nào đến hạn.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStatusTab("all")}
                >
                  Xem tất cả ({scopedItems.length})
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {overdueItems.length > 0 && (
                <div className="space-y-2" data-testid="radar-overdue-group">
                  <p className="text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Quá hạn ({overdueItems.length})
                  </p>
                  <div className="space-y-2">
                    {overdueItems.map(renderCard)}
                  </div>
                </div>
              )}

              {urgentItems.length > 0 && (
                <div className="space-y-2" data-testid="radar-urgent-group">
                  <p className="text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Gấp · 0–2 ngày tới ({urgentItems.length})
                  </p>
                  <div className="space-y-2">{urgentItems.map(renderCard)}</div>
                </div>
              )}

              {upcomingItems.length > 0 && (
                <div className="space-y-2" data-testid="radar-upcoming-group">
                  <p className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Sắp tới · 3–7 ngày ({upcomingItems.length})
                  </p>
                  <div className="space-y-2">
                    {upcomingItems.map(renderCard)}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Modal thêm / sửa hóa đơn định kỳ */}
      <ItemFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setInitialPreset(null);
        }}
        editingItem={editingItem}
        initialPreset={initialPreset}
        groups={groups}
        defaultGroupId={selectedGroupId}
        onSaved={() => {
          setInitialPreset(null);
          showToast(
            editingItem ? "Đã cập nhật hóa đơn!" : "Đã thêm hóa đơn mới!"
          );
          void fetchAll();
        }}
      />

      {/* Chi tiết khoản chi & lịch sử thanh toán */}
      <ItemDetailDialog
        item={detailItem}
        open={Boolean(detailItem)}
        reminderHour={profile?.reminder_hour ?? 8}
        onOpenChange={(open) => {
          if (!open) setDetailItemId(null);
        }}
        onPay={setPayingItem}
        onToggleContribution={(target) => void handleToggleContribution(target)}
        onOpenQR={setQrItem}
        onEdit={openEdit}
        onUpdateStatus={(target, status) =>
          void handleUpdateStatus(target, status)
        }
        onDelete={(target) => void handleDelete(target)}
        onToast={showToast}
      />

      {/* Xác nhận đã đóng */}
      <PayItemDialog
        item={payingItem}
        open={Boolean(payingItem)}
        onOpenChange={(open) => {
          if (!open) setPayingItem(null);
        }}
        onPaid={() => {
          showToast("Đã ghi nhận thanh toán và cập nhật chu kỳ mới!");
          void fetchAll();
          if (statusTab === "paid") {
            void fetchRecentPayments();
          }
        }}
      />

      {/* Thẻ chia tiền VietQR */}
      <VietQRModal
        item={qrItem}
        profile={profile}
        open={Boolean(qrItem)}
        onOpenChange={(open) => {
          if (!open) setQrItem(null);
        }}
        onProfileUpdated={(updated) => {
          setProfile(updated);
          showToast("Đã lưu thông tin tài khoản VietQR!");
        }}
      />

      {/* Bottom Sheet Đồng bộ Lịch 1 chạm */}
      <CalendarSyncSheet
        open={calendarSyncOpen}
        onOpenChange={setCalendarSyncOpen}
        items={activeItems}
        reminderHour={profile?.reminder_hour ?? 8}
        onToast={showToast}
      />
    </div>
  );
}
