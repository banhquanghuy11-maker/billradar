"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Crown,
  Database,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Mail,
  Play,
  QrCode,
  ReceiptText,
  RefreshCw,
  Search,
  ServerCog,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import {
  PRO_ORDER_STATUS_LABELS,
} from "@/src/lib/subscription";
import type { ProOrderStatus } from "@/types/database";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { UserAvatar } from "@/components/profile/user-avatar";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  active_items_count: number;
  total_items_count: number;
  has_budget_limit: boolean;
  monthly_budget_limit: number | null;
  push_devices_count: number;
  has_vietqr: boolean;
  is_pro?: boolean;
  pro_expires_at?: string | null;
}

interface AdminProOrderRow {
  id: string;
  user_id: string;
  user_name: string | null;
  user_email: string;
  plan_code: string;
  plan_name: string;
  amount: number;
  transfer_code: string;
  status: ProOrderStatus;
  user_note: string | null;
  admin_note: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AdminLogRow {
  id: string;
  sent_at: string;
  channel: "push" | "email";
  status: string;
  error_detail: string | null;
  days_before: number;
  due_date_snapshot: string;
  user_email: string;
  user_name: string | null;
  item_name: string;
}

interface AdminOverviewDTO {
  kpis: {
    total_users: number;
    new_users_7d: number;
    active_items_total: number;
    active_items_breakdown: {
      fixed_bill: number;
      subscription: number;
      trial: number;
    };
    active_groups_total?: number;
    group_members_total?: number;
    pro_members_count?: number;
    pro_revenue_total?: number;
    pro_pending_orders_count?: number;
    pro_confirmed_waiting_count?: number;
    push_enabled_users: number;
    push_adoption_percent: number;
    total_push_devices: number;
    notifications_7d_total: number;
    notifications_7d_sent: number;
    notifications_7d_failed: number;
  };
  users: AdminUserRow[];
  pro_orders?: AdminProOrderRow[];
  system_status: {
    supabase_db: boolean;
    vapid_push: boolean;
    gmail_smtp: boolean;
    cron_secret: boolean;
  };
  recent_logs: AdminLogRow[];
  generated_at: string;
}

interface CronTriggerResult {
  today: string;
  current_hour_vn?: number;
  forced?: boolean;
  emailBaseUrl?: string;
  scanned: number;
  matched: number;
  skipped_hour?: number;
  skipped_paid?: number;
  push_sent: number;
  email_sent: number;
  skipped_duplicate: number;
  failed: number;
}

type MobileSection = "overview" | "pro" | "users" | "system";
type LogFilter = "all" | "push" | "email" | "failed";
type ProOrderFilter = "waiting" | "all" | "approved" | "rejected";

function formatVnDate(iso: string): string {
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

function formatVnDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function MiniUserAvatar({
  avatarUrl,
  name,
  email,
}: {
  avatarUrl: string | null;
  name: string | null;
  email: string;
}) {
  return (
    <UserAvatar
      avatarUrl={avatarUrl}
      displayName={name?.trim() || email || "U"}
      seed={email || name || "U"}
      size="sm"
      showStreakBadge={false}
    />
  );
}

export function AdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [data, setData] = React.useState<AdminOverviewDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [mobileSection, setMobileSection] =
    React.useState<MobileSection>("overview");
  const [userSearch, setUserSearch] = React.useState("");
  const [logFilter, setLogFilter] = React.useState<LogFilter>("all");
  const [proOrderFilter, setProOrderFilter] =
    React.useState<ProOrderFilter>("waiting");
  const [processingOrderId, setProcessingOrderId] = React.useState<
    string | null
  >(null);
  const [rejectingOrderId, setRejectingOrderId] = React.useState<string | null>(
    null
  );
  const [rejectReason, setRejectReason] = React.useState(
    "Chưa thấy tiền vào tài khoản Vietcombank"
  );
  const [proActionNotice, setProActionNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [runningCron, setRunningCron] = React.useState(false);
  const [cronResult, setCronResult] = React.useState<CronTriggerResult | null>(
    null
  );
  const [cronError, setCronError] = React.useState<string | null>(null);

  const fetchOverview = React.useCallback(async (isRefresh = false) => {
    setErrorMessage(null);
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setErrorMessage(json.error || "Không thể tải dữ liệu quản trị.");
        return;
      }
      setData(json);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải dữ liệu quản trị.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  // Hỗ trợ mở thẳng tab Đơn Pro khi Admin bấm link từ email thông báo (/admin?tab=pro)
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "pro") {
      setMobileSection("pro");
      setProOrderFilter("waiting");
    }
  }, []);

  async function handleApproveOrder(order: AdminProOrderRow) {
    setProcessingOrderId(order.id);
    setProActionNotice(null);
    try {
      const res = await fetch(`/api/admin/pro-orders/${order.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProActionNotice({
          type: "error",
          text: json.error || "Không thể duyệt đơn Pro.",
        });
        return;
      }
      setProActionNotice({
        type: "success",
        text:
          json.message ||
          `Đã duyệt đơn ${order.transfer_code} và kích hoạt TingVí Pro!`,
      });
      await fetchOverview(true);
    } catch {
      setProActionNotice({
        type: "error",
        text: "Lỗi kết nối máy chủ khi duyệt đơn Pro.",
      });
    } finally {
      setProcessingOrderId(null);
    }
  }

  async function handleRejectOrder(order: AdminProOrderRow) {
    setProcessingOrderId(order.id);
    setProActionNotice(null);
    try {
      const res = await fetch(`/api/admin/pro-orders/${order.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProActionNotice({
          type: "error",
          text: json.error || "Không thể từ chối đơn Pro.",
        });
        return;
      }
      setRejectingOrderId(null);
      setProActionNotice({
        type: "success",
        text: json.message || `Đã từ chối đơn ${order.transfer_code}.`,
      });
      await fetchOverview(true);
    } catch {
      setProActionNotice({
        type: "error",
        text: "Lỗi kết nối máy chủ khi từ chối đơn Pro.",
      });
    } finally {
      setProcessingOrderId(null);
    }
  }

  async function handleTriggerCron() {
    setRunningCron(true);
    setCronError(null);
    setCronResult(null);
    try {
      const res = await fetch("/api/admin/trigger-cron?force=true", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setCronError(json.error || "Chạy kiểm tra Cron thất bại.");
        return;
      }
      if (json.result) {
        setCronResult(json.result);
      }
      // Làm mới lại nhật ký & KPI ngay sau khi chạy Cron
      await fetchOverview(true);
    } catch {
      setCronError("Lỗi kết nối máy chủ khi chạy Cron nhắc hạn.");
    } finally {
      setRunningCron(false);
    }
  }

  const filteredUsers = React.useMemo(() => {
    const list = data?.users ?? [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.full_name?.toLowerCase().includes(q) ?? false)
    );
  }, [data, userSearch]);

  const filteredLogs = React.useMemo(() => {
    const logs = data?.recent_logs ?? [];
    if (logFilter === "push") {
      return logs.filter((l) => l.channel === "push");
    }
    if (logFilter === "email") {
      return logs.filter((l) => l.channel === "email");
    }
    if (logFilter === "failed") {
      return logs.filter((l) => l.status === "failed");
    }
    return logs;
  }, [data, logFilter]);

  const filteredProOrders = React.useMemo(() => {
    const orders = data?.pro_orders ?? [];
    if (proOrderFilter === "waiting") {
      return orders.filter(
        (o) => o.status === "confirmed_by_user" || o.status === "pending"
      );
    }
    if (proOrderFilter === "approved") {
      return orders.filter((o) => o.status === "approved");
    }
    if (proOrderFilter === "rejected") {
      return orders.filter((o) => o.status === "rejected");
    }
    return orders;
  }, [data, proOrderFilter]);

  const pendingOrdersBadgeCount = data?.kpis.pro_pending_orders_count ?? 0;

  const configItems = [
    {
      label: "Supabase DB",
      ok: Boolean(data?.system_status.supabase_db),
      icon: Database,
    },
    {
      label: "VAPID Web Push",
      ok: Boolean(data?.system_status.vapid_push),
      icon: BellRing,
    },
    {
      label: "Gmail SMTP",
      ok: Boolean(data?.system_status.gmail_smtp),
      icon: Mail,
    },
    {
      label: "Cron Secret",
      ok: Boolean(data?.system_status.cron_secret),
      icon: KeyRound,
    },
  ];

  return (
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-background">
      {/* Sticky Admin Header */}
      <header className="sticky top-0 z-30 border-b-2 bg-background/95 px-3 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md sm:px-6">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ArrowLeft className="size-4" />
              <span>Về TingVí</span>
            </Link>

            <div className="flex items-center gap-2 min-w-0">
              <div className="hidden sm:flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 ring-2 ring-emerald-200 dark:bg-emerald-950/50 dark:ring-emerald-800">
                <TingViMascot className="size-7" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-sm sm:text-base truncate">
                    TingVí
                  </span>
                  <Badge className="rounded-full bg-pink-500 text-white hover:bg-pink-500 text-[10px] font-black">
                    Admin
                  </Badge>
                </div>
                <p className="hidden sm:block text-[11px] font-semibold text-muted-foreground truncate">
                  {adminEmail}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeQuickToggle />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchOverview(true)}
              disabled={refreshing}
            >
              <RefreshCw
                className={cn("size-4", refreshing && "animate-spin")}
              />
              <span className="hidden sm:inline">Làm mới</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-3.5 py-5 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 md:py-7">
        {/* Mobile Section Switcher */}
        <div
          role="tablist"
          aria-label="Khu vực quản trị"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border-2 bg-white p-1.5 md:hidden dark:bg-card"
        >
          {(
            [
              {
                value: "overview",
                label: "Tổng quan",
                icon: LayoutDashboard,
                badge: 0,
              },
              {
                value: "pro",
                label: "Đơn Pro",
                icon: Crown,
                badge: pendingOrdersBadgeCount,
              },
              {
                value: "users",
                label: `User (${data?.users.length ?? 0})`,
                icon: Users,
                badge: 0,
              },
              { value: "system", label: "Cron & Log", icon: ServerCog, badge: 0 },
            ] as const
          ).map((tab) => {
            const active = mobileSection === tab.value;
            const Icon = tab.icon;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileSection(tab.value)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-2 text-xs font-extrabold whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                  active
                    ? tab.value === "pro"
                      ? "border-amber-600 border-b-amber-700 bg-amber-500 text-white"
                      : "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                    : "border-transparent border-b-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none",
                      active
                        ? "bg-white/25 text-white"
                        : "bg-rose-500 text-white"
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {errorMessage && (
          <Alert variant="destructive" className="rounded-2xl border-2">
            <AlertCircle className="size-4" />
            <AlertTitle>Lỗi tải dữ liệu</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {/* =============================================================== */}
        {/* KHU VỰC 1: THỐNG KÊ TỔNG QUAN (4 THẺ KPI NỔI BẬT)                */}
        {/* =============================================================== */}
        <section
          className={cn(
            "space-y-3",
            mobileSection !== "overview" && "hidden md:block"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                <ShieldCheck className="size-6 text-primary" />
                <span>Tổng quan hệ thống TingVí</span>
              </h1>
              {data?.generated_at && (
                <p className="text-xs font-semibold text-muted-foreground">
                  Cập nhật lúc {formatVnDateTime(data.generated_at)} (giờ VN)
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {/* KPI 1: Tổng người dùng */}
            <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-white dark:border-emerald-900/60 dark:from-emerald-950/25 dark:via-card">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Users className="size-4 text-emerald-500" />
                  Người dùng đã đăng ký
                </CardDescription>
                <CardTitle className="text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {loading ? (
                    <Skeleton className="h-9 w-20" />
                  ) : (
                    data?.kpis.total_users ?? 0
                  )}
                </CardTitle>
                {!loading && (
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    +{data?.kpis.new_users_7d ?? 0} người mới trong 7 ngày qua
                  </p>
                )}
              </CardHeader>
            </Card>

            {/* KPI 2: Khoản chi hoạt động */}
            <Card className="border-sky-200 bg-gradient-to-br from-sky-50/70 via-white to-white dark:border-sky-900/60 dark:from-sky-950/25 dark:via-card">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs font-extrabold">
                  <ReceiptText className="size-4 text-sky-500" />
                  Khoản chi đang hoạt động
                </CardDescription>
                <CardTitle className="text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
                  {loading ? (
                    <Skeleton className="h-9 w-20" />
                  ) : (
                    data?.kpis.active_items_total ?? 0
                  )}
                </CardTitle>
                {!loading && data && (
                  <div className="flex flex-wrap gap-1 pt-0.5 text-[11px] font-extrabold">
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Hóa đơn: {data.kpis.active_items_breakdown.fixed_bill}
                    </span>
                    <span className="rounded-full bg-pink-100 px-2 py-0.5 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300">
                      Gói: {data.kpis.active_items_breakdown.subscription}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      Trial: {data.kpis.active_items_breakdown.trial}
                    </span>
                  </div>
                )}
              </CardHeader>
            </Card>

            {/* KPI 3: Tỷ lệ bật Thông báo đẩy */}
            <Card className="border-pink-200 bg-gradient-to-br from-pink-50/70 via-white to-white dark:border-pink-900/60 dark:from-pink-950/25 dark:via-card">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs font-extrabold">
                  <BellRing className="size-4 text-pink-500" />
                  Tỷ lệ bật Thông báo đẩy
                </CardDescription>
                <CardTitle className="text-3xl font-black text-pink-600 dark:text-pink-400 tabular-nums">
                  {loading ? (
                    <Skeleton className="h-9 w-24" />
                  ) : (
                    `${data?.kpis.push_adoption_percent ?? 0}%`
                  )}
                </CardTitle>
                {!loading && data && (
                  <p className="text-xs font-bold text-muted-foreground tabular-nums">
                    {data.kpis.push_enabled_users}/{data.kpis.total_users} người dùng •{" "}
                    {data.kpis.total_push_devices} thiết bị
                  </p>
                )}
              </CardHeader>
            </Card>

            {/* KPI 4: Thông báo nhắc hạn 7 ngày qua */}
            <Card className="border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-white dark:border-amber-900/60 dark:from-amber-950/25 dark:via-card">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Activity className="size-4 text-amber-500" />
                  Nhắc hạn đã gửi (7 ngày)
                </CardDescription>
                <CardTitle className="text-3xl font-black text-amber-700 dark:text-amber-400 tabular-nums">
                  {loading ? (
                    <Skeleton className="h-9 w-20" />
                  ) : (
                    data?.kpis.notifications_7d_total ?? 0
                  )}
                </CardTitle>
                {!loading && data && (
                  <div className="flex items-center gap-2 text-xs font-extrabold tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      ✓ Thành công: {data.kpis.notifications_7d_sent}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400">
                      ✕ Lỗi: {data.kpis.notifications_7d_failed}
                    </span>
                  </div>
                )}
              </CardHeader>
            </Card>

            {/* KPI 5: Tổng số Nhóm chung đang hoạt động */}
            <Card className="border-violet-200 bg-gradient-to-br from-violet-50/70 via-white to-white dark:border-violet-900/60 dark:from-violet-950/25 dark:via-card">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Users className="size-4 text-violet-500" />
                  Nhóm chung đang hoạt động
                </CardDescription>
                <CardTitle className="text-3xl font-black text-violet-600 dark:text-violet-400 tabular-nums">
                  {loading ? (
                    <Skeleton className="h-9 w-20" />
                  ) : (
                    data?.kpis.active_groups_total ?? 0
                  )}
                </CardTitle>
                {!loading && data && (
                  <p className="text-xs font-bold text-muted-foreground tabular-nums">
                    {data.kpis.group_members_total ?? 0} lượt thành viên tham gia
                  </p>
                )}
              </CardHeader>
            </Card>

            {/* KPI 6: Tổng doanh thu Pro & Số thành viên Pro */}
            <Card className="border-amber-300 bg-gradient-to-br from-amber-50/90 via-white to-pink-50/60 dark:border-amber-800/80 dark:from-amber-950/35 dark:via-card dark:to-pink-950/20">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                  <Crown className="size-4 text-amber-500" />
                  Doanh thu &amp; Thành viên Pro
                </CardDescription>
                <CardTitle className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tabular-nums whitespace-nowrap">
                  {loading ? (
                    <Skeleton className="h-9 w-28" />
                  ) : (
                    formatVND(data?.kpis.pro_revenue_total ?? 0)
                  )}
                </CardTitle>
                {!loading && data && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold tabular-nums">
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">
                      {data.kpis.pro_members_count ?? 0} thành viên Pro
                    </span>
                    {pendingOrdersBadgeCount > 0 && (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-white">
                        {pendingOrdersBadgeCount} đơn chờ duyệt
                      </span>
                    )}
                  </div>
                )}
              </CardHeader>
            </Card>
          </div>
        </section>

        {/* =============================================================== */}
        {/* KHU VỰC DUYỆT ĐƠN NÂNG CẤP TINGVÍ PRO (1 CHẠM)                  */}
        {/* =============================================================== */}
        <section
          id="admin-pro-orders"
          className={cn(
            "space-y-3",
            mobileSection !== "pro" && "hidden md:block"
          )}
        >
          <Card className="border-2 border-amber-200/90 dark:border-amber-900/60">
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex flex-wrap items-center gap-2 text-lg font-black">
                    <Crown className="size-5 text-amber-500" />
                    <span>Đơn nâng cấp TingVí Pro</span>
                    {pendingOrdersBadgeCount > 0 && (
                      <Badge className="rounded-full bg-rose-500 text-white hover:bg-rose-500 text-xs font-black">
                        {pendingOrdersBadgeCount} chờ duyệt
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="text-xs font-semibold">
                    Đối soát mã chuyển khoản Vietcombank rồi bấm duyệt 1 chạm để kích hoạt Pro &amp; gửi email chúc mừng tự động.
                  </CardDescription>
                </div>

                {/* Bộ lọc đơn Pro */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(
                    [
                      { value: "waiting", label: `Chờ duyệt (${pendingOrdersBadgeCount})` },
                      { value: "all", label: `Tất cả (${data?.pro_orders?.length ?? 0})` },
                      { value: "approved", label: "Đã duyệt" },
                      { value: "rejected", label: "Từ chối" },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => setProOrderFilter(chip.value)}
                      className={cn(
                        "min-h-9 shrink-0 rounded-full border-2 px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer",
                        proOrderFilter === chip.value
                          ? chip.value === "waiting"
                            ? "border-amber-600 bg-amber-500 text-white"
                            : "border-emerald-600 bg-emerald-500 text-white"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {proActionNotice && (
                <Alert
                  variant={
                    proActionNotice.type === "error" ? "destructive" : "default"
                  }
                  className={cn(
                    "rounded-2xl border-2",
                    proActionNotice.type === "success" &&
                      "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                  )}
                >
                  {proActionNotice.type === "success" ? (
                    <CheckCircle2 className="size-4 text-emerald-600" />
                  ) : (
                    <AlertCircle className="size-4" />
                  )}
                  <AlertDescription className="text-xs font-bold">
                    {proActionNotice.text}
                  </AlertDescription>
                </Alert>
              )}

              {loading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-20 w-full rounded-2xl" />
                  <Skeleton className="h-20 w-full rounded-2xl" />
                </div>
              ) : filteredProOrders.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed py-10 text-center text-sm font-semibold text-muted-foreground">
                  {proOrderFilter === "waiting"
                    ? "Không có đơn nâng cấp Pro nào đang chờ duyệt."
                    : "Chưa có đơn nâng cấp Pro nào khớp bộ lọc hiện tại."}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {filteredProOrders.map((order) => {
                    const isWaiting =
                      order.status === "confirmed_by_user" ||
                      order.status === "pending";
                    const isConfirmedByUser =
                      order.status === "confirmed_by_user";
                    const isBusy = processingOrderId === order.id;
                    const isRejectingThis = rejectingOrderId === order.id;

                    return (
                      <div
                        key={order.id}
                        className={cn(
                          "rounded-2xl border-2 p-3.5 space-y-3",
                          isConfirmedByUser
                            ? "border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/25"
                            : order.status === "approved"
                              ? "border-emerald-200 bg-emerald-50/35 dark:border-emerald-900/60 dark:bg-emerald-950/15"
                              : order.status === "rejected"
                                ? "border-rose-200 bg-rose-50/35 dark:border-rose-900/60 dark:bg-rose-950/15"
                                : "border-border bg-muted/20"
                        )}
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-sm font-black text-pink-600 dark:text-pink-400">
                                {order.transfer_code}
                              </span>
                              <Badge
                                className={cn(
                                  "rounded-full text-[10px] font-black",
                                  isConfirmedByUser
                                    ? "bg-amber-500 text-white hover:bg-amber-500"
                                    : order.status === "approved"
                                      ? "bg-emerald-500 text-white hover:bg-emerald-500"
                                      : order.status === "rejected"
                                        ? "bg-rose-500 text-white hover:bg-rose-500"
                                        : "bg-slate-200 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                                )}
                              >
                                {PRO_ORDER_STATUS_LABELS[order.status]}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="rounded-full text-[10px] font-extrabold"
                              >
                                {order.plan_name}
                              </Badge>
                            </div>

                            <p className="text-xs font-bold text-foreground truncate">
                              {order.user_name || "Người dùng TingVí"}{" "}
                              <span className="font-medium text-muted-foreground">
                                ({order.user_email})
                              </span>
                            </p>
                            <p className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                              Tạo lúc {formatVnDateTime(order.created_at)}
                              {order.approved_at
                                ? ` • Duyệt lúc ${formatVnDateTime(order.approved_at)}`
                                : ""}
                            </p>
                            {order.admin_note && (
                              <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                                Ghi chú Admin: {order.admin_note}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end shrink-0">
                            <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                              {formatVND(order.amount)}
                            </p>

                            {isWaiting && !isRejectingThis && (
                              <div className="flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="xs"
                                  disabled={isBusy}
                                  onClick={() => void handleApproveOrder(order)}
                                >
                                  {isBusy ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <Check className="size-3.5" />
                                  )}
                                  Duyệt &amp; Kích hoạt
                                </Button>
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="destructive"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setRejectingOrderId(order.id);
                                    setRejectReason(
                                      "Chưa thấy tiền vào tài khoản Vietcombank"
                                    );
                                  }}
                                >
                                  <XCircle className="size-3.5" />
                                  Từ chối
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Ô nhập lý do từ chối nhanh */}
                        {isRejectingThis && (
                          <div className="flex flex-col gap-2 rounded-xl border-2 border-rose-200 bg-card p-2.5 sm:flex-row sm:items-center dark:border-rose-900">
                            <Input
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Lý do từ chối (vd: Chưa thấy tiền vào tài khoản)"
                              className="h-9 text-xs"
                              disabled={isBusy}
                            />
                            <div className="flex gap-1.5 shrink-0">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={isBusy}
                                onClick={() => setRejectingOrderId(null)}
                              >
                                Hủy
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="destructive"
                                disabled={isBusy}
                                onClick={() => void handleRejectOrder(order)}
                              >
                                {isBusy && (
                                  <Loader2 className="size-3 animate-spin" />
                                )}
                                Xác nhận từ chối
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* =============================================================== */}
        {/* KHU VỰC 2: DANH SÁCH NGƯỜI DÙNG                                  */}
        {/* =============================================================== */}
        <section
          className={cn(
            "space-y-3",
            mobileSection !== "users" && "hidden md:block"
          )}
        >
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg font-black">
                    <Users className="size-5 text-primary" />
                    <span>Danh sách người dùng ({filteredUsers.length})</span>
                  </CardTitle>
                  <CardDescription className="text-xs font-semibold">
                    Theo dõi mức độ kích hoạt tính năng của từng tài khoản TingVí.
                  </CardDescription>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Tìm tên hiển thị hoặc email..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-14 w-full rounded-2xl" />
                  <Skeleton className="h-14 w-full rounded-2xl" />
                  <Skeleton className="h-14 w-full rounded-2xl" />
                </div>
              ) : filteredUsers.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed py-10 text-center text-sm font-semibold text-muted-foreground">
                  Không tìm thấy người dùng nào khớp từ khóa.
                </p>
              ) : (
                <>
                  {/* Bảng Desktop */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border-2">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Người dùng</th>
                          <th className="px-3 py-3">Ngày tham gia</th>
                          <th className="px-3 py-3 text-center">Khoản chi</th>
                          <th className="px-3 py-3">Hạn mức ví</th>
                          <th className="px-3 py-3 text-center">Web Push</th>
                          <th className="px-3 py-3 text-center">VietQR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredUsers.map((u) => (
                          <tr
                            key={u.id}
                            className="hover:bg-muted/30 transition-colors"
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <MiniUserAvatar
                                  avatarUrl={u.avatar_url}
                                  name={u.full_name}
                                  email={u.email}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="truncate font-extrabold text-foreground text-sm">
                                      {u.full_name || "Chưa đặt tên"}
                                    </p>
                                    {u.is_pro && <ProCrownBadge size="xs" />}
                                  </div>
                                  <p className="truncate text-[11px] font-medium text-muted-foreground">
                                    {u.email}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 font-semibold text-muted-foreground tabular-nums whitespace-nowrap">
                              {formatVnDate(u.created_at)}
                            </td>
                            <td className="px-3 py-3 text-center tabular-nums">
                              <Badge
                                variant="secondary"
                                className="rounded-full font-extrabold"
                              >
                                {u.active_items_count} đang chạy
                              </Badge>
                            </td>
                            <td className="px-3 py-3 tabular-nums whitespace-nowrap">
                              {u.has_budget_limit &&
                              u.monthly_budget_limit !== null ? (
                                <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                                  {formatVND(u.monthly_budget_limit)}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">
                                  Chưa đặt
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-center tabular-nums">
                              {u.push_devices_count > 0 ? (
                                <Badge className="rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 font-extrabold gap-1 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  <Bell className="size-3" />
                                  {u.push_devices_count} thiết bị
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground font-semibold">
                                  Chưa bật
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-center">
                              {u.has_vietqr ? (
                                <Badge className="rounded-full bg-pink-100 text-pink-700 border border-pink-200 hover:bg-pink-100 font-extrabold gap-1 dark:bg-pink-950/60 dark:text-pink-300">
                                  <QrCode className="size-3" />
                                  Đã cài
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground font-semibold">
                                  Chưa cài
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Thẻ gọn đẹp trên Mobile */}
                  <div className="space-y-2.5 md:hidden">
                    {filteredUsers.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-2xl border-2 bg-muted/20 p-3 space-y-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <MiniUserAvatar
                            avatarUrl={u.avatar_url}
                            name={u.full_name}
                            email={u.email}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-extrabold text-foreground">
                                {u.full_name || "Chưa đặt tên"}
                              </p>
                              {u.is_pro && <ProCrownBadge size="xs" />}
                            </div>
                            <p className="truncate text-xs font-medium text-muted-foreground">
                              {u.email}
                            </p>
                          </div>
                          <span className="shrink-0 text-[11px] font-bold text-muted-foreground tabular-nums">
                            {formatVnDate(u.created_at)}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 tabular-nums">
                            {u.active_items_count} khoản chi
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 tabular-nums">
                            {u.has_budget_limit && u.monthly_budget_limit !== null
                              ? `Ví ${formatVND(u.monthly_budget_limit)}`
                              : "Chưa đặt hạn mức"}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 tabular-nums",
                              u.push_devices_count > 0
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            Push: {u.push_devices_count} thiết bị
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5",
                              u.has_vietqr
                                ? "bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            VietQR: {u.has_vietqr ? "Đã cài" : "Chưa cài"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </section>

        {/* =============================================================== */}
        {/* KHU VỰC 3: GIÁM SÁT CRON & HỆ THỐNG                              */}
        {/* =============================================================== */}
        <section
          className={cn(
            "space-y-4",
            mobileSection !== "system" && "hidden md:block"
          )}
        >
          {/* Thanh trạng thái cấu hình + Nút chạy kiểm tra Cron */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg font-black">
                    <ServerCog className="size-5 text-primary" />
                    <span>Giám sát Cron &amp; Cấu hình hệ thống</span>
                  </CardTitle>
                  <CardDescription className="text-xs font-semibold">
                    Kiểm tra trạng thái kết nối dịch vụ (không hiển thị giá trị khóa bí mật) và chạy thử Cron nhắc hạn.
                  </CardDescription>
                </div>

                <Button
                  type="button"
                  variant="accent"
                  onClick={() => void handleTriggerCron()}
                  disabled={runningCron}
                  className="w-full sm:w-auto shrink-0"
                >
                  {runningCron ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Play className="size-4" />
                  )}
                  Chạy kiểm tra Cron ngay
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* 4 thẻ trạng thái cấu hình */}
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {configItems.map((cfg) => {
                  const Icon = cfg.icon;
                  return (
                    <div
                      key={cfg.label}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2.5",
                        loading
                          ? "border-border bg-muted/30"
                          : cfg.ok
                            ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30"
                            : "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate text-xs font-extrabold">
                          {cfg.label}
                        </span>
                      </div>
                      {loading ? (
                        <Skeleton className="h-5 w-16 rounded-full" />
                      ) : cfg.ok ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white">
                          <CheckCircle2 className="size-3" />
                          Đã cấu hình
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">
                          <XCircle className="size-3" />
                          Thiếu
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {cronError && (
                <Alert variant="destructive" className="rounded-2xl border-2">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="font-semibold">
                    {cronError}
                  </AlertDescription>
                </Alert>
              )}

              {cronResult && (
                <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  <AlertTitle className="font-black text-sm">
                    Hoàn tất chạy kiểm tra Cron ngày {cronResult.today}!
                  </AlertTitle>
                  <AlertDescription className="pt-1 flex flex-wrap gap-2 text-xs font-extrabold tabular-nums">
                    {typeof cronResult.current_hour_vn === "number" && (
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 border border-emerald-200 dark:bg-slate-900">
                        Giờ VN: {String(cronResult.current_hour_vn).padStart(2, "0")}:00
                      </span>
                    )}
                    {cronResult.forced && (
                      <span className="rounded-full bg-pink-500 px-2.5 py-0.5 text-white">
                        Force (bỏ qua lọc khung giờ)
                      </span>
                    )}
                    <span className="rounded-full bg-white/80 px-2.5 py-0.5 border border-emerald-200 dark:bg-slate-900">
                      Đã quét: {cronResult.scanned} khoản
                    </span>
                    <span className="rounded-full bg-white/80 px-2.5 py-0.5 border border-emerald-200 dark:bg-slate-900">
                      Khớp lịch nhắc: {cronResult.matched}
                    </span>
                    {(cronResult.skipped_hour ?? 0) > 0 && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Bỏ qua khác giờ: {cronResult.skipped_hour}
                      </span>
                    )}
                    {(cronResult.skipped_paid ?? 0) > 0 && (
                      <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300">
                        Đã tự tích đóng: {cronResult.skipped_paid}
                      </span>
                    )}
                    <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-white">
                      Web Push gửi: {cronResult.push_sent}
                    </span>
                    <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-white">
                      Email gửi: {cronResult.email_sent}
                    </span>
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      Bỏ qua trùng: {cronResult.skipped_duplicate}
                    </span>
                    {cronResult.emailBaseUrl && (
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 border border-emerald-200 dark:bg-slate-900 break-all">
                        Link mở app: {cronResult.emailBaseUrl}
                      </span>
                    )}
                    {cronResult.failed > 0 && (
                      <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-white">
                        Lỗi: {cronResult.failed}
                      </span>
                    )}
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* Nhật ký gửi thông báo gần nhất (50 dòng) */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg font-black">
                    <Bell className="size-5 text-primary" />
                    <span>
                      Nhật ký thông báo gần nhất ({filteredLogs.length}/
                      {data?.recent_logs.length ?? 0})
                    </span>
                  </CardTitle>
                  <CardDescription className="text-xs font-semibold">
                    50 lượt gửi mới nhất từ bảng notification_logs (giờ Việt Nam).
                  </CardDescription>
                </div>

                {/* Bộ lọc nhanh */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(
                    [
                      { value: "all", label: "Tất cả" },
                      { value: "push", label: "Web Push" },
                      { value: "email", label: "Email" },
                      { value: "failed", label: "Chỉ xem Lỗi" },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => setLogFilter(chip.value)}
                      className={cn(
                        "min-h-9 shrink-0 rounded-full border-2 px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer",
                        logFilter === chip.value
                          ? chip.value === "failed"
                            ? "border-rose-600 bg-rose-500 text-white"
                            : "border-emerald-600 bg-emerald-500 text-white"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-12 w-full rounded-2xl" />
                  <Skeleton className="h-12 w-full rounded-2xl" />
                </div>
              ) : filteredLogs.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed py-10 text-center text-sm font-semibold text-muted-foreground">
                  Chưa có bản ghi thông báo nào khớp bộ lọc hiện tại.
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredLogs.map((log) => {
                    const isFailed = log.status === "failed";
                    return (
                      <div
                        key={log.id}
                        className={cn(
                          "flex flex-col gap-2 rounded-2xl border-2 p-3 sm:flex-row sm:items-center sm:justify-between",
                          isFailed
                            ? "border-rose-200 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/20"
                            : "border-border bg-muted/20"
                        )}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              className={cn(
                                "rounded-full text-[10px] font-black",
                                log.channel === "push"
                                  ? "bg-pink-100 text-pink-700 border border-pink-200 hover:bg-pink-100 dark:bg-pink-950/60 dark:text-pink-300"
                                  : "bg-sky-100 text-sky-700 border border-sky-200 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
                              )}
                            >
                              {log.channel === "push" ? "Web Push" : "Email"}
                            </Badge>
                            <span className="truncate text-sm font-extrabold text-foreground">
                              {log.item_name}
                            </span>
                            <span className="text-[11px] font-bold text-muted-foreground">
                              (trước {log.days_before} ngày • kỳ {log.due_date_snapshot})
                            </span>
                          </div>

                          <p className="truncate text-xs font-semibold text-muted-foreground">
                            Người nhận:{" "}
                            <strong className="text-foreground">
                              {log.user_name ? `${log.user_name} (${log.user_email})` : log.user_email}
                            </strong>
                          </p>

                          {log.error_detail && (
                            <p className="rounded-xl bg-rose-100/80 px-2.5 py-1 text-xs font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                              Chi tiết lỗi: {log.error_detail}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end shrink-0">
                          <Badge
                            variant="outline"
                            className={cn(
                              "rounded-full text-[11px] font-extrabold",
                              isFailed
                                ? "border-rose-300 bg-rose-100 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                : log.status === "sent"
                                  ? "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "border-amber-300 bg-amber-100 text-amber-800"
                            )}
                          >
                            {isFailed
                              ? "Lỗi"
                              : log.status === "sent"
                                ? "Thành công"
                                : log.status}
                          </Badge>
                          <span className="text-[11px] font-semibold text-muted-foreground tabular-nums whitespace-nowrap">
                            {formatVnDateTime(log.sent_at)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
