"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  ExternalLink,
  FlaskConical,
  Loader2,
  Mail,
  MessageSquareHeart,
  Play,
  RefreshCw,
  Search,
  ServerCog,
  Users,
  Webhook,
  XCircle,
  Zap,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import {
  formatProExpiryDateVn,
  PRO_ORDER_STATUS_LABELS,
} from "@/src/lib/subscription";
import type { ProOrderStatus } from "@/types/database";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { UserAvatar } from "@/components/profile/user-avatar";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AdminVouchersCard,
  type AdminVoucherRow,
} from "./admin-vouchers-card";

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
  is_pro: boolean;
  is_admin?: boolean;
  pro_expires_at: string | null;
}

interface AdminProOrderRow {
  id: string;
  user_id: string;
  user_name: string | null;
  user_email: string;
  plan_code: string;
  plan_type?: string | null;
  plan_name: string;
  original_amount?: number;
  discount_amount?: number;
  voucher_code?: string | null;
  user_marked_paid_at?: string | null;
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

interface BankNotifyLogRow {
  id: string;
  created_at: string;
  source: "macrodroid" | "simulate" | "order_history";
  status:
    | "matched"
    | "already_approved"
    | "unmatched"
    | "amount_mismatch"
    | "invalid"
    | "error";
  amount: number | null;
  transfer_code: string | null;
  order_id: string | null;
  raw_preview: string;
  message: string;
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
    pro_members_count: number;
    pro_revenue_total: number;
    pro_pending_orders_count: number;
    pro_confirmed_waiting_count: number;
    push_enabled_users: number;
    push_adoption_percent: number;
    total_push_devices: number;
    notifications_7d_total: number;
    notifications_7d_sent: number;
    notifications_7d_failed: number;
  };
  users: AdminUserRow[];
  pro_orders: AdminProOrderRow[];
  pro_vouchers?: AdminVoucherRow[];
  bank_notify_logs?: BankNotifyLogRow[];
  feedback_inbox_email?: string | null;
  email_base_url?: string;
  system_status: {
    supabase_db: boolean;
    vapid_push: boolean;
    gmail_smtp: boolean;
    cron_secret: boolean;
    macrodroid?: boolean;
    quick_action?: boolean;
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

type AdminTab = "pro" | "users" | "feedback" | "system";
type ProOrderFilter = "waiting" | "approved" | "all";
type LogFilter = "all" | "push" | "email" | "failed";

function formatCompactMoney(amount: number): string {
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1).replace(/\.0$/, "")}tr`;
  }
  if (amount >= 1_000) {
    const k = Math.round(amount / 1_000);
    return `${k}k`;
  }
  return `${amount}đ`;
}

function formatShortVnTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatVnDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function isOrderPending(status: ProOrderStatus): boolean {
  return status === "pending" || status === "confirmed_by_user";
}

function getOrderStatusBadge(status: ProOrderStatus) {
  if (status === "approved") {
    return {
      label: "Đã duyệt",
      className:
        "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
    };
  }
  if (status === "rejected") {
    return {
      label: "Từ chối",
      className:
        "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300",
    };
  }
  if (status === "confirmed_by_user") {
    return {
      label: "Đã chuyển",
      className:
        "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300",
    };
  }
  return {
    label: PRO_ORDER_STATUS_LABELS[status] || "Chờ CK",
    className:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  };
}

function getBankLogStyle(status: BankNotifyLogRow["status"]) {
  switch (status) {
    case "matched":
      return {
        dot: "bg-emerald-500",
        label: "Đã duyệt",
        badge:
          "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
      };
    case "already_approved":
      return {
        dot: "bg-sky-500",
        label: "Đã duyệt trước",
        badge: "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300",
      };
    case "amount_mismatch":
      return {
        dot: "bg-amber-500",
        label: "Lệch tiền",
        badge:
          "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
      };
    case "unmatched":
      return {
        dot: "bg-slate-400",
        label: "Không khớp",
        badge:
          "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
      };
    default:
      return {
        dot: "bg-rose-500",
        label: "Lỗi",
        badge:
          "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300",
      };
  }
}

export function AdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [data, setData] = React.useState<AdminOverviewDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [activeTab, setActiveTab] = React.useState<AdminTab>("pro");
  const hasManualTabSwitch = React.useRef(false);

  // Toast phản hồi nhanh
  const [notice, setNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Đơn Pro
  const [proFilter, setProFilter] = React.useState<ProOrderFilter>("waiting");
  const [processingOrderId, setProcessingOrderId] = React.useState<
    string | null
  >(null);
  const [rejectingOrderId, setRejectingOrderId] = React.useState<string | null>(
    null
  );
  const [rejectReason, setRejectReason] = React.useState(
    "Chưa nhận được chuyển khoản"
  );

  // Người dùng
  const [userSearch, setUserSearch] = React.useState("");
  const [togglingUserId, setTogglingUserId] = React.useState<string | null>(
    null
  );

  // Hệ thống: Cron, MacroDroid & Log
  const [runningCron, setRunningCron] = React.useState(false);
  const [cronResult, setCronResult] = React.useState<CronTriggerResult | null>(
    null
  );
  const [cronError, setCronError] = React.useState<string | null>(null);
  const [simOpen, setSimOpen] = React.useState(false);
  const [simText, setSimText] = React.useState("");
  const [runningSim, setRunningSim] = React.useState(false);
  const [simResult, setSimResult] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [logFilter, setLogFilter] = React.useState<LogFilter>("all");

  const showNotice = React.useCallback(
    (type: "success" | "error", text: string) => {
      setNotice({ type, text });
    },
    []
  );

  const fetchOverview = React.useCallback(async (isRefresh = false) => {
    setErrorMessage(null);
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = (await res.json()) as AdminOverviewDTO & { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error || "Không thể tải dữ liệu quản trị.");
        return;
      }
      setData(json);

      // Mặc định mở tab Đơn Pro khi có đơn chờ duyệt; nếu không có đơn chờ thì mở Người dùng (trừ khi URL chỉ định ?tab=...)
      if (!hasManualTabSwitch.current) {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get("tab");
        if (
          tabParam === "pro" ||
          tabParam === "users" ||
          tabParam === "feedback" ||
          tabParam === "system"
        ) {
          setActiveTab(tabParam);
        } else if ((json.kpis?.pro_pending_orders_count ?? 0) > 0) {
          setActiveTab("pro");
        } else {
          setActiveTab("users");
        }
      }
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  function handleSelectTab(tab: AdminTab) {
    hasManualTabSwitch.current = true;
    setActiveTab(tab);
  }

  async function handleCopy(text: string, key: string, toastMsg: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      showNotice("success", toastMsg);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      showNotice("error", "Không sao chép được.");
    }
  }

  async function handleApproveOrder(order: AdminProOrderRow) {
    setProcessingOrderId(order.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/pro-orders/${order.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice("error", json.error || "Không thể duyệt đơn Pro.");
        return;
      }
      showNotice(
        "success",
        json.message || `Đã duyệt ${order.transfer_code}!`
      );
      await fetchOverview(true);
    } catch {
      showNotice("error", "Lỗi mạng khi duyệt đơn.");
    } finally {
      setProcessingOrderId(null);
    }
  }

  async function handleRejectOrder(order: AdminProOrderRow) {
    setProcessingOrderId(order.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/pro-orders/${order.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice("error", json.error || "Không thể từ chối đơn.");
        return;
      }
      setRejectingOrderId(null);
      showNotice("success", json.message || `Đã từ chối ${order.transfer_code}.`);
      await fetchOverview(true);
    } catch {
      showNotice("error", "Lỗi mạng khi từ chối đơn.");
    } finally {
      setProcessingOrderId(null);
    }
  }

  async function handleToggleUserPlan(user: AdminUserRow) {
    const nextPlan: "pro" | "free" = user.is_pro ? "free" : "pro";
    setTogglingUserId(user.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: nextPlan,
          durationDays: nextPlan === "pro" ? 365 : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice("error", json.error || "Không đổi được gói người dùng.");
        return;
      }
      showNotice(
        "success",
        json.message ||
          (nextPlan === "pro" ? "Đã nâng lên Pro!" : "Đã chuyển về Free.")
      );
      await fetchOverview(true);
    } catch {
      showNotice("error", "Lỗi mạng khi cập nhật gói.");
    } finally {
      setTogglingUserId(null);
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
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCronError(json.error || "Chạy Cron thất bại.");
        return;
      }
      if (json.result) {
        setCronResult(json.result);
      }
      await fetchOverview(true);
    } catch {
      setCronError("Lỗi kết nối khi chạy Cron.");
    } finally {
      setRunningCron(false);
    }
  }

  async function handleSimulateVcb(e: React.FormEvent) {
    e.preventDefault();
    if (!simText.trim()) return;
    setRunningSim(true);
    setSimResult(null);
    try {
      const res = await fetch("/api/admin/simulate-vcb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: simText.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSimResult({
          ok: false,
          message: json.error || "Giả lập thất bại.",
        });
        return;
      }
      setSimResult({
        ok: Boolean(json.matched),
        message: json.message || "Đã xử lý tin nhắn giả lập.",
      });
      await fetchOverview(true);
    } catch {
      setSimResult({ ok: false, message: "Lỗi mạng khi gửi giả lập." });
    } finally {
      setRunningSim(false);
    }
  }

  const pendingCount = data?.kpis.pro_pending_orders_count ?? 0;

  const filteredProOrders = React.useMemo(() => {
    const list = data?.pro_orders ?? [];
    if (proFilter === "waiting") {
      return list
        .filter((o) => isOrderPending(o.status))
        .sort((a, b) => {
          const aMarked =
            Boolean(a.user_marked_paid_at) || a.status === "confirmed_by_user"
              ? 1
              : 0;
          const bMarked =
            Boolean(b.user_marked_paid_at) || b.status === "confirmed_by_user"
              ? 1
              : 0;
          if (aMarked !== bMarked) return bMarked - aMarked;
          return Date.parse(b.created_at) - Date.parse(a.created_at);
        });
    }
    if (proFilter === "approved") {
      return list.filter((o) => o.status === "approved");
    }
    return list;
  }, [data, proFilter]);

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
    const list = data?.recent_logs ?? [];
    if (logFilter === "push") return list.filter((l) => l.channel === "push");
    if (logFilter === "email") return list.filter((l) => l.channel === "email");
    if (logFilter === "failed") return list.filter((l) => l.status === "failed");
    return list;
  }, [data, logFilter]);

  const webhookUrl = `${data?.email_base_url || ""}/api/webhooks/macrodroid`;
  const firstWaitingOrder = React.useMemo(
    () => (data?.pro_orders ?? []).find((o) => isOrderPending(o.status)) ?? null,
    [data]
  );

  const statusChips = [
    { label: "Gmail SMTP", ok: Boolean(data?.system_status.gmail_smtp) },
    { label: "Web Push", ok: Boolean(data?.system_status.vapid_push) },
    { label: "Cron", ok: Boolean(data?.system_status.cron_secret) },
    { label: "MacroDroid", ok: Boolean(data?.system_status.macrodroid) },
    { label: "Duyệt nhanh", ok: Boolean(data?.system_status.quick_action) },
    { label: "Supabase DB", ok: Boolean(data?.system_status.supabase_db) },
  ];

  const feedbackEmail = data?.feedback_inbox_email || adminEmail;

  return (
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-background">
      {/* Header 1 hàng gọn đẹp (h-14) */}
      <header className="sticky top-0 z-30 border-b-2 bg-background/95 px-3 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md sm:px-5">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border-2 border-border bg-card px-2.5 text-xs font-extrabold text-foreground active:scale-95"
            >
              <ArrowLeft className="size-3.5" />
              <span>Về app</span>
            </Link>

            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:ring-emerald-800">
                <TingViMascot className="size-5.5" />
              </div>
              <h1 className="truncate text-sm sm:text-base font-black tracking-tight">
                Quản trị
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeQuickToggle />
            <button
              type="button"
              onClick={() => void fetchOverview(true)}
              disabled={refreshing}
              aria-label="Làm mới dữ liệu"
              className="inline-flex size-9 items-center justify-center rounded-xl border-2 border-border bg-card text-foreground active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={cn("size-4", refreshing && "animate-spin")}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Lưới KPI 2x2 trên Mobile, 4 cột trên Desktop */}
      <div className="mx-auto max-w-5xl px-3 pt-3.5 sm:px-5">
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {/* 1. Thành viên */}
          <button
            type="button"
            onClick={() => handleSelectTab("users")}
            className="rounded-2xl border-2 border-emerald-200/90 bg-card p-3 text-left transition-transform active:scale-[0.98] dark:border-emerald-900/60 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-extrabold text-muted-foreground">
                Thành viên
              </span>
              <Users className="size-3.5 text-emerald-500 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              {loading ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <>
                  <span className="text-2xl font-black text-foreground tabular-nums">
                    {data?.kpis.total_users ?? 0}
                  </span>
                  {(data?.kpis.new_users_7d ?? 0) > 0 && (
                    <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      +{data?.kpis.new_users_7d}
                    </span>
                  )}
                </>
              )}
            </div>
          </button>

          {/* 2. Gói Pro */}
          <button
            type="button"
            onClick={() => handleSelectTab("users")}
            className="rounded-2xl border-2 border-amber-200/90 bg-card p-3 text-left transition-transform active:scale-[0.98] dark:border-amber-900/60 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-extrabold text-muted-foreground">
                Gói Pro
              </span>
              <Crown className="size-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="mt-1">
              {loading ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                  {data?.kpis.pro_members_count ?? 0}
                </span>
              )}
            </div>
          </button>

          {/* 3. Doanh thu */}
          <button
            type="button"
            onClick={() => handleSelectTab("pro")}
            className="rounded-2xl border-2 border-sky-200/90 bg-card p-3 text-left transition-transform active:scale-[0.98] dark:border-sky-900/60 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-extrabold text-muted-foreground">
                Doanh thu
              </span>
              <Zap className="size-3.5 text-sky-500 shrink-0" />
            </div>
            <div className="mt-1">
              {loading ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <>
                  <span className="text-2xl font-black text-sky-600 dark:text-sky-400 tabular-nums md:hidden">
                    {formatCompactMoney(data?.kpis.pro_revenue_total ?? 0)}
                  </span>
                  <span className="hidden text-xl font-black text-sky-600 dark:text-sky-400 tabular-nums md:inline">
                    {formatVND(data?.kpis.pro_revenue_total ?? 0)}
                  </span>
                </>
              )}
            </div>
          </button>

          {/* 4. Chờ duyệt */}
          <button
            type="button"
            onClick={() => {
              handleSelectTab("pro");
              setProFilter("waiting");
            }}
            className={cn(
              "rounded-2xl border-2 p-3 text-left transition-transform active:scale-[0.98] cursor-pointer",
              pendingCount > 0
                ? "border-rose-400 bg-rose-50/70 dark:border-rose-700 dark:bg-rose-950/40"
                : "border-border bg-card"
            )}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className={cn(
                  "text-[11px] font-extrabold",
                  pendingCount > 0
                    ? "text-rose-700 dark:text-rose-300"
                    : "text-muted-foreground"
                )}
              >
                Chờ duyệt
              </span>
              <Bell
                className={cn(
                  "size-3.5 shrink-0",
                  pendingCount > 0 ? "text-rose-500" : "text-muted-foreground"
                )}
              />
            </div>
            <div className="mt-1">
              {loading ? (
                <Skeleton className="h-7 w-10" />
              ) : (
                <span
                  className={cn(
                    "text-2xl font-black tabular-nums",
                    pendingCount > 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-foreground"
                  )}
                >
                  {pendingCount}
                </span>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* Thanh 4 tab cố định dính trên cùng */}
      <nav
        aria-label="Mục quản trị"
        className="sticky top-14 z-20 mt-3 border-y-2 bg-background/95 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-5xl items-center gap-1.5 overflow-x-auto no-scrollbar px-3 py-2 sm:px-5">
          {(
            [
              {
                id: "pro" as const,
                label: "Đơn Pro",
                icon: Crown,
                badge: pendingCount,
              },
              {
                id: "users" as const,
                label: "Người dùng",
                icon: Users,
                badge: 0,
              },
              {
                id: "feedback" as const,
                label: "Góp ý",
                icon: MessageSquareHeart,
                badge: 0,
              },
              {
                id: "system" as const,
                label: "Hệ thống",
                icon: ServerCog,
                badge: 0,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(tab.id)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-1.5 text-xs font-black whitespace-nowrap transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                  active
                    ? tab.id === "pro"
                      ? "border-amber-600 border-b-amber-700 bg-amber-500 text-white"
                      : "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                    : "border-transparent border-b-transparent bg-muted/50 text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums",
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
      </nav>

      {/* Nội dung chính */}
      <main className="mx-auto max-w-5xl space-y-4 px-3 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] sm:px-5">
        {errorMessage && (
          <Alert variant="destructive" className="rounded-2xl border-2">
            <AlertCircle className="size-4" />
            <AlertDescription className="text-xs font-bold">
              {errorMessage}
            </AlertDescription>
          </Alert>
        )}

        {notice && (
          <Alert
            variant={notice.type === "error" ? "destructive" : "default"}
            className={cn(
              "rounded-2xl border-2",
              notice.type === "success" &&
                "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
            )}
          >
            {notice.type === "success" ? (
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="size-4" />
            )}
            <AlertDescription className="text-xs font-bold">
              {notice.text}
            </AlertDescription>
          </Alert>
        )}

        {/* ============================================================ */}
        {/* TAB 1: ĐƠN PRO & MÃ ƯU ĐÃI PRO                               */}
        {/* ============================================================ */}
        {activeTab === "pro" && (
          <section className="space-y-4">
            {/* Tiện ích quản lý Mã ưu đãi Pro siêu gọn */}
            <AdminVouchersCard
              vouchers={data?.pro_vouchers ?? []}
              onVouchersChanged={(next) =>
                setData((prev) =>
                  prev ? { ...prev, pro_vouchers: next } : prev
                )
              }
              onNotice={(type, text) => showNotice(type, text)}
            />

            {/* Chip lọc 1 hàng */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: "waiting" as const, label: `Chờ duyệt (${pendingCount})` },
                  { id: "approved" as const, label: "Đã duyệt" },
                  {
                    id: "all" as const,
                    label: `Tất cả (${data?.pro_orders?.length ?? 0})`,
                  },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setProFilter(chip.id)}
                  className={cn(
                    "min-h-9 shrink-0 rounded-full border-2 px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer",
                    proFilter === chip.id
                      ? "border-amber-600 bg-amber-500 text-white"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-36 w-full rounded-2xl" />
                <Skeleton className="h-36 w-full rounded-2xl" />
              </div>
            ) : filteredProOrders.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed bg-card px-4 py-10 text-center">
                <Crown className="mx-auto size-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm font-extrabold text-muted-foreground">
                  {proFilter === "waiting"
                    ? "Không có đơn nào chờ duyệt"
                    : "Chưa có đơn Pro nào"}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="space-y-3 md:hidden">
                  {filteredProOrders.map((order) => {
                    const statusUi = getOrderStatusBadge(order.status);
                    const pending = isOrderPending(order.status);
                    const busy = processingOrderId === order.id;
                    const isRejecting = rejectingOrderId === order.id;
                    const isAutoApproved =
                      order.status === "approved" &&
                      Boolean(
                        order.admin_note &&
                          /macrodroid|giả lập|tự động/i.test(order.admin_note)
                      );
                    const hasUserMarkedPaid =
                      pending &&
                      (Boolean(order.user_marked_paid_at) ||
                        order.status === "confirmed_by_user");
                    const planShortBadge =
                      order.plan_type === "lifetime" ||
                      order.plan_code === "pro_lifetime"
                        ? "Trọn đời 👑"
                        : order.plan_type === "yearly" ||
                            order.plan_code === "pro_year"
                          ? "Gói Năm"
                          : "Gói Tháng";

                    return (
                      <div
                        key={order.id}
                        className={cn(
                          "rounded-2xl border-2 bg-card p-3.5 space-y-3",
                          hasUserMarkedPaid
                            ? "border-emerald-400 dark:border-emerald-700"
                            : pending &&
                                "border-amber-300/90 dark:border-amber-800/80"
                        )}
                      >
                        {/* Top: Số tiền to đậm + nhãn gói + mã giảm giá + trạng thái */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span className="text-xl font-black text-foreground tabular-nums whitespace-nowrap">
                                {formatVND(order.amount)}
                              </span>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">
                                {planShortBadge}
                              </span>
                              {order.voucher_code && (
                                <span className="rounded-full bg-[#FFE4EC] px-2 py-0.5 text-[10px] font-black text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                                  🎟️ {order.voucher_code}
                                </span>
                              )}
                            </div>
                            {hasUserMarkedPaid && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E8FBF3] px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                                <span className="size-1.5 rounded-full bg-emerald-500 animate-ping" />
                                Đã bấm chuyển khoản · Ưu tiên duyệt
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {isAutoApproved && (
                              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
                                Auto
                              </span>
                            )}
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[11px] font-black whitespace-nowrap",
                                statusUi.className
                              )}
                            >
                              {statusUi.label}
                            </span>
                          </div>
                        </div>

                        {/* Middle: Mã chuyển khoản monospace + Copy + Người mua */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/40 px-2.5 py-2">
                            <code className="truncate font-mono text-xs font-black tracking-wide text-foreground">
                              {order.transfer_code}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(
                                  order.transfer_code,
                                  `code-${order.id}`,
                                  `Đã chép mã ${order.transfer_code}`
                                )
                              }
                              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border bg-card text-foreground active:scale-95 cursor-pointer"
                              aria-label="Sao chép mã chuyển khoản"
                            >
                              {copiedId === `code-${order.id}` ? (
                                <Check className="size-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-extrabold text-foreground">
                                {order.user_name || order.user_email}
                              </p>
                              {order.user_name && (
                                <p className="truncate text-[11px] font-semibold text-muted-foreground">
                                  {order.user_email}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 text-[11px] font-bold text-muted-foreground tabular-nums">
                              {formatShortVnTime(order.created_at)}
                            </span>
                          </div>

                          {order.admin_note && !pending && (
                            <p className="truncate text-[11px] font-semibold text-muted-foreground">
                              Ghi chú: {order.admin_note}
                            </p>
                          )}
                        </div>

                        {/* Bottom: 2 nút to dễ bấm cho đơn chờ duyệt */}
                        {pending && (
                          <div className="space-y-2 pt-0.5">
                            {isRejecting ? (
                              <div className="space-y-2 rounded-xl border-2 border-rose-200 bg-rose-50/60 p-2.5 dark:border-rose-900 dark:bg-rose-950/30">
                                <Input
                                  value={rejectReason}
                                  onChange={(e) =>
                                    setRejectReason(e.target.value)
                                  }
                                  placeholder="Lý do từ chối..."
                                  className="h-10 bg-card text-base"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleRejectOrder(order)}
                                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-rose-600 border-b-4 border-b-rose-700 bg-rose-500 px-3 text-xs font-black text-white active:scale-95 disabled:opacity-50 cursor-pointer"
                                  >
                                    {busy ? (
                                      <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                      <XCircle className="size-4" />
                                    )}
                                    <span>Xác nhận từ chối</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRejectingOrderId(null)}
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border-2 bg-card px-3.5 text-xs font-extrabold text-foreground active:scale-95 cursor-pointer"
                                  >
                                    Hủy
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleApproveOrder(order)}
                                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-600 border-b-4 border-b-emerald-700 bg-emerald-500 px-3 text-xs font-black text-white active:scale-95 disabled:opacity-50 cursor-pointer"
                                >
                                  {busy ? (
                                    <Loader2 className="size-4 animate-spin" />
                                  ) : (
                                    <Check className="size-4" />
                                  )}
                                  <span>Duyệt Pro</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setRejectingOrderId(order.id)}
                                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-rose-200 border-b-4 border-b-rose-300 bg-rose-50 px-3 text-xs font-black text-rose-600 active:scale-95 disabled:opacity-50 dark:border-rose-900 dark:border-b-rose-950 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
                                >
                                  <XCircle className="size-4" />
                                  <span>Từ chối</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-hidden rounded-2xl border-2 bg-card">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b-2 bg-muted/40 text-[11px] font-black uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Người mua</th>
                          <th className="px-3 py-3">Gói / Tiền</th>
                          <th className="px-3 py-3">Mã CK</th>
                          <th className="px-3 py-3">Trạng thái</th>
                          <th className="px-3 py-3">Thời gian</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredProOrders.map((order) => {
                          const statusUi = getOrderStatusBadge(order.status);
                          const pending = isOrderPending(order.status);
                          const busy = processingOrderId === order.id;
                          const isRejecting = rejectingOrderId === order.id;

                          return (
                            <tr
                              key={order.id}
                              className="hover:bg-muted/25 transition-colors"
                            >
                              <td className="px-4 py-3 max-w-[200px]">
                                <p className="truncate font-extrabold text-foreground">
                                  {order.user_name || order.user_email}
                                </p>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {order.user_email}
                                </p>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <p className="font-black text-foreground tabular-nums">
                                  {formatVND(order.amount)}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                  <span className="text-[11px] font-bold text-muted-foreground">
                                    {order.plan_type === "lifetime" ||
                                    order.plan_code === "pro_lifetime"
                                      ? "Trọn đời 👑"
                                      : order.plan_type === "yearly" ||
                                          order.plan_code === "pro_year"
                                        ? "Gói Năm"
                                        : "Gói Tháng"}
                                  </span>
                                  {order.voucher_code && (
                                    <span className="rounded-full bg-[#FFE4EC] px-1.5 py-0 text-[10px] font-black text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                                      {order.voucher_code}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopy(
                                      order.transfer_code,
                                      `dcode-${order.id}`,
                                      `Đã chép ${order.transfer_code}`
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-lg border bg-muted/40 px-2 py-1 font-mono text-[11px] font-black hover:bg-muted cursor-pointer"
                                >
                                  <span>{order.transfer_code}</span>
                                  {copiedId === `dcode-${order.id}` ? (
                                    <Check className="size-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="size-3 text-muted-foreground" />
                                  )}
                                </button>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="flex flex-col items-start gap-1">
                                  <span
                                    className={cn(
                                      "rounded-full px-2.5 py-1 text-[11px] font-black",
                                      statusUi.className
                                    )}
                                  >
                                    {statusUi.label}
                                  </span>
                                  {pending &&
                                    (Boolean(order.user_marked_paid_at) ||
                                      order.status === "confirmed_by_user") && (
                                      <span className="rounded-full bg-[#E8FBF3] px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                                        Đã bấm chuyển khoản
                                      </span>
                                    )}
                                </div>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap text-muted-foreground tabular-nums">
                                {formatShortVnTime(order.created_at)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {pending ? (
                                  isRejecting ? (
                                    <div className="flex items-center justify-end gap-1.5">
                                      <Input
                                        value={rejectReason}
                                        onChange={(e) =>
                                          setRejectReason(e.target.value)
                                        }
                                        className="h-8 w-44 text-xs"
                                      />
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="destructive"
                                        disabled={busy}
                                        onClick={() =>
                                          void handleRejectOrder(order)
                                        }
                                      >
                                        Xác nhận
                                      </Button>
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        onClick={() =>
                                          setRejectingOrderId(null)
                                        }
                                      >
                                        Hủy
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center justify-end gap-1.5">
                                      <Button
                                        type="button"
                                        size="xs"
                                        disabled={busy}
                                        onClick={() =>
                                          void handleApproveOrder(order)
                                        }
                                      >
                                        {busy ? (
                                          <Loader2 className="size-3.5 animate-spin" />
                                        ) : (
                                          <Check className="size-3.5" />
                                        )}
                                        Duyệt Pro
                                      </Button>
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() =>
                                          setRejectingOrderId(order.id)
                                        }
                                        className="text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                                      >
                                        Từ chối
                                      </Button>
                                    </div>
                                  )
                                ) : (
                                  <span className="text-[11px] font-semibold text-muted-foreground">
                                    {order.admin_note || "—"}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 2: NGƯỜI DÙNG                                            */}
        {/* ============================================================ */}
        {activeTab === "users" && (
          <section className="space-y-3">
            {/* Ô tìm kiếm 1 hàng */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Tìm tên hoặc email..."
                className="h-11 rounded-2xl border-2 bg-card pl-10 text-base"
              />
            </div>

            {loading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-20 w-full rounded-2xl" />
                <Skeleton className="h-20 w-full rounded-2xl" />
                <Skeleton className="h-20 w-full rounded-2xl" />
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed bg-card px-4 py-10 text-center text-sm font-bold text-muted-foreground">
                Không tìm thấy người dùng nào.
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {filteredUsers.map((u) => {
                    const busy = togglingUserId === u.id;
                    return (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border-2 bg-card p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            avatarUrl={u.avatar_url}
                            displayName={u.full_name?.trim() || u.email || "U"}
                            seed={u.email || u.id}
                            size="sm"
                            showStreakBadge={false}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="truncate text-sm font-extrabold text-foreground">
                                {u.full_name || u.email.split("@")[0]}
                              </p>
                              <span
                                className={cn(
                                  "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none",
                                  u.is_pro
                                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                {u.is_pro ? "PRO" : "Free"}
                              </span>
                            </div>
                            <p className="truncate text-[11px] font-semibold text-muted-foreground">
                              {u.email}
                            </p>
                            <p className="mt-0.5 text-[10px] font-bold text-muted-foreground tabular-nums">
                              {u.active_items_count} khoản · {u.push_devices_count} push ·{" "}
                              {formatVnDate(u.created_at)}
                            </p>
                          </div>
                        </div>

                        {u.is_admin ? (
                          <Badge className="shrink-0 rounded-full bg-pink-500 text-white hover:bg-pink-500 text-[10px] font-black">
                            Admin
                          </Badge>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleUserPlan(u)}
                            className={cn(
                              "inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-xl border-2 px-2.5 text-[11px] font-black active:scale-95 disabled:opacity-50 cursor-pointer",
                              u.is_pro
                                ? "border-border bg-muted/60 text-muted-foreground"
                                : "border-amber-500 bg-amber-500 text-white"
                            )}
                          >
                            {busy ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : u.is_pro ? (
                              <span>Hạ Free</span>
                            ) : (
                              <>
                                <Crown className="size-3" />
                                <span>Lên Pro</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-hidden rounded-2xl border-2 bg-card">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b-2 bg-muted/40 text-[11px] font-black uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Thành viên</th>
                          <th className="px-3 py-3">Gói</th>
                          <th className="px-3 py-3">Khoản chi</th>
                          <th className="px-3 py-3">Push</th>
                          <th className="px-3 py-3">Tham gia</th>
                          <th className="px-4 py-3 text-right">Đổi gói</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredUsers.map((u) => {
                          const busy = togglingUserId === u.id;
                          return (
                            <tr
                              key={u.id}
                              className="hover:bg-muted/25 transition-colors"
                            >
                              <td className="px-4 py-3 max-w-[260px]">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <UserAvatar
                                    avatarUrl={u.avatar_url}
                                    displayName={
                                      u.full_name?.trim() || u.email || "U"
                                    }
                                    seed={u.email || u.id}
                                    size="sm"
                                    showStreakBadge={false}
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate font-extrabold text-foreground">
                                      {u.full_name || "Chưa đặt tên"}
                                    </p>
                                    <p className="truncate text-[11px] text-muted-foreground">
                                      {u.email}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                {u.is_pro ? (
                                  <div>
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                      PRO
                                    </span>
                                    {u.pro_expires_at && !u.is_admin && (
                                      <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                                        Hạn {formatProExpiryDateVn(u.pro_expires_at)}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                                    Free
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3 font-bold tabular-nums">
                                {u.active_items_count}/{u.total_items_count}
                              </td>
                              <td className="px-3 py-3 font-bold tabular-nums">
                                {u.push_devices_count}
                              </td>
                              <td className="px-3 py-3 text-muted-foreground tabular-nums whitespace-nowrap">
                                {formatVnDate(u.created_at)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {u.is_admin ? (
                                  <Badge className="rounded-full bg-pink-500 text-white hover:bg-pink-500 text-[10px] font-black">
                                    Admin
                                  </Badge>
                                ) : (
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant={u.is_pro ? "outline" : "default"}
                                    disabled={busy}
                                    onClick={() => void handleToggleUserPlan(u)}
                                  >
                                    {busy ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : u.is_pro ? (
                                      "Hạ Free"
                                    ) : (
                                      "Bật Pro 1 năm"
                                    )}
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 3: GÓP Ý                                                 */}
        {/* ============================================================ */}
        {activeTab === "feedback" && (
          <section className="space-y-3">
            <div className="rounded-2xl border-2 bg-card p-4 space-y-3">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pink-100 text-pink-600 dark:bg-pink-950/70 dark:text-pink-400">
                  <MessageSquareHeart className="size-5" />
                </span>
                <div className="min-w-0 space-y-1">
                  <h2 className="text-sm font-black text-foreground">
                    Hộp thư Góp ý &amp; Báo lỗi
                  </h2>
                  <p className="text-xs font-semibold text-muted-foreground leading-relaxed">
                    Mọi góp ý từ người dùng được gửi thẳng qua Gmail tới{" "}
                    <span className="font-extrabold text-foreground break-all">
                      {feedbackEmail}
                    </span>{" "}
                    với tiêu đề <code className="font-mono">[TingVí Góp ý]</code>.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <a
                  href="https://mail.google.com/mail/u/0/#search/%5BTingV%C3%AD+G%C3%B3p+%C3%BD%5D"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-emerald-600 border-b-4 border-b-emerald-700 bg-emerald-500 px-4 text-xs font-black text-white active:scale-95"
                >
                  <Mail className="size-4" />
                  <span>Mở Gmail lọc góp ý</span>
                  <ExternalLink className="size-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      "[TingVí Góp ý]",
                      "fb-query",
                      "Đã sao chép từ khóa tìm trong Gmail!"
                    )
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 bg-card px-4 text-xs font-extrabold text-foreground active:scale-95 cursor-pointer"
                >
                  {copiedId === "fb-query" ? (
                    <Check className="size-4 text-emerald-500" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  <span>Chép từ khóa lọc</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 4: HỆ THỐNG                                              */}
        {/* ============================================================ */}
        {activeTab === "system" && (
          <section className="space-y-4">
            {/* 1. Chip trạng thái 2 cột */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {statusChips.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 rounded-2xl border-2 bg-card px-3 py-2.5"
                >
                  <span className="truncate text-xs font-extrabold text-foreground">
                    {item.label}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-black">
                    <span
                      className={cn(
                        "size-2.5 rounded-full",
                        item.ok ? "bg-emerald-500" : "bg-rose-500"
                      )}
                    />
                    <span
                      className={
                        item.ok
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }
                    >
                      {item.ok ? "OK" : "Thiếu"}
                    </span>
                  </span>
                </div>
              ))}
            </div>

            {/* 2. Khối Test Cron & Email */}
            <div className="rounded-2xl border-2 bg-card p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-foreground">
                    Cron nhắc hạn &amp; Email
                  </h2>
                  {data?.email_base_url && (
                    <p className="truncate font-mono text-[11px] font-semibold text-muted-foreground">
                      {data.email_base_url}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={runningCron}
                  onClick={() => void handleTriggerCron()}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-emerald-600 border-b-4 border-b-emerald-700 bg-emerald-500 px-3.5 text-xs font-black text-white active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {runningCron ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Play className="size-3.5" />
                  )}
                  <span>Chạy Cron</span>
                </button>
              </div>

              {cronError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                  {cronError}
                </p>
              )}

              {cronResult && (
                <div className="space-y-2 rounded-xl border bg-muted/35 p-2.5">
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-lg bg-card p-1.5">
                      <p className="text-[10px] font-bold text-muted-foreground">
                        Quét
                      </p>
                      <p className="text-sm font-black tabular-nums">
                        {cronResult.scanned}
                      </p>
                    </div>
                    <div className="rounded-lg bg-card p-1.5">
                      <p className="text-[10px] font-bold text-muted-foreground">
                        Push
                      </p>
                      <p className="text-sm font-black text-emerald-600 tabular-nums">
                        {cronResult.push_sent}
                      </p>
                    </div>
                    <div className="rounded-lg bg-card p-1.5">
                      <p className="text-[10px] font-bold text-muted-foreground">
                        Email
                      </p>
                      <p className="text-sm font-black text-sky-600 tabular-nums">
                        {cronResult.email_sent}
                      </p>
                    </div>
                    <div className="rounded-lg bg-card p-1.5">
                      <p className="text-[10px] font-bold text-muted-foreground">
                        Lỗi
                      </p>
                      <p className="text-sm font-black text-rose-600 tabular-nums">
                        {cronResult.failed}
                      </p>
                    </div>
                  </div>
                  {cronResult.emailBaseUrl && (
                    <p className="truncate font-mono text-[10px] font-bold text-muted-foreground">
                      Link email: {cronResult.emailBaseUrl}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 3. Khối MacroDroid tự duyệt VCB */}
            <div className="rounded-2xl border-2 bg-card p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Webhook className="size-4 shrink-0 text-sky-500" />
                  <h2 className="truncate text-sm font-black text-foreground">
                    MacroDroid tự duyệt VCB
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSimOpen((v) => !v)}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl border-2 bg-muted/40 px-2.5 text-[11px] font-black text-foreground active:scale-95 cursor-pointer"
                >
                  <FlaskConical className="size-3.5 text-amber-500" />
                  <span>Giả lập VCB</span>
                  {simOpen ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </button>
              </div>

              {/* Hộp copy Webhook URL */}
              <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/40 px-2.5 py-2">
                <code className="truncate font-mono text-[11px] font-bold text-foreground">
                  {webhookUrl}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      webhookUrl,
                      "webhook-url",
                      "Đã chép URL Webhook MacroDroid!"
                    )
                  }
                  className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border bg-card px-2.5 text-[11px] font-black active:scale-95 cursor-pointer"
                >
                  {copiedId === "webhook-url" ? (
                    <>
                      <Check className="size-3 text-emerald-500" />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Form giả lập VCB thu gọn */}
              {simOpen && (
                <form
                  onSubmit={handleSimulateVcb}
                  className="space-y-2 rounded-xl border-2 border-amber-200/80 bg-amber-50/40 p-3 dark:border-amber-900/60 dark:bg-amber-950/25"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-amber-900 dark:text-amber-200">
                      Thử phân tích &amp; tự duyệt tin VCB
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const sampleCode =
                          firstWaitingOrder?.transfer_code ||
                          "TINGVI PRO ABC123";
                        const sampleAmount = firstWaitingOrder?.amount || 10000;
                        setSimText(
                          `SD TK 1025765518 +${sampleAmount.toLocaleString("en-US")}VND luc 10:05. ND: ${sampleCode}`
                        );
                      }}
                      className="rounded-lg border bg-card px-2 py-1 text-[10px] font-black text-foreground active:scale-95 cursor-pointer"
                    >
                      Điền mẫu
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    value={simText}
                    onChange={(e) => setSimText(e.target.value)}
                    placeholder="SD TK 1025765518 +10,000VND. ND: TINGVI PRO XXXXXX"
                    className="w-full rounded-xl border-2 bg-card p-2.5 text-base font-medium outline-none focus:border-amber-500"
                  />

                  <button
                    type="submit"
                    disabled={runningSim || !simText.trim()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-amber-600 border-b-4 border-b-amber-700 bg-amber-500 px-3 text-xs font-black text-white active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {runningSim ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Zap className="size-4" />
                    )}
                    <span>Chạy giả lập</span>
                  </button>

                  {simResult && (
                    <p
                      className={cn(
                        "rounded-lg px-2.5 py-1.5 text-xs font-bold",
                        simResult.ok
                          ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                          : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                      )}
                    >
                      {simResult.message}
                    </p>
                  )}
                </form>
              )}

              {/* 10 log MacroDroid gần nhất */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-black uppercase text-muted-foreground">
                  Log biến động gần nhất
                </p>
                {(data?.bank_notify_logs?.length ?? 0) === 0 ? (
                  <p className="rounded-xl border border-dashed py-4 text-center text-xs font-semibold text-muted-foreground">
                    Chưa có log MacroDroid nào.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {(data?.bank_notify_logs ?? []).slice(0, 10).map((entry) => {
                      const style = getBankLogStyle(entry.status);
                      return (
                        <div
                          key={entry.id}
                          className="rounded-xl border bg-muted/25 px-3 py-2 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={cn(
                                  "size-2 shrink-0 rounded-full",
                                  style.dot
                                )}
                              />
                              <code className="truncate font-mono text-[11px] font-black text-foreground">
                                {entry.transfer_code || "Không có mã"}
                              </code>
                              {entry.amount !== null && (
                                <span className="shrink-0 text-[11px] font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  +{formatCompactMoney(entry.amount)}
                                </span>
                              )}
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black",
                                style.badge
                              )}
                            >
                              {style.label}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span className="truncate font-semibold">
                              {entry.message}
                            </span>
                            <span className="shrink-0 tabular-nums">
                              {formatShortVnTime(entry.created_at)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Nhật ký gửi nhắc hạn (notification_logs) */}
            <div className="rounded-2xl border-2 bg-card p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-foreground">
                  Nhật ký nhắc hạn ({filteredLogs.length})
                </h2>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: "all" as const, label: "Tất cả" },
                      { id: "push" as const, label: "Push" },
                      { id: "email" as const, label: "Email" },
                      { id: "failed" as const, label: "Lỗi" },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setLogFilter(chip.id)}
                      className={cn(
                        "min-h-8 shrink-0 rounded-full border px-2.5 text-[11px] font-extrabold cursor-pointer",
                        logFilter === chip.id
                          ? "border-emerald-600 bg-emerald-500 text-white"
                          : "border-border bg-muted/40 text-muted-foreground"
                      )}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <p className="rounded-xl border border-dashed py-6 text-center text-xs font-semibold text-muted-foreground">
                  Chưa có nhật ký nào.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {filteredLogs.slice(0, 20).map((log) => {
                    const failed = log.status === "failed";
                    return (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-2 rounded-xl border bg-muted/20 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[10px] font-black uppercase",
                                log.channel === "email"
                                  ? "bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300"
                                  : "bg-pink-100 text-pink-700 dark:bg-pink-950/70 dark:text-pink-300"
                              )}
                            >
                              {log.channel}
                            </span>
                            <p className="truncate text-xs font-extrabold text-foreground">
                              {log.item_name}
                            </p>
                          </div>
                          <p className="truncate text-[11px] font-semibold text-muted-foreground">
                            {log.user_email}
                            {failed && log.error_detail
                              ? ` · ${log.error_detail}`
                              : ""}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <span
                            className={cn(
                              "inline-block rounded-full px-2 py-0.5 text-[10px] font-black",
                              failed
                                ? "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                            )}
                          >
                            {failed ? "Lỗi" : "Đã gửi"}
                          </span>
                          <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                            {formatShortVnTime(log.sent_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
