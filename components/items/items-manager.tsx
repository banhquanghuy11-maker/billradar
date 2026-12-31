"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Plus,
  Search,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus, ItemType } from "@/types/database";
import {
  calculateAmountToCollect,
  calculateTotalMonthlyBurn,
  formatVND,
} from "@/src/lib/billing-date";
import type { GroupContributionDTO, GroupDTO } from "@/src/lib/groups";
import { TingViEmptyIllustration } from "@/components/brand/tingvi-illustrations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getGroupIdFromSpace,
  makeGroupSpaceFilter,
  matchesSpaceFilter,
  SpaceTabs,
  type SpaceFilter,
} from "@/components/shared/space-tabs";
import { BillCardListSkeleton } from "@/components/shared/tingvi-skeletons";
import { BillCard } from "./bill-card";
import { ItemDetailDialog } from "./item-detail-dialog";
import { ItemFormDialog } from "./item-form-dialog";
import { PayItemDialog } from "./pay-item-dialog";
import type { ProfileDTO, RecurringItemDTO } from "./types";
import { VietQRModal } from "./vietqr-modal";

export function ItemsManager() {
  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [groups, setGroups] = React.useState<GroupDTO[]>([]);
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(
    null
  );
  const [togglingItemId, setTogglingItemId] = React.useState<string | null>(
    null
  );

  const [spaceFilter, setSpaceFilter] = React.useState<SpaceFilter>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<ItemType | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<ItemStatus | "all">(
    "active"
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [detailItemId, setDetailItemId] = React.useState<string | null>(null);
  const [payingItem, setPayingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [qrItem, setQrItem] = React.useState<RecurringItemDTO | null>(null);

  const fetchData = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const [itemsRes, profileRes, groupsRes] = await Promise.all([
        fetch("/api/items", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
        fetch("/api/groups", { cache: "no-store" }),
      ]);

      const itemsJson = await itemsRes.json();
      if (!itemsRes.ok) {
        setErrorMessage(
          itemsJson.error || "Không thể tải danh sách khoản chi."
        );
        return;
      }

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
      setErrorMessage("Lỗi kết nối máy chủ khi tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchData();
  }, [fetchData]);

  React.useEffect(() => {
    const handleRefresh = () => {
      void fetchData();
    };
    window.addEventListener("tingvi:data-updated", handleRefresh);
    return () =>
      window.removeEventListener("tingvi:data-updated", handleRefresh);
  }, [fetchData]);

  // Hỗ trợ shortcut PWA Android "/items?action=add" mở thẳng form thêm khoản chi
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "add") {
      setEditingItem(null);
      setFormOpen(true);
      params.delete("action");
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }
  }, []);

  function showToast(message: string) {
    setFeedbackMessage(message);
    setTimeout(() => {
      setFeedbackMessage((curr) => (curr === message ? null : curr));
    }, 3500);
  }

  function openCreateDialog() {
    setEditingItem(null);
    setFormOpen(true);
  }

  function openEditDialog(item: RecurringItemDTO) {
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
      if (res.ok) {
        const msg =
          nextStatus === "active"
            ? `Đã kích hoạt lại "${item.name}".`
            : nextStatus === "cancelled"
              ? `Đã đánh dấu "${item.name}" là Đã hủy.`
              : `Đã tạm dừng "${item.name}".`;
        showToast(msg);
        await fetchData();
      }
    } catch {
      setErrorMessage("Không thể cập nhật trạng thái khoản chi.");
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
        await fetchData();
      } else {
        const data = await res.json();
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

  const statusMatchedItems = React.useMemo(
    () =>
      items.filter(
        (item) => statusFilter === "all" || item.status === statusFilter
      ),
    [items, statusFilter]
  );

  const spaceCounts = React.useMemo(() => {
    const counts: Record<string, number> = {
      all: statusMatchedItems.length,
      personal: statusMatchedItems.filter((i) => !i.group_id).length,
    };
    for (const g of groups) {
      counts[makeGroupSpaceFilter(g.id)] = statusMatchedItems.filter(
        (i) => i.group_id === g.id
      ).length;
    }
    return counts;
  }, [statusMatchedItems, groups]);

  const selectedGroupId = getGroupIdFromSpace(spaceFilter);
  const detailItem = React.useMemo(
    () => items.find((i) => i.id === detailItemId) ?? null,
    [items, detailItemId]
  );

  const scopedSummary = React.useMemo(() => {
    const activeScoped = items.filter(
      (item) => item.status === "active" && matchesSpaceFilter(item, spaceFilter)
    );

    const monthlyBurn = calculateTotalMonthlyBurn(
      activeScoped.map((item) => ({
        amount: item.amount,
        split_count: item.split_count,
        billing_cycle: item.billing_cycle,
        custom_interval_days: item.custom_interval_days,
        item_type: item.item_type,
        status: item.status,
      }))
    );

    const totalToCollect = activeScoped
      .filter((item) => item.split_count > 1)
      .reduce(
        (sum, item) =>
          sum + calculateAmountToCollect(item.amount, item.split_count),
        0
      );

    const budgetLimit = profile?.monthly_budget_limit ?? 5_000_000;
    const budgetPercent =
      budgetLimit > 0
        ? Math.round((monthlyBurn / budgetLimit) * 1000) / 10
        : monthlyBurn > 0
          ? 100
          : 0;

    return {
      monthlyBurn,
      totalToCollect,
      activeCount: activeScoped.length,
      budgetLimit,
      budgetPercent,
    };
  }, [items, profile, spaceFilter]);

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!matchesSpaceFilter(item, spaceFilter)) return false;
      if (typeFilter !== "all" && item.item_type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.group_name?.toLowerCase().includes(q) ?? false) ||
        (item.payment_source?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, searchQuery, spaceFilter, typeFilter, statusFilter]);

  const barColor =
    scopedSummary.budgetPercent > 100
      ? "bg-rose-500"
      : scopedSummary.budgetPercent >= 75
        ? "bg-amber-500"
        : "bg-emerald-500";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Khoản chi</h1>
          <p className="text-xs sm:text-sm font-semibold text-muted-foreground">
            Quản lý toàn bộ khoản cố định, chia nhóm và gói dùng thử.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/calendar?tab=history"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "shrink-0",
            })}
            title="Xem biểu đồ chi tiêu 6 tháng & tải bảng Excel"
          >
            <BarChart3 className="size-4 text-pink-500" />
            <span className="hidden sm:inline">Thống kê &amp; Excel</span>
          </Link>
          <Button onClick={openCreateDialog} className="shrink-0">
            <Plus className="size-4" />
            <span className="hidden sm:inline">Thêm khoản chi</span>
            <span className="sm:hidden">Thêm</span>
          </Button>
        </div>
      </div>

      {/* Thanh chuyển đổi không gian: Tất cả / Cá nhân / Các nhóm chung / + Nhóm */}
      <SpaceTabs
        value={spaceFilter}
        onChange={setSpaceFilter}
        groups={groups}
        counts={spaceCounts}
      />

      {/* Dải tóm tắt siêu gọn theo không gian đang chọn */}
      <Card className="border-emerald-200/80 bg-gradient-to-r from-emerald-50/60 via-white to-pink-50/40 dark:border-emerald-900/60 dark:from-emerald-950/20 dark:via-card dark:to-pink-950/10">
        <CardContent className="p-4 space-y-2.5">
          {loading ? (
            <Skeleton className="h-12 w-full rounded-xl" />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Wallet className="size-4.5 text-emerald-500 shrink-0" />
                  <span className="text-xs font-bold text-muted-foreground">
                    Phần bạn/tháng:
                  </span>
                  <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                    {formatVND(scopedSummary.monthlyBurn)}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground tabular-nums whitespace-nowrap">
                    ({scopedSummary.budgetPercent}%)
                  </span>
                </div>

                {scopedSummary.totalToCollect > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2.5 py-1 text-xs font-extrabold text-pink-700 tabular-nums whitespace-nowrap dark:bg-pink-950/60 dark:text-pink-300">
                    <Users className="size-3.5" />
                    Thu lại từ nhóm: {formatVND(scopedSummary.totalToCollect)}
                  </span>
                )}
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    barColor
                  )}
                  style={{
                    width: `${Math.min(100, Math.max(0, scopedSummary.budgetPercent))}%`,
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {feedbackMessage && (
        <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertDescription className="font-bold">
            {feedbackMessage}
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

      {/* Bộ lọc & Tìm kiếm */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tìm tên khoản chi, danh mục, nguồn tiền..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
            {(
              [
                { value: "all", label: "Tất cả" },
                { value: "fixed_bill", label: "Hóa đơn" },
                { value: "subscription", label: "Gói đăng ký" },
                { value: "trial", label: "Dùng thử" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.value}
                type="button"
                onClick={() => setTypeFilter(chip.value)}
                className={cn(
                  "min-h-9 shrink-0 rounded-full border-2 px-3.5 py-1 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer",
                  typeFilter === chip.value
                    ? "border-emerald-600 bg-emerald-500 text-white"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1 rounded-xl border-2 bg-white p-0.5 dark:bg-card">
            {(
              [
                { value: "active", label: "Hoạt động" },
                { value: "paused", label: "Tạm dừng" },
                { value: "all", label: "Tất cả" },
              ] as const
            ).map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setStatusFilter(st.value)}
                className={cn(
                  "min-h-9 rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer",
                  statusFilter === st.value
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Danh sách thẻ 3 lớp siêu gọn */}
      {loading ? (
        <BillCardListSkeleton count={4} />
      ) : items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <TingViEmptyIllustration variant="all" className="h-28 w-40" />
            <div className="space-y-1">
              <h2 className="text-base font-black">
                Chưa có khoản chi định kỳ nào
              </h2>
              <p className="text-xs font-medium text-muted-foreground max-w-xs mx-auto">
                Thêm khoản chi đầu tiên chỉ trong 5 giây để TingVí bắt đầu canh lịch cho bạn!
              </p>
            </div>
            <Button size="lg" onClick={openCreateDialog} className="mt-1">
              <Plus className="size-4" />
              Thêm khoản đầu tiên
            </Button>
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <TingViEmptyIllustration
              variant={selectedGroupId ? "group" : "all"}
              className="h-24 w-36"
            />
            <p className="text-sm font-extrabold text-foreground">
              {selectedGroupId && !searchQuery
                ? "Nhóm này chưa có khoản chi nào!"
                : "Không tìm thấy khoản chi nào khớp bộ lọc."}
            </p>
            {selectedGroupId && !searchQuery && (
              <Button variant="accent" size="sm" onClick={openCreateDialog}>
                <Plus className="size-3.5" />
                Thêm khoản đầu tiên
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <BillCard
              key={item.id}
              item={item}
              togglingContribution={togglingItemId === item.id}
              onOpenDetail={(target) => setDetailItemId(target.id)}
              onPay={setPayingItem}
              onToggleContribution={(target) =>
                void handleToggleContribution(target)
              }
              onOpenQR={setQrItem}
              onEdit={openEditDialog}
              onUpdateStatus={(target, status) =>
                void handleUpdateStatus(target, status)
              }
              onDelete={(target) => void handleDelete(target)}
            />
          ))}
        </div>
      )}

      {/* Nút + nổi 3D cho mobile (tự tránh safe-area-inset-bottom) */}
      <button
        type="button"
        onClick={openCreateDialog}
        aria-label="Thêm khoản chi mới"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-30 flex size-13 items-center justify-center rounded-2xl border-2 border-emerald-600 border-b-4 border-b-emerald-700 bg-emerald-500 text-white shadow-md transition-all active:scale-[0.97] active:translate-y-0.5 active:border-b-2 md:hidden cursor-pointer"
      >
        <Plus className="size-6 stroke-[2.75]" />
      </button>

      {/* Dialog thêm/sửa 5 giây */}
      <ItemFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        groups={groups}
        defaultGroupId={selectedGroupId}
        onSaved={() => {
          showToast(
            editingItem
              ? "Đã cập nhật khoản chi thành công."
              : "Đã thêm khoản chi mới thành công."
          );
          void fetchData();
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
        onEdit={openEditDialog}
        onUpdateStatus={(target, status) =>
          void handleUpdateStatus(target, status)
        }
        onDelete={(target) => void handleDelete(target)}
        onToast={showToast}
      />

      {/* Dialog xác nhận đã đóng tiền */}
      <PayItemDialog
        item={payingItem}
        open={Boolean(payingItem)}
        onOpenChange={(open) => {
          if (!open) setPayingItem(null);
        }}
        onPaid={() => {
          showToast("Đã ghi nhận thanh toán và cập nhật kỳ tiếp theo!");
          void fetchData();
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
        onProfileUpdated={(updatedProfile) => {
          setProfile(updatedProfile);
          showToast("Đã lưu tài khoản ngân hàng VietQR!");
        }}
      />
    </div>
  );
}
