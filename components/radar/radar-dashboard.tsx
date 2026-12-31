"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CalendarClock,
  CalendarDays,
  CalendarSync,
  CheckCircle2,
  ChevronRight,
  Flame,
  List,
  Plus,
  Radar,
  Timer,
  Users,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import {
  calculateAmountToCollect,
  calculateTotalMonthlyBurn,
  formatVND,
  type SurvivalLevel,
} from "@/src/lib/billing-date";
import type { GroupContributionDTO, GroupDTO } from "@/src/lib/groups";
import type { GamificationSummary } from "@/src/lib/gamification";
import type { QuickParsedItem } from "@/src/lib/quick-parse";
import {
  TingViEmptyIllustration,
  TingViHealthMascot,
  TingViRelaxIllustration,
  type WalletMood,
} from "@/components/brand/tingvi-illustrations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarSyncSheet } from "@/components/calendar/calendar-sync-sheet";
import { BillCard } from "@/components/items/bill-card";
import { ItemDetailDialog } from "@/components/items/item-detail-dialog";
import { ItemFormDialog } from "@/components/items/item-form-dialog";
import { PayItemDialog } from "@/components/items/pay-item-dialog";
import { QuickAddBar } from "@/components/items/quick-add-bar";
import type { ProfileDTO, RecurringItemDTO } from "@/components/items/types";
import { VietQRModal } from "@/components/items/vietqr-modal";
import { usePro } from "@/components/pro/pro-context";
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
import { RadarCalendarView } from "./radar-calendar-view";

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

function getSpaceLabel(space: SpaceFilter, groups: GroupDTO[]): string {
  if (space === "all") return "Tất cả";
  if (space === "personal") return "Cá nhân";
  const gid = getGroupIdFromSpace(space);
  const found = gid ? groups.find((g) => g.id === gid) : null;
  return found ? found.name : "Nhóm chung";
}

function getHealthTheme(mood: WalletMood) {
  if (mood === "alert") {
    return {
      badge: "Báo động ví!",
      badgeClass:
        "bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      cardClass:
        "border-rose-200 bg-gradient-to-br from-rose-50/90 via-white to-amber-50/40 dark:border-rose-900/70 dark:from-rose-950/30 dark:via-card dark:to-card",
      barClass: "bg-gradient-to-r from-rose-500 to-red-500",
      amountClass: "text-rose-600 dark:text-rose-400",
    };
  }
  if (mood === "worried") {
    return {
      badge: "Cần chú ý",
      badgeClass:
        "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
      cardClass:
        "border-amber-200 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/30 dark:border-amber-900/70 dark:from-amber-950/30 dark:via-card dark:to-card",
      barClass: "bg-gradient-to-r from-amber-400 to-orange-500",
      amountClass: "text-amber-700 dark:text-amber-400",
    };
  }
  return {
    badge: "Ví khỏe re ✨",
    badgeClass:
      "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    cardClass:
      "border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-white to-sky-50/30 dark:border-emerald-900/70 dark:from-emerald-950/30 dark:via-card dark:to-card",
    barClass: "bg-gradient-to-r from-emerald-400 to-emerald-500",
    amountClass: "text-emerald-600 dark:text-emerald-400",
  };
}

export function RadarDashboard() {
  const { isPro, openUpgradeModal } = usePro();
  const [analytics, setAnalytics] = React.useState<AnalyticsDTO | null>(null);
  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [gamification, setGamification] =
    React.useState<GamificationSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [togglingItemId, setTogglingItemId] = React.useState<string | null>(
    null
  );

  const [spaceFilter, setSpaceFilter] = React.useState<SpaceFilter>("all");
  const [viewMode, setViewMode] = React.useState<"list" | "calendar">("list");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [quickParsed, setQuickParsed] = React.useState<QuickParsedItem | null>(
    null
  );
  const [detailItemId, setDetailItemId] = React.useState<string | null>(null);
  const [payingItem, setPayingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [qrItem, setQrItem] = React.useState<RecurringItemDTO | null>(null);
  const [calendarSyncOpen, setCalendarSyncOpen] = React.useState(false);

  const fetchAll = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const [analyticsRes, itemsRes, profileRes, groupsRes] = await Promise.all(
        [
          fetch("/api/analytics", { cache: "no-store" }),
          fetch("/api/items?status=active", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
          fetch("/api/groups", { cache: "no-store" }),
        ]
      );

      const [analyticsJson, itemsJson] = await Promise.all([
        analyticsRes.json(),
        itemsRes.json(),
      ]);

      if (!analyticsRes.ok) {
        setErrorMessage(
          analyticsJson.error || "Không thể tải dữ liệu Radar."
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
        setGamification(profileJson.gamification ?? null);
      }

      if (groupsRes.ok) {
        const groupsJson = await groupsRes.json();
        setGroups(groupsJson.groups ?? []);
      }
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải Radar.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  React.useEffect(() => {
    const handleRefresh = () => {
      void fetchAll();
    };
    window.addEventListener("tingvi:data-updated", handleRefresh);
    return () =>
      window.removeEventListener("tingvi:data-updated", handleRefresh);
  }, [fetchAll]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }

  function openQuickAdd() {
    setEditingItem(null);
    setQuickParsed(null);
    setFormOpen(true);
  }

  function openQuickParsedAdd(parsed: QuickParsedItem) {
    setEditingItem(null);
    setQuickParsed(parsed);
    setFormOpen(true);
  }

  function openEdit(item: RecurringItemDTO) {
    setQuickParsed(null);
    setEditingItem(item);
    setFormOpen(true);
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
        setErrorMessage(data.error || "Không thể cập nhật trạng thái khoản chi.");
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
        showToast(`Đã xóa khoản "${item.name}".`);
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
      showToast(
        data.message ||
          (data.contributed
            ? `Đã tích bạn đã đóng phần "${item.name}"!`
            : `Đã bỏ tích đóng tiền "${item.name}".`)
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
  const currentSpaceLabel = getSpaceLabel(spaceFilter, groups);
  const detailItem = React.useMemo(
    () => items.find((i) => i.id === detailItemId) ?? null,
    [items, detailItemId]
  );

  // Tính toán thẻ "Sức khỏe ví tháng này" theo tab không gian đang chọn
  const walletHealth = React.useMemo(() => {
    const budgetLimit =
      analytics?.budget_limit ?? profile?.monthly_budget_limit ?? 5_000_000;

    const monthlyBurn =
      spaceFilter === "all" && analytics
        ? analytics.monthly_burn
        : calculateTotalMonthlyBurn(
            scopedItems.map((item) => ({
              amount: item.amount,
              split_count: item.split_count,
              billing_cycle: item.billing_cycle,
              custom_interval_days: item.custom_interval_days,
              item_type: item.item_type,
              status: item.status,
            }))
          );

    const budgetPercent =
      budgetLimit > 0
        ? Math.round((monthlyBurn / budgetLimit) * 1000) / 10
        : monthlyBurn > 0
          ? 100
          : 0;

    let due7dTotal = 0;
    let due7dCount = 0;
    let dueTodayOrOverdueCount = 0;
    let activeTrialsCount = 0;
    let collectibleFromFriends = 0;

    for (const item of scopedItems) {
      if (item.split_count > 1) {
        collectibleFromFriends += calculateAmountToCollect(
          item.amount,
          item.split_count
        );
      }

      if (item.days_left <= 0) {
        dueTodayOrOverdueCount += 1;
      }

      if (item.item_type === "trial") {
        activeTrialsCount += 1;
        continue;
      }

      if (item.days_left >= 0 && item.days_left <= 7) {
        due7dTotal += item.my_share;
        due7dCount += 1;
      }
    }

    // 3 biểu cảm linh vật đúng chuẩn:
    // Báo động (>100% hoặc có khoản đến hạn hôm nay/quá hạn)
    // Chú ý (75–100%)
    // An toàn (<75%)
    let mood: WalletMood = "happy";
    if (budgetPercent > 100 || dueTodayOrOverdueCount > 0) {
      mood = "alert";
    } else if (budgetPercent >= 75) {
      mood = "worried";
    }

    return {
      monthlyBurn,
      budgetLimit,
      budgetPercent,
      due7dTotal,
      due7dCount,
      dueTodayOrOverdueCount,
      activeTrialsCount,
      collectibleFromFriends,
      mood,
    };
  }, [analytics, profile, scopedItems, spaceFilter]);

  const { overdueItems, urgentItems, upcomingItems, upcomingLaterCount } =
    React.useMemo(() => {
      const overdue = scopedItems
        .filter((item) => item.days_left < 0)
        .sort((a, b) => a.days_left - b.days_left);

      const urgent = scopedItems
        .filter((item) => item.days_left >= 0 && item.days_left <= 2)
        .sort((a, b) => {
          const aTrial = a.item_type === "trial";
          const bTrial = b.item_type === "trial";
          if (aTrial !== bTrial) return aTrial ? -1 : 1;
          return a.days_left - b.days_left;
        });

      const upcoming = scopedItems
        .filter((item) => item.days_left >= 3 && item.days_left <= 7)
        .sort((a, b) => a.days_left - b.days_left);

      const laterCount = scopedItems.filter((item) => item.days_left > 7).length;

      return {
        overdueItems: overdue,
        urgentItems: urgent,
        upcomingItems: upcoming,
        upcomingLaterCount: laterCount,
      };
    }, [scopedItems]);

  const healthTheme = getHealthTheme(walletHealth.mood);
  const clampedPercent = Math.min(100, Math.max(0, walletHealth.budgetPercent));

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
    <div className="space-y-3 sm:space-y-5">
      {/* Header gọn gàng + Nút chuyển nhanh Danh sách / Lịch tháng */}
      <div className="space-y-2 sm:flex sm:items-center sm:justify-between sm:gap-3">
        <div className="hidden sm:block">
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Radar className="size-6 text-primary" />
            <span>Radar</span>
          </h1>
        </div>

        <div className="flex items-center gap-2 sm:justify-end">
          {/* Nút viên thuốc nổi khối chuyển nhanh 2 chế độ: Danh sách | Lịch tháng */}
          <div
            role="tablist"
            aria-label="Chế độ xem Radar"
            className="grid h-10 w-full grid-cols-2 items-center gap-1 rounded-xl border-2 border-border bg-white p-1 shadow-xs dark:bg-card sm:inline-grid sm:w-auto sm:rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex h-full min-h-0 items-center justify-center gap-1.5 rounded-lg border-2 px-2 py-1 text-xs font-extrabold whitespace-nowrap transition-all active:scale-[0.98] sm:min-h-9 sm:rounded-full sm:border-b-4 sm:px-3",
                viewMode === "list"
                  ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                  : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="size-3.5" />
              <span>Danh sách</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "calendar"}
              onClick={() => setViewMode("calendar")}
              className={cn(
                "inline-flex h-full min-h-0 items-center justify-center gap-1.5 rounded-lg border-2 px-2 py-1 text-xs font-extrabold whitespace-nowrap transition-all active:scale-[0.98] sm:min-h-9 sm:rounded-full sm:border-b-4 sm:px-3",
                viewMode === "calendar"
                  ? "border-pink-600 border-b-pink-700 bg-pink-500 text-white"
                  : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <CalendarDays className="size-3.5" />
              <span>Lịch tháng</span>
            </button>
          </div>

          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <Link
              href="/groups"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "shrink-0",
              })}
              title="Quản lý Nhóm chung của bạn"
            >
              <Users className="size-4" />
              <span className="hidden sm:inline">Nhóm của tôi</span>
              <span className="sm:hidden">Nhóm</span>
            </Link>
            <Button onClick={openQuickAdd} className="shrink-0">
              <Plus className="size-4" />
              <span className="hidden sm:inline">Thêm nhanh</span>
              <span className="sm:hidden">Thêm</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Thanh chuyển đổi không gian: Tất cả / Cá nhân / Các nhóm chung / + Nhóm */}
      <SpaceTabs
        value={spaceFilter}
        onChange={setSpaceFilter}
        groups={groups}
        counts={spaceCounts}
        className="max-w-full gap-2 rounded-none border-0 bg-transparent p-0 pr-4 shadow-none sm:rounded-2xl sm:border-2 sm:bg-white/95 sm:p-1.5 sm:shadow-xs dark:sm:bg-card"
      />

      {!loading && (
        <button
          type="button"
          onClick={() => {
            if (isPro) {
              setCalendarSyncOpen(true);
            } else {
              openUpgradeModal("calendar_sync");
            }
          }}
          className="group flex min-h-12 w-full items-center gap-2.5 rounded-2xl border-2 border-sky-300 bg-gradient-to-r from-sky-50 via-white to-emerald-50/90 px-3.5 py-2.5 text-left shadow-xs transition-all hover:border-sky-400 active:scale-[0.99] dark:border-sky-800 dark:from-sky-950/45 dark:via-card dark:to-emerald-950/35"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-teal-500 to-emerald-500 text-white">
            <CalendarSync className="size-4.5" />
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-extrabold text-foreground sm:text-sm">
            Đồng bộ Lịch điện thoại
          </span>
          {isPro ? (
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              PRO
            </span>
          )}
        </button>
      )}

      {/* Thanh Nhập nhanh 1 dòng (Quick Add Parser) */}
      <QuickAddBar
        compact
        buttonLabel="Điền"
        onApply={openQuickParsedAdd}
      />

      {toastMessage && (
        <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertDescription className="font-bold">
            {toastMessage}
          </AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="font-bold">
            {errorMessage}
          </AlertDescription>
        </Alert>
      )}

      {/* ĐÚNG 1 THẺ TỔNG QUAN DUY NHẤT: "Sức khỏe ví tháng này" */}
      {loading ? (
        <WalletHealthSkeleton />
      ) : (
        <Card className={cn("overflow-hidden", healthTheme.cardClass)}>
          <CardContent className="p-3.5 sm:p-5">
            <div className="space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground sm:text-xs">
                      Sức khỏe ví tháng này • {currentSpaceLabel}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-extrabold",
                        healthTheme.badgeClass
                      )}
                    >
                      {healthTheme.badge}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span
                      className={cn(
                        "text-xl font-black tracking-tight tabular-nums whitespace-nowrap sm:text-3xl",
                        healthTheme.amountClass
                      )}
                    >
                      {formatVND(walletHealth.monthlyBurn)}
                    </span>
                    <span className="text-xs font-bold text-muted-foreground tabular-nums whitespace-nowrap sm:text-sm">
                      / {formatVND(walletHealth.budgetLimit)}
                    </span>
                    <span className="text-[11px] font-extrabold text-foreground/75 tabular-nums whitespace-nowrap">
                      ({walletHealth.budgetPercent}%)
                    </span>
                  </div>
                </div>

                {/* Linh vật TingVí đổi biểu cảm theo sức khỏe ví */}
                <div className="shrink-0">
                  <TingViHealthMascot
                    mood={walletHealth.mood}
                    className="size-16 sm:size-24"
                  />
                </div>
              </div>

              {/* Thanh tiến trình bo tròn */}
              <div className="space-y-1">
                <div className="relative h-3 w-full overflow-hidden rounded-full border border-black/5 bg-white/80 dark:bg-slate-800 sm:h-4 sm:border-2">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      healthTheme.barClass
                    )}
                    style={{ width: `${clampedPercent}%` }}
                  />
                  <div
                    className="pointer-events-none absolute inset-y-0 left-[75%] w-0.5 bg-white/90"
                    title="Ngưỡng chú ý 75%"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] font-bold sm:text-xs">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-foreground">
                    <CalendarClock className="size-3.5 shrink-0 text-amber-500" />
                    <span className="shrink-0">7 ngày tới:</span>
                    <strong className="font-black tabular-nums whitespace-nowrap">
                      {formatVND(walletHealth.due7dTotal)}
                    </strong>
                    {walletHealth.due7dCount > 0 && (
                      <span className="hidden text-muted-foreground font-semibold whitespace-nowrap sm:inline">
                        ({walletHealth.due7dCount} khoản)
                      </span>
                    )}
                  </span>

                  <Link
                    href="/settings"
                    className="hidden shrink-0 text-primary font-extrabold hover:underline sm:inline"
                  >
                    Đổi hạn mức
                  </Link>
                </div>
              </div>

              {/* Dải thông tin bổ trợ gọn (chỉ hiện khi có dữ liệu) */}
              {(walletHealth.collectibleFromFriends > 0 ||
                walletHealth.activeTrialsCount > 0 ||
                walletHealth.dueTodayOrOverdueCount > 0) && (
                <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {walletHealth.dueTodayOrOverdueCount > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2 py-1 text-[10px] font-extrabold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      🔔 {walletHealth.dueTodayOrOverdueCount} cần xử lý
                    </span>
                  )}
                  {walletHealth.collectibleFromFriends > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-pink-100 px-2 py-1 text-[10px] font-extrabold text-pink-700 dark:bg-pink-950/60 dark:text-pink-300">
                      <Users className="size-3" />
                      Thu {formatVND(walletHealth.collectibleFromFriends)}
                    </span>
                  )}
                  {walletHealth.activeTrialsCount > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[10px] font-extrabold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      <Timer className="size-3" />
                      {walletHealth.activeTrialsCount} Trial
                    </span>
                  )}
                </div>
              )}
              <div className="flex items-center gap-3 border-t border-border/60 pt-2 text-[10px] font-extrabold text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Flame className="size-3.5 fill-amber-400 text-amber-500" />
                  {gamification?.currentStreak ?? 0} streak
                </span>
                <span className="inline-flex items-center gap-1">
                  <Award className="size-3.5 text-emerald-500" />
                  {gamification?.unlockedBadgesCount ?? 0} huy hiệu
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* CHẾ ĐỘ XEM LỊCH THÁNG HOẶC DANH SÁCH RADAR (ĐỒNG BỘ THEO KHÔNG GIAN ĐANG CHỌN) */}
      {viewMode === "calendar" ? (
        loading ? (
          <BillCardListSkeleton count={3} />
        ) : (
          <RadarCalendarView
            items={scopedItems}
            spaceLabel={currentSpaceLabel}
            reminderHour={profile?.reminder_hour ?? 8}
            onPay={setPayingItem}
            onOpenDetail={(target) => setDetailItemId(target.id)}
            onOpenQR={setQrItem}
            onToast={showToast}
          />
        )
      ) : (
        /* Danh sách Cần xử lý ngay (Quá hạn -> Khẩn cấp -> Sắp đến hạn) */
        <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black tracking-tight">
              Cần xử lý ngay
            </h2>
            <p className="text-xs font-semibold text-muted-foreground">
              Chạm vào thẻ để xem chi tiết &amp; lịch sử đóng tiền.
            </p>
          </div>
          <Link
            href="/items"
            className="inline-flex items-center gap-1 text-xs font-extrabold text-primary hover:underline shrink-0"
          >
            Xem tất cả
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {loading ? (
          <BillCardListSkeleton count={3} />
        ) : activeItems.length === 0 ? (
          /* Empty state khi chưa có khoản chi nào */
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
              <TingViEmptyIllustration variant="all" className="h-28 w-40" />
              <div className="space-y-1">
                <h3 className="text-base font-black">
                  Ví đang trống trơn — thêm khoản đầu tiên nhé!
                </h3>
                <p className="text-xs font-medium text-muted-foreground max-w-xs mx-auto">
                  Nhập tiền phòng, điện nước, Spotify hay gói dùng thử chỉ mất 5 giây với mẫu có sẵn.
                </p>
              </div>
              <Button size="lg" onClick={openQuickAdd} className="mt-1">
                <Plus className="size-4" />
                Thêm khoản đầu tiên
              </Button>
            </CardContent>
          </Card>
        ) : scopedItems.length === 0 ? (
          /* Empty state khi tab Nhóm chung / Cá nhân đang trống */
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
              <TingViEmptyIllustration
                variant={selectedGroupId ? "group" : "all"}
                className="h-28 w-44"
              />
              <div className="space-y-1">
                <h3 className="text-base font-black">
                  {selectedGroupId
                    ? `Nhóm "${currentSpaceLabel}" chưa có khoản chi nào!`
                    : "Chưa có khoản cá nhân nào!"}
                </h3>
                <p className="text-xs font-medium text-muted-foreground max-w-xs mx-auto">
                  {selectedGroupId
                    ? "Thêm khoản chi đầu tiên cho nhóm để mọi thành viên cùng thấy lịch, tự tích đóng tiền và nhận nhắc hạn riêng."
                    : "Thêm khoản chi riêng của bạn hoặc chuyển sang tab Tất cả."}
                </p>
              </div>
              <Button
                size="lg"
                variant={selectedGroupId ? "accent" : "default"}
                onClick={openQuickAdd}
                className="mt-1"
              >
                <Plus className="size-4" />
                Thêm khoản đầu tiên
              </Button>
            </CardContent>
          </Card>
        ) : overdueItems.length === 0 &&
          urgentItems.length === 0 &&
          upcomingItems.length === 0 ? (
          /* Trạng thái Thảnh thơi khi không có hóa đơn nào trong 7 ngày tới */
          <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/40 dark:border-emerald-900/60 dark:from-emerald-950/20">
            <CardContent className="flex flex-col items-center gap-2.5 py-7 text-center">
              <TingViRelaxIllustration className="h-24 w-36" />
              <div className="space-y-0.5">
                <p className="font-black text-base text-emerald-700 dark:text-emerald-300">
                  Thảnh thơi rồi! 🎉
                </p>
                <p className="text-xs font-semibold text-muted-foreground">
                  Không có hóa đơn nào khẩn cấp trong 7 ngày tới. Bạn còn{" "}
                  <strong className="text-foreground">{upcomingLaterCount}</strong>{" "}
                  khoản khác ở trạng thái an toàn.
                </p>
              </div>
              <div className="flex gap-2 pt-1">
                <Link
                  href="/calendar"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Xem Lịch tháng
                </Link>
                <Link
                  href="/items"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Tất cả khoản chi
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            {overdueItems.length > 0 && (
              <div className="space-y-2.5" data-testid="radar-overdue-group">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-rose-600" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    Quá hạn ({overdueItems.length})
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {overdueItems.map(renderCard)}
                </div>
              </div>
            )}

            {urgentItems.length > 0 && (
              <div className="space-y-2.5" data-testid="radar-urgent-group">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-rose-500" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Khẩn cấp — 0 đến 2 ngày tới ({urgentItems.length})
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {urgentItems.map(renderCard)}
                </div>
              </div>
            )}

            {upcomingItems.length > 0 && (
              <div className="space-y-2.5" data-testid="radar-upcoming-group">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-amber-500" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Sắp đến hạn — 3 đến 7 ngày tới ({upcomingItems.length})
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {upcomingItems.map(renderCard)}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
      )}

      {/* QUỸ GOM DÀI KỲ (SINKING FUND) — CHO CÁC KHOẢN CHU KỲ >= 3 THÁNG */}
      {!loading && (
        <SinkingFundSection
          items={scopedItems}
          onItemUpdated={(updated) => {
            setItems((prev) =>
              prev.map((row) => (row.id === updated.id ? updated : row))
            );
          }}
          onOpenAddLongTerm={openQuickAdd}
          onToast={showToast}
        />
      )}

      {/* Nút + nổi 3D cho mobile (tự tránh safe-area-inset-bottom) */}
      <button
        type="button"
        onClick={openQuickAdd}
        aria-label="Thêm nhanh khoản chi"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-30 flex size-13 items-center justify-center rounded-2xl border-2 border-emerald-600 border-b-4 border-b-emerald-700 bg-emerald-500 text-white shadow-md transition-all active:scale-[0.97] active:translate-y-0.5 active:border-b-2 md:hidden cursor-pointer"
      >
        <Plus className="size-6 stroke-[2.75]" />
      </button>

      {/* Modal thêm/sửa 5 giây */}
      <ItemFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setQuickParsed(null);
        }}
        editingItem={editingItem}
        initialParsed={quickParsed}
        groups={groups}
        defaultGroupId={selectedGroupId}
        onSaved={() => {
          setQuickParsed(null);
          showToast(
            editingItem
              ? "Đã cập nhật khoản chi!"
              : "Đã thêm khoản chi mới vào TingVí!"
          );
          void fetchAll();
        }}
      />

      {/* Ngăn kéo/Hộp thoại chi tiết & lịch sử thanh toán */}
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
        onUpdateStatus={(target, status) => void handleUpdateStatus(target, status)}
        onDelete={(target) => void handleDelete(target)}
        onToast={showToast}
      />

      {/* Dialog xác nhận đã đóng */}
      <PayItemDialog
        item={payingItem}
        open={Boolean(payingItem)}
        onOpenChange={(open) => {
          if (!open) setPayingItem(null);
        }}
        onPaid={() => {
          showToast("Đã ghi nhận thanh toán và tịnh tiến lịch sang kỳ mới!");
          void fetchAll();
        }}
      />

      {/* Ngăn kéo Đồng bộ Lịch điện thoại (dành cho TingVí Pro / Admin) */}
      <CalendarSyncSheet
        open={calendarSyncOpen}
        onOpenChange={setCalendarSyncOpen}
        items={scopedItems}
        reminderHour={profile?.reminder_hour ?? 8}
        onToast={showToast}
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
          showToast("Đã lưu thông tin ngân hàng VietQR!");
        }}
      />
    </div>
  );
}
