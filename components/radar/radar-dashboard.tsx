"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarSync,
  Crown,
  Plus,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import {
  calculateTotalMonthlyBurn,
  formatVND,
  type SurvivalLevel,
} from "@/src/lib/billing-date";
import type { GroupContributionDTO, GroupDTO } from "@/src/lib/groups";
import { STUDENT_PRESETS, type StudentPreset } from "@/src/lib/presets";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import type { PaymentHistoryRecord } from "@/src/lib/spending-history";
import {
  TingViHealthMascot,
  TingViRelaxIllustration,
  type WalletMood,
} from "@/components/brand/tingvi-illustrations";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { CalendarSyncSheet } from "@/components/calendar/calendar-sync-sheet";
import { BillCard } from "@/components/items/bill-card";
import { ItemDetailDialog } from "@/components/items/item-detail-dialog";
import { ItemFormDialog } from "@/components/items/item-form-dialog";
import { PayItemDialog } from "@/components/items/pay-item-dialog";
import type { ProfileDTO, RecurringItemDTO } from "@/components/items/types";
import { VietQRModal } from "@/components/items/vietqr-modal";
import { ProCrownBadge } from "@/components/pro/pro-badge";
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

type HomeStatusTab = "upcoming" | "all" | "paid" | "saving";

// 3 nút mẫu 1 chạm dành cho người dùng mới khi Trang chủ đang trống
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

function getHealthTheme(mood: WalletMood) {
  if (mood === "alert") {
    return {
      badge: "Vượt ngân sách",
      badgeClass:
        "bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      cardClass:
        "border-rose-200 bg-gradient-to-br from-rose-50/90 via-white to-amber-50/30 dark:border-rose-900/70 dark:from-rose-950/30 dark:via-card dark:to-card",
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
    badge: "An toàn",
    badgeClass:
      "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    cardClass:
      "border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-white to-sky-50/30 dark:border-emerald-900/70 dark:from-emerald-950/30 dark:via-card dark:to-card",
    barClass: "bg-gradient-to-r from-emerald-400 to-emerald-500",
    amountClass: "text-emerald-600 dark:text-emerald-400",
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

export function RadarDashboard() {
  const { isPro, openUpgradeModal } = usePro();
  const [analytics, setAnalytics] = React.useState<AnalyticsDTO | null>(null);
  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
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

  // Hỗ trợ shortcut PWA /?action=add mở nhanh form thêm khoản
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "add") {
      setEditingItem(null);
      setInitialPreset(null);
      setFormOpen(true);
      params.delete("action");
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }
  }, []);

  React.useEffect(() => {
    if (statusTab === "paid") {
      void fetchRecentPayments();
    }
  }, [statusTab, fetchRecentPayments]);

  React.useEffect(() => {
    const handleRefresh = () => {
      void fetchAll();
      if (statusTab === "paid") {
        void fetchRecentPayments();
      }
    };
    window.addEventListener("tingvi:data-updated", handleRefresh);
    return () =>
      window.removeEventListener("tingvi:data-updated", handleRefresh);
  }, [fetchAll, fetchRecentPayments, statusTab]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }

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
    let dueTodayOrOverdueCount = 0;

    for (const item of scopedItems) {
      if (item.days_left <= 0) {
        dueTodayOrOverdueCount += 1;
      }
      if (item.item_type === "trial") continue;
      if (item.days_left >= 0 && item.days_left <= 7) {
        due7dTotal += item.my_share;
      }
    }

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
      mood,
    };
  }, [analytics, profile, scopedItems, spaceFilter]);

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

  const healthTheme = getHealthTheme(walletHealth.mood);
  const clampedPercent = Math.min(100, Math.max(0, walletHealth.budgetPercent));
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
      {/* ĐẦU TRANG 1 HÀNG GỌN: Tiêu đề "Trang chủ" + Nút icon Đồng bộ Lịch nhỏ góc phải (+ nút Thêm trên Desktop) */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
          Trang chủ
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          {/* Nút icon Đồng bộ Lịch điện thoại gọn góc phải */}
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
            className="relative inline-flex h-9 w-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-xl border-2 border-sky-200 border-b-3 border-b-sky-300 bg-sky-50/90 text-sky-700 transition-all hover:bg-sky-100 active:scale-95 cursor-pointer dark:border-sky-800 dark:border-b-sky-900 dark:bg-sky-950/50 dark:text-sky-300"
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

          {/* Desktop-only nút Thêm khoản (trên Mobile đã có nút + nổi góc dưới) */}
          <Button
            size="sm"
            onClick={() => openQuickAdd(null)}
            className="hidden sm:inline-flex h-9"
          >
            <Plus className="size-4" />
            <span>Thêm khoản</span>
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
      {/* TẦNG 1: THẺ "CẦN ĐÓNG THÁNG NÀY" (GỌN, SẠCH, THẤY NGAY KHI MỞ)   */}
      {/* ================================================================= */}
      {loading ? (
        <WalletHealthSkeleton />
      ) : (
        <Card className={cn("overflow-hidden", healthTheme.cardClass)}>
          <CardContent className="p-4 pr-3 sm:p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-muted-foreground">
                      Cần đóng tháng này
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full border px-2 py-0 text-[10px] font-extrabold",
                        healthTheme.badgeClass
                      )}
                    >
                      {healthTheme.badge}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span
                      className={cn(
                        "text-2xl sm:text-3xl font-black tracking-tight tabular-nums whitespace-nowrap",
                        healthTheme.amountClass
                      )}
                    >
                      {formatVND(walletHealth.monthlyBurn)}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-muted-foreground tabular-nums whitespace-nowrap">
                      / {formatVND(walletHealth.budgetLimit)}
                    </span>
                  </div>
                </div>

                <TingViHealthMascot
                  mood={walletHealth.mood}
                  className="size-16 sm:size-20 shrink-0"
                />
              </div>

              {/* Thanh tiến trình màu gọn */}
              <div className="space-y-1.5">
                <div className="relative h-3 w-full overflow-hidden rounded-full border border-black/5 bg-white/85 dark:bg-slate-800">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      healthTheme.barClass
                    )}
                    style={{ width: `${clampedPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-muted-foreground tabular-nums">
                    7 ngày tới:{" "}
                    <strong className="font-black text-foreground">
                      {formatVND(walletHealth.due7dTotal)}
                    </strong>
                  </span>
                  <Link
                    href="/settings"
                    className="text-primary font-extrabold hover:underline whitespace-nowrap"
                  >
                    Sửa hạn mức
                  </Link>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* TẦNG 2: KHU VỰC LỌC GỌN (KHÔNG GIAN + TRẠNG THÁI)                 */}
      {/* ================================================================= */}
      <div className="space-y-2.5">
        <SpaceTabs
          value={spaceFilter}
          onChange={setSpaceFilter}
          groups={groups}
          counts={spaceCounts}
        />

        {/* Dải tab nhỏ chọn trạng thái: Sắp tới | Tất cả | Đã đóng | Tiết kiệm */}
        <div
          role="tablist"
          aria-label="Lọc trạng thái khoản chi"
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

      {/* ================================================================= */}
      {/* TẦNG 3: DANH SÁCH KHOẢN CHI TỐI GIẢN / TRẠNG THÁI TRỐNG 1 CHẠM    */}
      {/* ================================================================= */}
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
                    {formatVND(rec.my_share_amount)}
                  </p>
                </div>
              );
            })}
          </div>
        )
      ) : activeItems.length === 0 ? (
        /* TRẠNG THÁI TRỐNG 1 CHẠM CHO NGƯỜI MỚI TRẢI NGHIỆM */
        <Card className="border-2 border-dashed border-emerald-200 bg-gradient-to-b from-emerald-50/40 via-card to-card dark:border-emerald-900/70 dark:from-emerald-950/20">
          <CardContent className="flex flex-col items-center gap-3.5 px-4 py-7 text-center">
            <TingViMascot className="size-20" animated />
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-black text-foreground">
                Thêm khoản đầu tiên trong 5 giây!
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
                  className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-4 py-2.5 text-left text-sm font-extrabold text-foreground transition-all hover:border-emerald-300 hover:bg-emerald-50/50 active:scale-[0.98] cursor-pointer dark:border-slate-700 dark:border-b-slate-800 dark:bg-card"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg leading-none">{sample.emoji}</span>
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
              Thêm khoản mới
            </Button>
          </CardContent>
        </Card>
      ) : statusTab === "all" ? (
        <div className="space-y-2">{allSortedItems.map(renderCard)}</div>
      ) : upcomingTotalCount === 0 ? (
        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/60 via-card to-sky-50/30 dark:border-emerald-900/60 dark:from-emerald-950/20">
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
              <div className="space-y-2">{overdueItems.map(renderCard)}</div>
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
              <div className="space-y-2">{upcomingItems.map(renderCard)}</div>
            </div>
          )}
        </div>
      )}

      {/* Nút + nổi (FAB) gọn 52px ngay trên Bottom Nav */}
      <button
        type="button"
        onClick={() => openQuickAdd(null)}
        aria-label="Thêm khoản chi mới"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-30 flex h-[52px] w-[52px] items-center justify-center rounded-2xl border-2 border-emerald-600 border-b-4 border-b-emerald-700 bg-emerald-500 text-white shadow-md transition-all active:scale-95 md:hidden cursor-pointer"
      >
        <Plus className="size-6 stroke-[2.75]" />
      </button>

      {/* Bottom Sheet / Modal thêm khoản (chứa thanh Nhập nhanh 1 dòng ở đầu form) */}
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
            editingItem ? "Đã cập nhật khoản chi!" : "Đã thêm khoản chi mới!"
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
          showToast("Đã ghi nhận thanh toán!");
          void fetchAll();
          if (statusTab === "paid") {
            void fetchRecentPayments();
          }
        }}
      />

      {/* Ngăn kéo Đồng bộ Lịch điện thoại */}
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
