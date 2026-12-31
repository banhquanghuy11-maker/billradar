"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Flame,
  Plus,
  QrCode,
  Radar,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import {
  formatDisplayDate,
  formatVND,
  type SurvivalLevel,
} from "@/src/lib/billing-date";
import { STUDENT_PRESETS, type StudentPreset } from "@/src/lib/presets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemFormDialog } from "@/components/items/item-form-dialog";
import { PayItemDialog } from "@/components/items/pay-item-dialog";
import {
  BILLING_CYCLE_LABELS,
  type ProfileDTO,
  type RecurringItemDTO,
} from "@/components/items/types";
import { VietQRModal } from "@/components/items/vietqr-modal";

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

function getSurvivalUI(level: SurvivalLevel) {
  if (level === "safe") {
    return {
      label: "An toàn ví",
      hint: "Chi phí cố định đang dưới 50% ngân sách tháng. Ví vẫn rất thoáng!",
      barClass: "bg-emerald-500",
      badgeClass:
        "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
      cardClass:
        "border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-card to-card dark:border-emerald-900/60 dark:from-emerald-950/20",
      icon: ShieldCheck,
    };
  }
  if (level === "warning") {
    return {
      label: "Cần cân đối",
      hint: "Chi cố định chiếm 50%–70% ngân sách. Hãy rà soát các gói không dùng thường xuyên.",
      barClass: "bg-amber-500",
      badgeClass:
        "bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
      cardClass:
        "border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-card to-card dark:border-amber-900/60 dark:from-amber-950/20",
      icon: AlertTriangle,
    };
  }
  return {
    label: "Báo động ví",
    hint: "Chi cố định vượt quá 70% ngân sách tháng! Cân nhắc chia gói hoặc hủy bớt dịch vụ.",
    barClass: "bg-red-500",
    badgeClass:
      "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    cardClass:
      "border-red-200/80 bg-gradient-to-br from-red-50/70 via-card to-card dark:border-red-900/60 dark:from-red-950/20",
    icon: Flame,
  };
}

function formatPaymentSource(source: string | null): string {
  if (!source) return "Chưa rõ nguồn trả";
  const lower = source.toLowerCase();
  if (lower.includes("tiền mặt")) return `Thanh toán: ${source}`;
  if (lower.includes("chuyển khoản")) return `Trả bằng ${source}`;
  return `Trừ qua ${source}`;
}

export function RadarDashboard() {
  const [analytics, setAnalytics] = React.useState<AnalyticsDTO | null>(null);
  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [selectedPreset, setSelectedPreset] =
    React.useState<StudentPreset | null>(null);
  const [payingItem, setPayingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [qrItem, setQrItem] = React.useState<RecurringItemDTO | null>(null);

  const fetchAll = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const [analyticsRes, itemsRes, profileRes] = await Promise.all([
        fetch("/api/analytics", { cache: "no-store" }),
        fetch("/api/items?status=active", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
      ]);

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

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }

  function openQuickAdd(preset?: StudentPreset) {
    setSelectedPreset(preset ?? null);
    setFormOpen(true);
  }

  async function handleMarkCancelled(item: RecurringItemDTO) {
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || "Không thể đánh dấu đã hủy khoản chi.");
        return;
      }

      showToast(`Đã đánh dấu "${item.name}" là Đã hủy.`);
      await fetchAll();
    } catch {
      setErrorMessage("Lỗi kết nối khi cập nhật trạng thái khoản chi.");
    }
  }

  // Phân nhóm Quá hạn, Khẩn cấp (0..2 ngày) & Sắp đến hạn (3..7 ngày)
  const { overdueItems, urgentItems, upcomingItems, upcomingLaterCount } =
    React.useMemo(() => {
      const active = items.filter((item) => item.status === "active");

      const overdue = active
        .filter((item) => item.days_left < 0)
        .sort((a, b) => a.days_left - b.days_left);

      const urgent = active
        .filter((item) => item.days_left >= 0 && item.days_left <= 2)
        .sort((a, b) => {
          const aTrial = a.item_type === "trial";
          const bTrial = b.item_type === "trial";
          if (aTrial !== bTrial) return aTrial ? -1 : 1;
          return a.days_left - b.days_left;
        });

      const upcoming = active
        .filter((item) => item.days_left >= 3 && item.days_left <= 7)
        .sort((a, b) => a.days_left - b.days_left);

      const laterCount = active.filter((item) => item.days_left > 7).length;

      return {
        overdueItems: overdue,
        urgentItems: urgent,
        upcomingItems: upcoming,
        upcomingLaterCount: laterCount,
      };
    }, [items]);

  const survivalUI = getSurvivalUI(analytics?.survival_level ?? "safe");
  const SurvivalIcon = survivalUI.icon;
  const clampedPercent = Math.min(100, Math.max(0, analytics?.budget_percent ?? 0));

  function renderPriorityCard(item: RecurringItemDTO) {
    const isOverdue = item.days_left < 0;
    const isUrgent = item.days_left >= 0 && item.days_left <= 2;
    const isTrial = item.item_type === "trial";

    const cardTone = isOverdue
      ? "border-red-300 bg-red-50/75 dark:border-red-900 dark:bg-red-950/30"
      : isUrgent && isTrial
        ? "border-red-400 bg-gradient-to-r from-red-50/90 via-amber-50/70 to-card dark:border-red-800 dark:from-red-950/40 dark:via-amber-950/20"
        : isUrgent
          ? "border-red-200 bg-red-50/40 dark:border-red-900/70 dark:bg-red-950/20"
          : "border-amber-200 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/15";

    const badgeTone = isOverdue
      ? "bg-red-700 text-white border-transparent"
      : isUrgent
        ? "bg-red-600 text-white border-transparent"
        : "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800";

    const dueLabel = isOverdue
      ? `Quá hạn ${Math.abs(item.days_left)} ngày`
      : item.days_left === 0
        ? "Đến hạn hôm nay!"
        : `Còn ${item.days_left} ngày`;

    return (
      <Card key={item.id} className={cn("transition-shadow hover:shadow-sm", cardTone)}>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="font-semibold text-base truncate">{item.name}</h3>
                {isTrial && (
                  <Badge className="bg-amber-500 text-white hover:bg-amber-500 text-[10px]">
                    Free Trial
                  </Badge>
                )}
                {item.is_variable_amount && (
                  <Badge variant="outline" className="text-[10px] py-0 bg-background/80">
                    Biến động
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
                  <CreditCard className="size-3.5 text-primary" />
                  {formatPaymentSource(item.payment_source)}
                </span>
                <span>•</span>
                <span>Hạn {formatDisplayDate(item.next_due_date)}</span>
                <span>•</span>
                <span>
                  {item.billing_cycle === "custom_days" &&
                  item.custom_interval_days
                    ? `Mỗi ${item.custom_interval_days} ngày`
                    : BILLING_CYCLE_LABELS[item.billing_cycle]}
                </span>
              </div>
            </div>

            <Badge variant="outline" className={cn("shrink-0 text-[11px]", badgeTone)}>
              {dueLabel}
            </Badge>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-lg font-bold tracking-tight">
                {formatVND(item.my_share)}
              </span>
              {item.split_count > 1 ? (
                <span className="ml-1.5 text-xs text-muted-foreground">
                  (phần bạn / tổng {formatVND(item.amount)} chia{" "}
                  {item.split_count})
                </span>
              ) : isTrial ? (
                <span className="ml-1.5 text-xs text-muted-foreground">
                  (sẽ trừ nếu quên hủy)
                </span>
              ) : null}
            </div>

            {item.split_count > 1 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300">
                <Users className="size-3.5" />
                Thu lại {formatVND(item.amount_to_collect)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button
              size="sm"
              className="flex-1 sm:flex-none"
              onClick={() => setPayingItem(item)}
            >
              <CheckCircle2 className="size-3.5" />
              Đã đóng
            </Button>

            {item.split_count > 1 && (
              <Button
                size="sm"
                variant="secondary"
                className="flex-1 sm:flex-none"
                onClick={() => setQrItem(item)}
              >
                <QrCode className="size-3.5" />
                Thu tiền QR
              </Button>
            )}

            {isTrial && item.cancel_url && (
              <a
                href={item.cancel_url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ size: "sm", variant: "destructive" }),
                  "flex-1 sm:flex-none"
                )}
              >
                <ExternalLink className="size-3.5" />
                Mở link hủy
              </a>
            )}

            {isTrial && (
              <Button
                size="sm"
                variant="outline"
                className="flex-1 sm:flex-none"
                onClick={() => void handleMarkCancelled(item)}
              >
                <Ban className="size-3.5" />
                Đánh dấu đã hủy
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Radar className="size-6 text-primary" />
            <span>Radar</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            An toàn ví tháng này và các khoản cần xử lý trong 7 ngày tới.
          </p>
        </div>
        <Button onClick={() => openQuickAdd()} className="shrink-0">
          <Plus className="size-4" />
          <span className="hidden sm:inline">Thêm nhanh</span>
          <span className="sm:hidden">Thêm</span>
        </Button>
      </div>

      {toastMessage && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertDescription>{toastMessage}</AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {/* Thanh An toàn ví (Survival Meter) */}
      <Card className={survivalUI.cardClass}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <CardDescription className="text-xs font-medium uppercase tracking-wider">
                Thanh An toàn ví (Survival Meter)
              </CardDescription>
              <CardTitle className="text-lg flex items-center gap-2">
                <SurvivalIcon className="size-5 text-primary" />
                <span>
                  {loading ? (
                    <Skeleton className="inline-block h-6 w-28" />
                  ) : (
                    `${analytics?.budget_percent ?? 0}% hạn mức tháng`
                  )}
                </span>
              </CardTitle>
            </div>

            {!loading && (
              <Badge variant="outline" className={survivalUI.badgeClass}>
                {survivalUI.label}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {loading ? (
            <Skeleton className="h-3.5 w-full rounded-full" />
          ) : (
            <>
              <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    survivalUI.barClass
                  )}
                  style={{ width: `${clampedPercent}%` }}
                />
                {/* Mốc 50% và 70% */}
                <div
                  className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-background/80"
                  title="Ngưỡng 50%"
                />
                <div
                  className="pointer-events-none absolute inset-y-0 left-[70%] w-px bg-background/80"
                  title="Ngưỡng 70%"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium">
                  Phần bạn chi/tháng:{" "}
                  <strong className="text-foreground">
                    {formatVND(analytics?.monthly_burn ?? 0)}
                  </strong>{" "}
                  / {formatVND(analytics?.budget_limit ?? 5000000)}
                </span>
                <Link
                  href="/settings"
                  className="text-primary hover:underline font-medium"
                >
                  Đổi hạn mức
                </Link>
              </div>

              <p className="text-xs text-muted-foreground">{survivalUI.hint}</p>

              {(analytics?.collectible_from_friends ?? 0) > 0 && (
                <div className="flex items-center gap-1.5 rounded-lg bg-background/70 border px-2.5 py-1.5 text-xs">
                  <Users className="size-3.5 text-blue-600 shrink-0" />
                  <span>
                    Tổng tiền cần thu lại từ người ở ghép / dùng chung:{" "}
                    <strong>
                      {formatVND(analytics?.collectible_from_friends ?? 0)}
                    </strong>
                  </span>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* 3 thẻ KPI gọn gàng */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Wallet className="size-3.5 text-primary" />
              Chi cố định tháng của bạn
            </CardDescription>
            <CardTitle className="text-xl font-bold text-primary">
              {loading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                formatVND(analytics?.monthly_burn ?? 0)
              )}
            </CardTitle>
            {!loading && (
              <p className="text-[11px] text-muted-foreground">
                Đã trừ phần chia nhóm & loại trừ Free Trial
              </p>
            )}
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <CalendarClock className="size-3.5 text-amber-600" />
              Sắp trả 7 ngày tới
            </CardDescription>
            <CardTitle className="text-xl font-bold">
              {loading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                formatVND(analytics?.due_7d_total ?? 0)
              )}
            </CardTitle>
            {!loading && (
              <p className="text-[11px] text-muted-foreground">
                {analytics?.due_7d_count ?? 0} khoản sắp đến hạn
                {(analytics?.overdue_count ?? 0) > 0 && (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    {" "}
                    • {analytics?.overdue_count} quá hạn
                  </span>
                )}
              </p>
            )}
          </CardHeader>
        </Card>

        <Card
          className={cn(
            !loading &&
              (analytics?.urgent_trials_count ?? 0) > 0 &&
              "border-amber-300 bg-amber-50/40 dark:border-amber-900 dark:bg-amber-950/20"
          )}
        >
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Timer className="size-3.5 text-red-600" />
              Gói Trial đang đếm ngược
            </CardDescription>
            <CardTitle className="text-xl font-bold">
              {loading ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                `${analytics?.active_trials_count ?? 0} gói`
              )}
            </CardTitle>
            {!loading && (
              <p className="text-[11px] text-muted-foreground">
                {(analytics?.urgent_trials_count ?? 0) > 0 ? (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    {analytics?.urgent_trials_count} gói còn ≤ 2 ngày — nhớ hủy!
                  </span>
                ) : (
                  "Chặn trừ tiền oan tự động gia hạn"
                )}
              </p>
            )}
          </CardHeader>
        </Card>
      </div>

      {/* Danh sách Cần xử lý ngay (Quá hạn -> 7 ngày tới) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Cần xử lý ngay</h2>
            <p className="text-xs text-muted-foreground">
              Ưu tiên các khoản quá hạn, gói dùng thử sắp gia hạn và hóa đơn trong 7 ngày tới.
            </p>
          </div>
          <Link
            href="/items"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline shrink-0"
          >
            Xem tất cả
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <Card className="border-dashed">
            <CardHeader className="text-center">
              <div className="mx-auto mb-1 flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Sparkles className="size-5" />
              </div>
              <CardTitle className="text-base">
                Radar đang trống — thêm khoản chi đầu tiên!
              </CardTitle>
              <CardDescription>
                Chạm nhanh vào mẫu phổ biến cho sinh viên để bắt đầu theo dõi:
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap justify-center gap-2 pb-6">
              {STUDENT_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  variant="outline"
                  size="sm"
                  onClick={() => openQuickAdd(preset)}
                >
                  <Plus className="size-3.5" />
                  {preset.label}
                </Button>
              ))}
            </CardContent>
          </Card>
        ) : overdueItems.length === 0 &&
          urgentItems.length === 0 &&
          upcomingItems.length === 0 ? (
          <Card className="border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/15">
            <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
              <ShieldCheck className="size-8 text-emerald-600" />
              <p className="font-semibold text-sm">
                Tuyệt vời! Không có khoản nào quá hạn hay đến hạn trong 7 ngày tới.
              </p>
              <p className="text-xs text-muted-foreground">
                Bạn đang có {upcomingLaterCount} khoản chi khác ở trạng thái an toàn (&gt; 7 ngày).
              </p>
              <div className="flex gap-2 pt-2">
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
                  <span className="size-2.5 rounded-full bg-red-700" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                    Quá hạn ({overdueItems.length})
                  </h3>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {overdueItems.map(renderPriorityCard)}
                </div>
              </div>
            )}

            {urgentItems.length > 0 && (
              <div className="space-y-2.5" data-testid="radar-urgent-group">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-red-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                    Khẩn cấp — 0 đến 2 ngày tới ({urgentItems.length})
                  </h3>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {urgentItems.map(renderPriorityCard)}
                </div>
              </div>
            )}

            {upcomingItems.length > 0 && (
              <div className="space-y-2.5" data-testid="radar-upcoming-group">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-amber-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Sắp đến hạn — 3 đến 7 ngày tới ({upcomingItems.length})
                  </h3>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {upcomingItems.map(renderPriorityCard)}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Nút + nổi mở modal thêm nhanh có Preset */}
      <button
        type="button"
        onClick={() => openQuickAdd()}
        aria-label="Thêm nhanh khoản chi"
        className="fixed right-4 bottom-20 z-30 flex size-13 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95 md:hidden"
      >
        <Plus className="size-6" />
      </button>

      <ItemFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initialPreset={selectedPreset}
        onSaved={() => {
          showToast("Đã thêm khoản chi mới vào Radar!");
          void fetchAll();
        }}
      />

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
