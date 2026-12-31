"use client";

import * as React from "react";
import {
  AlertCircle,
  Ban,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus, ItemType } from "@/types/database";
import {
  formatDisplayDate,
  formatVND,
  type RadarStatus,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemFormDialog } from "./item-form-dialog";
import { PayItemDialog } from "./pay-item-dialog";
import {
  BILLING_CYCLE_LABELS,
  ITEM_STATUS_LABELS,
  ITEM_TYPE_LABELS,
  type ItemsSummaryDTO,
  type ProfileDTO,
  type RecurringItemDTO,
} from "./types";
import { VietQRModal } from "./vietqr-modal";

function getRadarBadgeProps(status: RadarStatus, daysLeft: number) {
  if (status === "overdue") {
    return {
      label: `Quá hạn ${Math.abs(daysLeft)} ngày`,
      className:
        "bg-red-700 text-white hover:bg-red-700 border-transparent",
    };
  }
  if (status === "urgent") {
    return {
      label:
        daysLeft === 0
          ? "Đến hạn hôm nay"
          : `Còn ${daysLeft} ngày`,
      className:
        "bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900",
    };
  }
  if (status === "upcoming") {
    return {
      label: `Còn ${daysLeft} ngày`,
      className:
        "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
    };
  }
  return {
    label: `Còn ${daysLeft} ngày`,
    className:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  };
}

export function ItemsManager() {
  const [items, setItems] = React.useState<RecurringItemDTO[]>([]);
  const [summary, setSummary] = React.useState<ItemsSummaryDTO>({
    total_count: 0,
    active_count: 0,
    monthly_burn: 0,
    total_to_collect: 0,
  });
  const [profile, setProfile] = React.useState<ProfileDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(
    null
  );

  const [searchQuery, setSearchQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<ItemType | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<ItemStatus | "all">(
    "active"
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [selectedPreset, setSelectedPreset] =
    React.useState<StudentPreset | null>(null);

  const [payingItem, setPayingItem] = React.useState<RecurringItemDTO | null>(
    null
  );
  const [qrItem, setQrItem] = React.useState<RecurringItemDTO | null>(null);

  const fetchData = React.useCallback(async () => {
    setErrorMessage(null);
    try {
      const [itemsRes, profileRes] = await Promise.all([
        fetch("/api/items", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
      ]);

      const itemsJson = await itemsRes.json();
      if (!itemsRes.ok) {
        setErrorMessage(
          itemsJson.error || "Không thể tải danh sách khoản chi."
        );
        return;
      }

      setItems(itemsJson.items ?? []);
      if (itemsJson.summary) {
        setSummary(itemsJson.summary);
      }

      if (profileRes.ok) {
        const profileJson = await profileRes.json();
        if (profileJson.profile) {
          setProfile(profileJson.profile);
        }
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

  function showToast(message: string) {
    setFeedbackMessage(message);
    setTimeout(() => {
      setFeedbackMessage((curr) => (curr === message ? null : curr));
    }, 3500);
  }

  function openCreateDialog(preset?: StudentPreset) {
    setEditingItem(null);
    setSelectedPreset(preset ?? null);
    setFormOpen(true);
  }

  function openEditDialog(item: RecurringItemDTO) {
    setSelectedPreset(null);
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

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (typeFilter !== "all" && item.item_type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.payment_source?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, searchQuery, typeFilter, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Khoản chi</h1>
          <p className="text-sm text-muted-foreground">
            Quản lý tiền trọ, điện nước, gói chia nhóm và gói dùng thử.
          </p>
        </div>
        <Button onClick={() => openCreateDialog()} className="shrink-0">
          <Plus className="size-4" />
          <span className="hidden sm:inline">Thêm khoản chi</span>
          <span className="sm:hidden">Thêm</span>
        </Button>
      </div>

      {/* Thẻ tóm tắt */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card className="col-span-2 sm:col-span-1">
          <CardHeader className="pb-1.5">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Wallet className="size-3.5 text-primary" />
              Chi cố định tháng (phần bạn)
            </CardDescription>
            <CardTitle className="text-xl font-bold text-primary">
              {loading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                formatVND(summary.monthly_burn)
              )}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Users className="size-3.5 text-blue-600" />
              Cần thu lại từ nhóm
            </CardDescription>
            <CardTitle className="text-xl font-bold">
              {loading ? (
                <Skeleton className="h-7 w-24" />
              ) : (
                formatVND(summary.total_to_collect)
              )}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <CalendarClock className="size-3.5 text-amber-600" />
              Đang theo dõi
            </CardDescription>
            <CardTitle className="text-xl font-bold">
              {loading ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                `${summary.active_count} khoản`
              )}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Feedback / Error banners */}
      {feedbackMessage && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertDescription>{feedbackMessage}</AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {/* Bộ lọc & Tìm kiếm */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tìm tên khoản chi, danh mục, nguồn thanh toán (MoMo, Visa...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Lọc theo loại */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { value: "all", label: "Tất cả" },
                { value: "fixed_bill", label: "Hóa đơn cố định" },
                { value: "subscription", label: "Gói đăng ký" },
                { value: "trial", label: "Dùng thử" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.value}
                type="button"
                onClick={() => setTypeFilter(chip.value)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  typeFilter === chip.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Lọc theo trạng thái */}
          <div className="flex gap-1">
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
                  "rounded-md px-2 py-1 text-xs font-medium transition-colors",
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

      {/* Danh sách khoản chi */}
      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="border-dashed">
          <CardHeader className="text-center">
            <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-1">
              <Sparkles className="size-5" />
            </div>
            <CardTitle className="text-base">
              Chưa có khoản chi định kỳ nào
            </CardTitle>
            <CardDescription>
              Bắt đầu cực nhanh bằng 1 trong 7 mẫu sinh viên phổ biến bên dưới:
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap justify-center gap-2 pb-6">
            {STUDENT_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                variant="outline"
                size="sm"
                onClick={() => openCreateDialog(preset)}
              >
                <Plus className="size-3.5" />
                {preset.label}
              </Button>
            ))}
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Không tìm thấy khoản chi nào khớp với bộ lọc hiện tại.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredItems.map((item) => {
            const radarBadge = getRadarBadgeProps(
              item.radar_status,
              item.days_left
            );
            const isTrialUrgent =
              item.item_type === "trial" &&
              item.status === "active" &&
              item.days_left <= 2;

            return (
              <Card
                key={item.id}
                className={cn(
                  "flex flex-col justify-between transition-shadow hover:shadow-sm",
                  isTrialUrgent &&
                    "border-red-300 bg-red-50/30 dark:border-red-900 dark:bg-red-950/15",
                  item.status !== "active" && "opacity-75"
                )}
              >
                <CardContent className="p-4 space-y-3">
                  {/* Top row: Title + Urgency badge + Menu */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="truncate font-semibold text-base">
                          {item.name}
                        </h2>
                        {item.item_type === "trial" && (
                          <Badge className="bg-amber-500 text-white hover:bg-amber-500 text-[10px]">
                            Free Trial
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{item.category}</span>
                        <span>•</span>
                        <span>{ITEM_TYPE_LABELS[item.item_type]}</span>
                        {item.is_variable_amount && (
                          <Badge variant="outline" className="text-[10px] py-0">
                            Biến động
                          </Badge>
                        )}
                        {item.split_count > 1 && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] py-0 gap-1"
                          >
                            <Users className="size-2.5" />
                            Chia {item.split_count}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.status === "active" ? (
                        <Badge
                          variant="outline"
                          className={cn("text-[11px]", radarBadge.className)}
                        >
                          {radarBadge.label}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[11px]">
                          {ITEM_STATUS_LABELS[item.status]}
                        </Badge>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Tùy chọn khoản chi"
                            />
                          }
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => openEditDialog(item)}
                          >
                            <Pencil className="size-4" />
                            Chỉnh sửa
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              void handleUpdateStatus(
                                item,
                                item.status === "active" ? "paused" : "active"
                              )
                            }
                          >
                            {item.status === "active" ? (
                              <>
                                <PauseCircle className="size-4" />
                                Tạm dừng
                              </>
                            ) : (
                              <>
                                <PlayCircle className="size-4" />
                                Kích hoạt lại
                              </>
                            )}
                          </DropdownMenuItem>
                          {item.status !== "cancelled" && (
                            <DropdownMenuItem
                              onClick={() =>
                                void handleUpdateStatus(item, "cancelled")
                              }
                            >
                              <Ban className="size-4" />
                              Đánh dấu đã hủy
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => void handleDelete(item)}
                          >
                            <Trash2 className="size-4" />
                            Xóa khoản chi
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Amount & Due Date */}
                  <div className="flex items-end justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2.5">
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        {item.split_count > 1
                          ? "Phần của bạn"
                          : "Số tiền mỗi kỳ"}
                      </p>
                      <p className="text-lg font-bold tracking-tight">
                        {formatVND(item.my_share)}
                      </p>
                      {item.split_count > 1 && (
                        <p className="text-[11px] text-muted-foreground">
                          Tổng {formatVND(item.amount)} • Thu lại{" "}
                          <span className="font-medium text-foreground">
                            {formatVND(item.amount_to_collect)}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="text-right text-xs space-y-0.5">
                      <p className="font-medium">
                        Hạn: {formatDisplayDate(item.next_due_date)}
                      </p>
                      <p className="text-muted-foreground">
                        {item.billing_cycle === "custom_days" &&
                        item.custom_interval_days
                          ? `Mỗi ${item.custom_interval_days} ngày`
                          : BILLING_CYCLE_LABELS[item.billing_cycle]}
                      </p>
                      {item.payment_source && (
                        <p className="inline-flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
                          <CreditCard className="size-3" />
                          {item.payment_source}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => setPayingItem(item)}
                      disabled={item.status !== "active"}
                    >
                      <CheckCircle2 className="size-3.5" />
                      Đã đóng
                    </Button>

                    {item.split_count > 1 && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        onClick={() => setQrItem(item)}
                      >
                        <QrCode className="size-3.5" />
                        Thu tiền QR
                      </Button>
                    )}

                    {item.item_type === "trial" && item.cancel_url && (
                      <a
                        href={item.cancel_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          size: "sm",
                          variant: "destructive",
                        })}
                      >
                        <ExternalLink className="size-3.5" />
                        Hủy ngay
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Nút + nổi cho mobile */}
      <button
        type="button"
        onClick={() => openCreateDialog()}
        aria-label="Thêm khoản chi mới"
        className="fixed right-4 bottom-20 z-30 flex size-13 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95 md:hidden"
      >
        <Plus className="size-6" />
      </button>

      {/* Dialog thêm/sửa khoản chi với Student Presets */}
      <ItemFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        initialPreset={selectedPreset}
        onSaved={() => {
          showToast(
            editingItem
              ? "Đã cập nhật khoản chi thành công."
              : "Đã thêm khoản chi mới thành công."
          );
          void fetchData();
        }}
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

      {/* Modal Thu tiền VietQR */}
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
