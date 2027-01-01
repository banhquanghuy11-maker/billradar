"use client";

import * as React from "react";
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Search,
  Tag,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { formatVND } from "@/src/lib/billing-date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  formatAdminShortTime,
  formatPlanShortBadge,
  type AdminProOrderRow,
} from "./admin-types";

type OrderFilter = "pending" | "approved" | "rejected" | "all";

interface AdminOrdersTabProps {
  orders: AdminProOrderRow[];
  busyOrderId: string | null;
  onApproveOrder: (order: AdminProOrderRow) => Promise<void>;
  onRejectOrder: (order: AdminProOrderRow) => Promise<void>;
}

export function AdminOrdersTab({
  orders,
  busyOrderId,
  onApproveOrder,
  onRejectOrder,
}: AdminOrdersTabProps) {
  const [filter, setFilter] = React.useState<OrderFilter>("pending");
  const [query, setQuery] = React.useState("");
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const counts = React.useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const o of orders) {
      if (o.status === "approved") approved += 1;
      else if (o.status === "rejected") rejected += 1;
      else pending += 1;
    }
    return { pending, approved, rejected, all: orders.length };
  }, [orders]);

  const filteredOrders = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (
        filter === "pending" &&
        o.status !== "pending" &&
        o.status !== "confirmed_by_user"
      ) {
        return false;
      }
      if (filter === "approved" && o.status !== "approved") return false;
      if (filter === "rejected" && o.status !== "rejected") return false;

      if (q) {
        const hay =
          `${o.user_name ?? ""} ${o.user_email} ${o.transfer_code} ${o.voucher_code ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, filter, query]);

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 1500);
    } catch {
      // Bỏ qua
    }
  }

  const filterChips: Array<{ id: OrderFilter; label: string; count: number }> = [
    { id: "pending", label: "Chờ duyệt", count: counts.pending },
    { id: "approved", label: "Đã duyệt", count: counts.approved },
    { id: "rejected", label: "Đã từ chối", count: counts.rejected },
    { id: "all", label: "Tất cả", count: counts.all },
  ];

  return (
    <div className="space-y-3.5">
      {/* Bộ lọc trạng thái + Ô tìm kiếm */}
      <div className="space-y-2.5">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {filterChips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-b-3 px-3 text-xs font-black whitespace-nowrap transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                  active
                    ? chip.id === "pending"
                      ? "border-rose-600 border-b-rose-700 bg-rose-500 text-white"
                      : "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                    : "border-border border-b-[#DCD3C4] bg-card text-muted-foreground hover:text-foreground dark:border-b-[#151A24]"
                )}
              >
                <span>{chip.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums leading-none",
                    active ? "bg-white/25 text-white" : "bg-muted text-foreground"
                  )}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo email, tên khách, mã chuyển khoản..."
            className="pl-10"
          />
        </div>
      </div>

      {/* Danh sách đơn Pro */}
      {filteredOrders.length === 0 ? (
        <Card className="border-2 border-dashed">
          <CardContent className="py-10 text-center text-xs font-bold text-muted-foreground">
            Không có đơn Pro nào trong mục này.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredOrders.map((order) => {
            const isPending =
              order.status === "pending" || order.status === "confirmed_by_user";
            const userMarkedPaid =
              Boolean(order.user_marked_paid_at) ||
              order.status === "confirmed_by_user";
            const busy = busyOrderId === order.id;

            return (
              <Card
                key={order.id}
                className={cn(
                  "overflow-hidden",
                  isPending &&
                    userMarkedPaid &&
                    "border-rose-300 dark:border-rose-800/80"
                )}
              >
                <CardContent className="space-y-3 p-3.5 sm:p-4">
                  {/* Hàng trên: Khách + Nhãn gói + Số tiền */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-black text-foreground">
                          {order.user_name || order.user_email}
                        </p>
                        <Badge className="rounded-full bg-[#FEF3C7] text-amber-900 hover:bg-[#FEF3C7] text-[10px] font-black dark:bg-amber-950/70 dark:text-amber-200">
                          {formatPlanShortBadge(order)}
                        </Badge>
                        {order.voucher_code && (
                          <Badge
                            variant="outline"
                            className="rounded-full border-emerald-300 bg-[#E8FBF3] text-emerald-800 text-[10px] font-black gap-0.5 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                          >
                            <Tag className="size-2.5" />
                            {order.voucher_code}
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs font-semibold text-muted-foreground">
                        {order.user_email} · {formatAdminShortTime(order.created_at)}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                        {formatVND(order.amount)}
                      </p>
                      {order.status === "approved" && (
                        <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400">
                          ✓ Đã duyệt
                        </span>
                      )}
                      {order.status === "rejected" && (
                        <span className="text-[10px] font-black text-rose-500">
                          ✕ Đã từ chối
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Hàng giữa: Mã CK + Huy hiệu Đã báo chuyển khoản */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode(order.transfer_code)}
                      className="inline-flex items-center gap-1 rounded-xl border-2 border-border bg-muted/50 px-2.5 py-1 font-mono text-xs font-black tracking-wider text-foreground active:scale-95 cursor-pointer"
                    >
                      {copiedCode === order.transfer_code ? (
                        <Check className="size-3 text-emerald-500" />
                      ) : (
                        <Copy className="size-3 text-muted-foreground" />
                      )}
                      <span>{order.transfer_code}</span>
                    </button>

                    {isPending && userMarkedPaid && (
                      <span className="inline-flex items-center gap-1 rounded-full border-2 border-rose-300 bg-[#FFE4EC] px-2.5 py-0.5 text-[11px] font-black text-rose-700 animate-pulse dark:border-rose-700 dark:bg-rose-950/70 dark:text-rose-200">
                        <BellRing className="size-3" />
                        🔔 Đã báo chuyển khoản
                      </span>
                    )}

                    {order.admin_note && (
                      <span className="truncate text-[11px] font-bold text-muted-foreground">
                        Ghi chú: {order.admin_note}
                      </span>
                    )}
                  </div>

                  {/* 2 nút hành động to rõ 1 chạm cho đơn đang chờ */}
                  {isPending && (
                    <div className="grid grid-cols-2 gap-2 border-t border-border/70 pt-3">
                      <Button
                        type="button"
                        size="default"
                        disabled={busy}
                        onClick={() => void onApproveOrder(order)}
                        className="w-full"
                      >
                        {busy ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="size-4" />
                        )}
                        ✅ Duyệt đơn
                      </Button>

                      <Button
                        type="button"
                        size="default"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          const ok = window.confirm(
                            `Xác nhận từ chối đơn ${order.transfer_code} của ${order.user_email}?`
                          );
                          if (ok) void onRejectOrder(order);
                        }}
                        className="w-full text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <XCircle className="size-4" />
                        ❌ Từ chối
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
