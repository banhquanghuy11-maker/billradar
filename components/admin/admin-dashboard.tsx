"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  Gauge,
  Gift,
  LayoutDashboard,
  Megaphone,
  RefreshCw,
  Tag,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { ThemeQuickToggle } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminAnnouncementsSystemTab } from "./admin-announcements-system-tab";
import { AdminOrdersTab } from "./admin-orders-tab";
import { AdminOverviewTab } from "./admin-overview-tab";
import {
  type AdminAnnouncementRow,
  type AdminOverviewDTO,
  type AdminProOrderRow,
  type AdminUserRow,
} from "./admin-types";
import { AdminUsersTab } from "./admin-users-tab";
import {
  AdminVouchersCard,
  type AdminVoucherRow,
} from "./admin-vouchers-card";
import { PayoutsPanel } from "./payouts-panel";
import { RewardBudgetPanel } from "./reward-budget-panel";

type AdminTabKey =
  | "overview"
  | "orders"
  | "payouts"
  | "budget"
  | "users"
  | "vouchers"
  | "system";

export function AdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [data, setData] = React.useState<AdminOverviewDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<AdminTabKey>("overview");
  const [busyOrderId, setBusyOrderId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = React.useCallback(
    (type: "success" | "error", text: string) => {
      setNotice({ type, text });
      window.setTimeout(() => {
        setNotice((prev) => (prev?.text === text ? null : prev));
      }, 3600);
    },
    []
  );

  const fetchOverview = React.useCallback(async (isRefresh = false) => {
    setErrorMessage(null);
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(json.error || "Không thể tải dữ liệu Quản trị.");
        return;
      }
      setData(json as AdminOverviewDTO);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải Trung tâm Quản trị.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchOverview(false);
  }, [fetchOverview]);

  async function handleApproveOrder(order: AdminProOrderRow) {
    setBusyOrderId(order.id);
    try {
      const res = await fetch(`/api/admin/pro-orders/${order.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote: "Duyệt từ Admin Command Center" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice("error", json.error || "Không thể duyệt đơn này.");
        return;
      }
      showNotice(
        "success",
        json.message || `Đã duyệt đơn ${order.transfer_code} thành công!`
      );
      await fetchOverview(true);
    } catch {
      showNotice("error", "Lỗi kết nối khi duyệt đơn.");
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleRejectOrder(order: AdminProOrderRow) {
    setBusyOrderId(order.id);
    try {
      const res = await fetch(`/api/admin/pro-orders/${order.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote: "Từ chối từ Admin Command Center" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice("error", json.error || "Không thể từ chối đơn này.");
        return;
      }
      showNotice("success", `Đã từ chối đơn ${order.transfer_code}.`);
      await fetchOverview(true);
    } catch {
      showNotice("error", "Lỗi kết nối khi từ chối đơn.");
    } finally {
      setBusyOrderId(null);
    }
  }

  function handleUserUpdated(userId: string, patch: Partial<AdminUserRow>) {
    setData((prev) => {
      if (!prev) return prev;
      const nextUsers = prev.users.map((u) =>
        u.id === userId ? { ...u, ...patch } : u
      );
      const proMembersCount = nextUsers.filter((u) => u.is_pro).length;
      return {
        ...prev,
        users: nextUsers,
        kpis: { ...prev.kpis, pro_members_count: proMembersCount },
      };
    });
  }

  function handleVouchersChanged(next: AdminVoucherRow[]) {
    setData((prev) => (prev ? { ...prev, pro_vouchers: next } : prev));
  }

  function handleAnnouncementsChanged(next: AdminAnnouncementRow[]) {
    setData((prev) => (prev ? { ...prev, announcements: next } : prev));
  }

  const pendingOrdersCount = data?.kpis.pro_pending_orders_count ?? 0;
  const pendingPayoutsCount = data?.kpis.pending_payouts_count ?? 0;

  const tabs: Array<{
    id: AdminTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
    {
      id: "orders",
      label: "Đơn Pro",
      icon: Crown,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
    },
    {
      id: "payouts",
      label: "Trả thưởng",
      icon: Gift,
      badge: pendingPayoutsCount > 0 ? pendingPayoutsCount : undefined,
    },
    { id: "budget", label: "Quỹ thưởng", icon: Gauge },
    { id: "users", label: "Người dùng", icon: Users },
    { id: "vouchers", label: "Mã ưu đãi", icon: Tag },
    { id: "system", label: "Thông báo & Hệ thống", icon: Megaphone },
  ];

  return (
    <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-background pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      {/* Thanh trên cùng cố định siêu gọn */}
      <header className="sticky top-0 z-30 border-b-2 border-border bg-background/95 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3.5 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1 rounded-2xl border-2 border-border bg-card px-2.5 text-xs font-extrabold text-foreground hover:bg-muted active:scale-95 shrink-0"
            >
              <ArrowLeft className="size-3.5" />
              <span className="hidden xs:inline sm:inline">Về TingVí</span>
            </Link>

            <div className="flex items-center gap-2 min-w-0">
              <TingViMascot variant="happy" className="size-8 shrink-0" />
              <div className="min-w-0">
                <h1 className="truncate text-sm sm:text-base font-black text-foreground">
                  Trung tâm Quản trị
                </h1>
                <p className="hidden sm:block truncate text-[10px] font-bold text-muted-foreground">
                  {adminEmail}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={refreshing}
              onClick={() => void fetchOverview(true)}
            >
              <RefreshCw
                className={cn("size-3.5", refreshing && "animate-spin")}
              />
              <span className="hidden sm:inline">Làm mới</span>
            </Button>
            <ThemeQuickToggle />
          </div>
        </div>

        {/* Thanh 5 tab điều hướng riêng trượt mượt trên Mobile */}
        <div className="mx-auto max-w-6xl px-3.5 pb-2.5 sm:px-6">
          <nav
            role="tablist"
            aria-label="Khu vực Quản trị TingVí"
            className="flex gap-1.5 overflow-x-auto no-scrollbar"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-b-4 px-3 text-xs font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-[3px] cursor-pointer",
                    active
                      ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                      : "border-border border-b-[#DCD3C4] bg-card text-muted-foreground hover:text-foreground dark:border-b-[#151A24]"
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums",
                        active
                          ? "bg-white/25 text-white"
                          : "bg-rose-500 text-white animate-pulse"
                      )}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Nội dung chính */}
      <main className="mx-auto max-w-6xl space-y-4 px-3.5 pt-4 sm:px-6">
        {notice && (
          <Alert
            variant={notice.type === "error" ? "destructive" : "default"}
            className={cn(
              "rounded-2xl border-2",
              notice.type === "success" &&
                "border-emerald-200 bg-[#E8FBF3] text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
            )}
          >
            {notice.type === "success" ? (
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="size-4" />
            )}
            <AlertDescription className="text-xs font-extrabold">
              {notice.text}
            </AlertDescription>
          </Alert>
        )}

        {errorMessage && (
          <Alert variant="destructive" className="rounded-2xl border-2">
            <AlertCircle className="size-4" />
            <AlertDescription className="text-xs font-bold">
              {errorMessage}
            </AlertDescription>
          </Alert>
        )}

        {loading || !data ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-3xl" />
              ))}
            </div>
            <Skeleton className="h-56 w-full rounded-3xl" />
          </div>
        ) : (
          <>
            {activeTab === "overview" && (
              <AdminOverviewTab
                data={data}
                busyOrderId={busyOrderId}
                onApproveOrder={handleApproveOrder}
                onRejectOrder={handleRejectOrder}
                onJumpToOrders={() => setActiveTab("orders")}
              />
            )}

            {activeTab === "orders" && (
              <AdminOrdersTab
                orders={data.pro_orders}
                busyOrderId={busyOrderId}
                onApproveOrder={handleApproveOrder}
                onRejectOrder={handleRejectOrder}
              />
            )}

            {activeTab === "payouts" && (
              <PayoutsPanel
                onNotice={showNotice}
                onPendingCountChange={(count) =>
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          kpis: { ...prev.kpis, pending_payouts_count: count },
                        }
                      : prev
                  )
                }
              />
            )}

            {activeTab === "budget" && (
              <RewardBudgetPanel users={data.users} onNotice={showNotice} />
            )}

            {activeTab === "users" && (
              <AdminUsersTab
                users={data.users}
                onUserUpdated={handleUserUpdated}
                onNotice={showNotice}
              />
            )}

            {activeTab === "vouchers" && (
              <AdminVouchersCard
                vouchers={data.pro_vouchers ?? []}
                onVouchersChanged={handleVouchersChanged}
                onNotice={showNotice}
              />
            )}

            {activeTab === "system" && (
              <AdminAnnouncementsSystemTab
                data={data}
                onAnnouncementsChanged={handleAnnouncementsChanged}
                onRefreshAll={() => fetchOverview(true)}
                onNotice={showNotice}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
