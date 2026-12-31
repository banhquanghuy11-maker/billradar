"use client";

import * as React from "react";
import {
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  History,
  PauseCircle,
  Pencil,
  PlayCircle,
  QrCode,
  Repeat,
  Trash2,
  Users,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import { AddToCalendarMenu } from "@/components/calendar/add-to-calendar-menu";
import {
  GroupIconGlyph,
  GroupMemberAvatar,
} from "@/components/groups/group-icon";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BILLING_CYCLE_LABELS,
  ITEM_STATUS_LABELS,
  ITEM_TYPE_LABELS,
  type RecurringItemDTO,
} from "./types";

interface PaymentLogDTO {
  id: string;
  paid_amount: number;
  my_share_amount: number;
  currency: string;
  due_date_snapshot: string;
  paid_at: string;
  note: string | null;
}

interface ItemDetailDialogProps {
  item: RecurringItemDTO | null;
  open: boolean;
  reminderHour?: number;
  onOpenChange: (open: boolean) => void;
  onPay: (item: RecurringItemDTO) => void;
  onToggleContribution?: (item: RecurringItemDTO) => void;
  onOpenQR: (item: RecurringItemDTO) => void;
  onEdit: (item: RecurringItemDTO) => void;
  onUpdateStatus: (item: RecurringItemDTO, nextStatus: ItemStatus) => void;
  onDelete: (item: RecurringItemDTO) => void;
  onToast?: (msg: string) => void;
}

function formatPaidTimestamp(iso: string): string {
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

export function ItemDetailDialog({
  item,
  open,
  reminderHour = 8,
  onOpenChange,
  onPay,
  onToggleContribution,
  onOpenQR,
  onEdit,
  onUpdateStatus,
  onDelete,
  onToast,
}: ItemDetailDialogProps) {
  const [logs, setLogs] = React.useState<PaymentLogDTO[]>([]);
  const [loadingLogs, setLoadingLogs] = React.useState(false);

  React.useEffect(() => {
    if (!open || !item) return;

    let active = true;
    setLoadingLogs(true);
    fetch(`/api/items/${item.id}/logs`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active) setLogs(data.logs ?? []);
      })
      .catch(() => {
        if (active) setLogs([]);
      })
      .finally(() => {
        if (active) setLoadingLogs(false);
      });

    return () => {
      active = false;
    };
  }, [open, item]);

  if (!item) return null;

  const visual = resolveServiceVisual({
    name: item.name,
    category: item.category,
    item_type: item.item_type,
  });
  const ServiceIcon = visual.icon;
  const isSplit = item.split_count > 1;
  const isGroupItem = Boolean(item.group_id);
  const isTrial = item.item_type === "trial";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex size-12 shrink-0 items-center justify-center rounded-2xl shadow-sm",
                  visual.bgClass
                )}
              >
                <ServiceIcon className="size-6" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg font-black truncate">
                  {item.name}
                </DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  <span>{item.category}</span>
                  <span>•</span>
                  <span>{ITEM_TYPE_LABELS[item.item_type]}</span>
                  {isGroupItem && item.group_name && (
                    <Badge className="rounded-full bg-pink-100 text-pink-700 border border-pink-200 hover:bg-pink-100 text-[10px] font-extrabold gap-1 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800">
                      <GroupIconGlyph icon={item.group_icon} className="size-2.5" />
                      {item.group_name}
                    </Badge>
                  )}
                  <Badge variant="secondary" className="rounded-full text-[10px]">
                    {ITEM_STATUS_LABELS[item.status]}
                  </Badge>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 pb-4 md:px-6">
          {/* Tóm tắt số tiền */}
          <div className="rounded-2xl border-2 bg-muted/35 p-3.5 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-muted-foreground">
                {isSplit
                  ? `Phần của bạn (chia ${item.split_count} người)`
                  : "Số tiền mỗi kỳ"}
              </span>
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                {formatVND(item.my_share)}
              </span>
            </div>
            {isSplit && (
              <div className="flex items-center justify-between text-xs font-bold border-t pt-2">
                <span className="text-muted-foreground tabular-nums whitespace-nowrap">
                  Tổng: {formatVND(item.amount)}
                </span>
                <span className="inline-flex items-center gap-1 text-pink-600 dark:text-pink-400 tabular-nums whitespace-nowrap">
                  <Users className="size-3.5" />
                  Thu lại {formatVND(item.amount_to_collect)}
                </span>
              </div>
            )}
          </div>

        {/* Chi tiết chu kỳ & nguồn tiền */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border bg-card p-2.5 space-y-0.5">
            <p className="flex items-center gap-1 text-muted-foreground font-semibold">
              <CalendarDays className="size-3.5 text-primary" />
              Hạn tiếp theo
            </p>
            <p className="font-extrabold text-sm">
              {formatDisplayDate(item.next_due_date)}
            </p>
          </div>

          <div className="rounded-xl border bg-card p-2.5 space-y-0.5">
            <p className="flex items-center gap-1 text-muted-foreground font-semibold">
              <Repeat className="size-3.5 text-primary" />
              Chu kỳ
            </p>
            <p className="font-extrabold text-sm">
              {item.billing_cycle === "custom_days" && item.custom_interval_days
                ? `Mỗi ${item.custom_interval_days} ngày`
                : BILLING_CYCLE_LABELS[item.billing_cycle]}
            </p>
          </div>

          <div className="rounded-xl border bg-card p-2.5 space-y-0.5">
            <p className="flex items-center gap-1 text-muted-foreground font-semibold">
              <CreditCard className="size-3.5 text-primary" />
              Nguồn thanh toán
            </p>
            <p className="font-extrabold text-sm truncate">
              {item.payment_source || "Chưa thiết lập"}
            </p>
          </div>

          <div className="rounded-xl border bg-card p-2.5 space-y-0.5">
            <p className="text-muted-foreground font-semibold">Nhắc trước</p>
            <p className="font-extrabold text-sm">
              {item.remind_before_days} ngày (Ngày neo: {item.anchor_day})
            </p>
          </div>
        </div>

        {item.notes && (
          <div className="rounded-xl border bg-muted/25 px-3 py-2 text-xs font-medium text-muted-foreground">
            <strong className="text-foreground">Ghi chú:</strong> {item.notes}
          </div>
        )}

        {/* Tiến độ tự tích của từng thành viên trong Nhóm chung */}
        {isGroupItem && (
          <div className="rounded-2xl border-2 border-pink-200/80 bg-pink-50/40 p-3.5 space-y-2.5 dark:border-pink-900/60 dark:bg-pink-950/20">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Users className="size-3.5 text-pink-500" />
                Thành viên đã đóng kỳ {formatDisplayDate(item.next_due_date)}
              </span>
              <span className="text-pink-600 dark:text-pink-400 tabular-nums">
                {item.group_contributions.length}/
                {Math.max(1, item.group_member_count || item.split_count)}
              </span>
            </div>

            {item.group_contributions.length === 0 ? (
              <p className="text-xs font-semibold text-muted-foreground">
                Chưa có thành viên nào tích &ldquo;Tôi đã đóng&rdquo; trong kỳ này.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {item.group_contributions.map((c) => (
                  <span
                    key={c.user_id}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-card py-0.5 pr-2.5 pl-1 text-[11px] font-extrabold text-foreground"
                  >
                    <GroupMemberAvatar
                      userId={c.user_id}
                      fullName={c.full_name}
                      avatarUrl={c.avatar_url}
                      size="xs"
                      className="size-5 text-[9px]"
                    />
                    <span>{c.full_name}</span>
                    <Check className="size-3 text-emerald-500" />
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Thao tác quản lý phụ */}
        <div className="flex flex-wrap gap-2">
          <AddToCalendarMenu
            item={item}
            reminderHour={reminderHour}
            size="xs"
            onToast={onToast}
          />
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              onOpenChange(false);
              onEdit(item);
            }}
          >
            <Pencil className="size-3.5" />
            Sửa
          </Button>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              onOpenChange(false);
              onUpdateStatus(
                item,
                item.status === "active" ? "paused" : "active"
              );
            }}
          >
            {item.status === "active" ? (
              <>
                <PauseCircle className="size-3.5" />
                Tạm dừng
              </>
            ) : (
              <>
                <PlayCircle className="size-3.5" />
                Kích hoạt
              </>
            )}
          </Button>
          {item.status !== "cancelled" && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onUpdateStatus(item, "cancelled");
              }}
            >
              <Ban className="size-3.5" />
              Đánh dấu đã hủy
            </Button>
          )}
          <Button
            size="xs"
            variant="destructive"
            onClick={() => {
              onOpenChange(false);
              onDelete(item);
            }}
          >
            <Trash2 className="size-3.5" />
            Xóa
          </Button>
        </div>

        <Separator />

        {/* Lịch sử thanh toán */}
        <div className="space-y-2.5">
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-muted-foreground">
            <History className="size-3.5 text-primary" />
            Lịch sử thanh toán ({logs.length})
          </h4>

          {loadingLogs ? (
            <div className="space-y-2" aria-hidden="true">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : logs.length === 0 ? (
            <p className="rounded-xl border border-dashed py-5 text-center text-xs font-medium text-muted-foreground">
              Chưa có kỳ thanh toán nào được ghi nhận.
            </p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 rounded-xl border bg-muted/20 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-foreground">
                      Kỳ {formatDisplayDate(log.due_date_snapshot)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Đóng lúc {formatPaidTimestamp(log.paid_at)}
                    </p>
                    {log.note && (
                      <p className="truncate text-[11px] text-muted-foreground italic">
                        {log.note}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatVND(log.my_share_amount)}
                    </p>
                    {log.paid_amount !== log.my_share_amount && (
                      <p className="text-[10px] text-muted-foreground tabular-nums whitespace-nowrap">
                        Tổng {formatVND(log.paid_amount)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        </div>

        {/* Cụm nút hành động chính cố định ở đáy Bottom Sheet */}
        {(item.status === "active" || isSplit || (isTrial && item.cancel_url)) && (
          <div className="sticky bottom-0 z-10 flex flex-wrap gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
            {item.status === "active" && isGroupItem && onToggleContribution && (
              <Button
                variant={item.my_contributed ? "outline" : "default"}
                className="flex-1"
                onClick={() => onToggleContribution(item)}
              >
                {item.my_contributed ? (
                  <>
                    <Check className="size-4 text-emerald-600" />
                    Đã đóng phần mình ✓
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-4" />
                    Tôi đã đóng
                  </>
                )}
              </Button>
            )}

            {item.status === "active" && (
              <Button
                variant={isGroupItem ? "secondary" : "default"}
                className="flex-1"
                onClick={() => {
                  onOpenChange(false);
                  onPay(item);
                }}
              >
                <CheckCircle2 className="size-4" />
                {isGroupItem ? "Chốt hoàn tất cả kỳ" : "Đã đóng"}
              </Button>
            )}

            {isSplit && (
              <Button
                variant="accent"
                className="flex-1"
                onClick={() => {
                  onOpenChange(false);
                  onOpenQR(item);
                }}
              >
                <QrCode className="size-4" />
                QR chia tiền
              </Button>
            )}

            {isTrial && item.cancel_url && (
              <a
                href={item.cancel_url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "destructive" }),
                  "flex-1"
                )}
              >
                <ExternalLink className="size-4" />
                Hủy gói
              </a>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
