"use client";

import * as React from "react";
import {
  Ban,
  Check,
  CheckCircle2,
  ExternalLink,
  History,
  Loader2,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  QrCode,
  Trash2,
  Users,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import {
  GroupIconGlyph,
  GroupMemberAvatar,
} from "@/components/groups/group-icon";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ITEM_STATUS_LABELS, type RecurringItemDTO } from "./types";

interface BillCardProps {
  item: RecurringItemDTO;
  /** Ưu tiên hiện nút "QR chia tiền" làm nút chính (vd: khi đang xem khoản chia không gắn nhóm) */
  preferQrPrimary?: boolean;
  togglingContribution?: boolean;
  onOpenDetail: (item: RecurringItemDTO) => void;
  onPay: (item: RecurringItemDTO) => void;
  onToggleContribution?: (item: RecurringItemDTO) => void;
  onOpenQR: (item: RecurringItemDTO) => void;
  onEdit: (item: RecurringItemDTO) => void;
  onUpdateStatus: (item: RecurringItemDTO, nextStatus: ItemStatus) => void;
  onDelete: (item: RecurringItemDTO) => void;
}

function getCountdownDisplay(daysLeft: number, status: ItemStatus) {
  if (status !== "active") {
    return {
      text: ITEM_STATUS_LABELS[status],
      className: "text-muted-foreground",
    };
  }
  if (daysLeft < 0) {
    return {
      text: "Quá hạn",
      className: "text-rose-600 dark:text-rose-400",
    };
  }
  if (daysLeft === 0) {
    return {
      text: "Hôm nay",
      className: "text-rose-600 dark:text-rose-400",
    };
  }
  if (daysLeft <= 2) {
    return {
      text: `Còn ${daysLeft} ngày`,
      className: "text-rose-600 dark:text-rose-400",
    };
  }
  if (daysLeft <= 7) {
    return {
      text: `Còn ${daysLeft} ngày`,
      className: "text-amber-600 dark:text-amber-400",
    };
  }
  return {
    text: `Còn ${daysLeft} ngày`,
    className: "text-emerald-600 dark:text-emerald-400",
  };
}

export function BillCard({
  item,
  preferQrPrimary = false,
  togglingContribution = false,
  onOpenDetail,
  onPay,
  onToggleContribution,
  onOpenQR,
  onEdit,
  onUpdateStatus,
  onDelete,
}: BillCardProps) {
  const visual = resolveServiceVisual({
    name: item.name,
    category: item.category,
    item_type: item.item_type,
  });
  const ServiceIcon = visual.icon;
  const countdown = getCountdownDisplay(item.days_left, item.status);

  const isTrial = item.item_type === "trial";
  const isSplit = item.split_count > 1;
  const isGroupItem = Boolean(item.group_id);
  const isActive = item.status === "active";
  const isUrgentTrialWithLink =
    isActive && isTrial && Boolean(item.cancel_url) && item.days_left <= 2;

  const expectedGroupCount = Math.max(
    1,
    item.group_member_count || item.split_count
  );
  const contributedCount = item.group_contributions?.length ?? 0;
  const contribPercent = Math.min(
    100,
    Math.round((contributedCount / expectedGroupCount) * 100)
  );

  let primaryMode: "cancel_link" | "group_toggle" | "qr" | "pay" | "detail" =
    "pay";
  if (!isActive) {
    primaryMode = "detail";
  } else if (isUrgentTrialWithLink) {
    primaryMode = "cancel_link";
  } else if (isGroupItem && onToggleContribution) {
    primaryMode = "group_toggle";
  } else if (preferQrPrimary && isSplit) {
    primaryMode = "qr";
  } else {
    primaryMode = "pay";
  }

  const menuButton = (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Tùy chọn khoản chi"
            className="text-muted-foreground hover:text-foreground shrink-0"
          />
        }
      >
        <MoreHorizontal className="size-4.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60 rounded-2xl border-2 p-1.5"
      >
        <DropdownMenuItem
          onClick={() => onOpenDetail(item)}
          className="min-h-10 rounded-xl font-bold"
        >
          <History className="size-4 text-primary" />
          Xem chi tiết &amp; lịch sử
        </DropdownMenuItem>

        {isActive && primaryMode !== "pay" && (
          <DropdownMenuItem
            onClick={() => onPay(item)}
            className="min-h-10 rounded-xl font-bold"
          >
            <CheckCircle2 className="size-4 text-emerald-600" />
            {isGroupItem ? "Chốt hoàn tất cả kỳ" : "Đã đóng kỳ này"}
          </DropdownMenuItem>
        )}

        {isSplit && primaryMode !== "qr" && (
          <DropdownMenuItem
            onClick={() => onOpenQR(item)}
            className="min-h-10 rounded-xl font-bold"
          >
            <QrCode className="size-4 text-pink-600" />
            QR chia tiền
          </DropdownMenuItem>
        )}

        {isTrial && item.cancel_url && primaryMode !== "cancel_link" && (
          <DropdownMenuItem
            onClick={() =>
              window.open(item.cancel_url!, "_blank", "noopener,noreferrer")
            }
            className="min-h-10 rounded-xl font-bold text-rose-600"
          >
            <ExternalLink className="size-4" />
            Mở link hủy gói
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => onEdit(item)}
          className="min-h-10 rounded-xl font-bold"
        >
          <Pencil className="size-4" />
          Chỉnh sửa
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() =>
            onUpdateStatus(item, item.status === "active" ? "paused" : "active")
          }
          className="min-h-10 rounded-xl font-bold"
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
            onClick={() => onUpdateStatus(item, "cancelled")}
            className="min-h-10 rounded-xl font-bold"
          >
            <Ban className="size-4" />
            Đánh dấu đã hủy
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          variant="destructive"
          onClick={() => onDelete(item)}
          className="min-h-10 rounded-xl font-bold"
        >
          <Trash2 className="size-4" />
          Xóa khoản chi
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const primaryActionButton =
    primaryMode === "cancel_link" && item.cancel_url ? (
      <a
        href={item.cancel_url}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ size: "sm", variant: "destructive" })}
      >
        <ExternalLink className="size-3.5" />
        Hủy gói
      </a>
    ) : primaryMode === "group_toggle" && onToggleContribution ? (
      <Button
        size="sm"
        variant={item.my_contributed ? "outline" : "default"}
        disabled={togglingContribution}
        onClick={() => onToggleContribution(item)}
        className={cn(
          item.my_contributed &&
            "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
        )}
      >
        {togglingContribution ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : item.my_contributed ? (
          <Check className="size-3.5" />
        ) : (
          <CheckCircle2 className="size-3.5" />
        )}
        {item.my_contributed ? "Đã đóng ✓" : "Tôi đã đóng"}
      </Button>
    ) : primaryMode === "qr" ? (
      <Button size="sm" variant="accent" onClick={() => onOpenQR(item)}>
        <QrCode className="size-3.5" />
        QR chia tiền
      </Button>
    ) : primaryMode === "pay" ? (
      <Button size="sm" onClick={() => onPay(item)}>
        <CheckCircle2 className="size-3.5" />
        Đã đóng
      </Button>
    ) : (
      <Button size="sm" variant="outline" onClick={() => onOpenDetail(item)}>
        Chi tiết
      </Button>
    );

  return (
    <div
      data-slot="card"
      className={cn(
        "group relative flex flex-col gap-2.5 rounded-2xl border-2 bg-card p-2.5 pr-2 sm:p-3.5 shadow-[0_4px_0_0_rgba(15,23,42,0.05)] transition-all active:scale-[0.99] hover:border-slate-300 dark:hover:border-slate-600",
        isActive &&
          item.days_left <= 0 &&
          "border-rose-300 bg-rose-50/45 dark:border-rose-900 dark:bg-rose-950/20",
        isActive &&
          item.days_left > 0 &&
          item.days_left <= 2 &&
          "border-rose-200 bg-rose-50/25 dark:border-rose-900/70 dark:bg-rose-950/15",
        !isActive && "opacity-75"
      )}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
        {/* HÀNG TRÊN (Mobile) / TRÁI + GIỮA (Desktop): Icon + Tên + Badge + Đếm ngược + Menu */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            aria-label={`Xem chi tiết ${item.name}`}
            className={cn(
              "flex size-11 sm:size-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ring-2 ring-black/5 transition-transform active:scale-[0.98] group-hover:scale-105 cursor-pointer",
              visual.bgClass
            )}
          >
            <ServiceIcon className="size-5.5 sm:size-6" />
          </button>

          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            className="min-w-0 flex-1 space-y-1 pr-1 text-left transition-transform active:scale-[0.99] cursor-pointer focus:outline-none"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="max-w-full truncate text-[15px] font-extrabold text-foreground leading-snug">
                {item.name}
              </h3>

              {/* Badge tên Nhóm chung (VD: Phòng trọ · 4 người) */}
              {isGroupItem && item.group_name ? (
                <Badge className="rounded-full bg-pink-100 text-pink-700 border border-pink-200 hover:bg-pink-100 px-2 py-0 text-[10px] font-extrabold gap-1 whitespace-nowrap dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800">
                  <GroupIconGlyph icon={item.group_icon} className="size-2.5" />
                  <span className="max-w-[120px] truncate sm:max-w-[150px]">
                    {item.group_name} · {item.split_count} người
                  </span>
                </Badge>
              ) : isSplit ? (
                <Badge className="rounded-full bg-pink-100 text-pink-700 border border-pink-200 hover:bg-pink-100 px-1.5 py-0 text-[10px] font-extrabold gap-0.5 whitespace-nowrap dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800">
                  <Users className="size-2.5" />
                  Chia {item.split_count}
                </Badge>
              ) : null}

              {isTrial && (
                <Badge className="rounded-full bg-amber-500 text-white hover:bg-amber-500 px-1.5 py-0 text-[10px] font-extrabold whitespace-nowrap">
                  Trial
                </Badge>
              )}
              {item.is_variable_amount && (
                <Badge
                  variant="outline"
                  className="rounded-full border-sky-200 bg-sky-50 text-sky-700 px-1.5 py-0 text-[10px] font-extrabold whitespace-nowrap dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                >
                  Biến động
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-bold">
              <span
                className={cn("font-black whitespace-nowrap", countdown.className)}
              >
                {countdown.text}
              </span>
              <span className="text-muted-foreground/60">•</span>
              <span className="text-muted-foreground font-semibold tabular-nums whitespace-nowrap">
                {formatDisplayDate(item.next_due_date)}
              </span>
              {item.payment_source && (
                <>
                  <span className="text-muted-foreground/60">•</span>
                  <span className="truncate max-w-28 text-muted-foreground font-semibold">
                    {item.payment_source}
                  </span>
                </>
              )}
            </div>
          </button>

          {/* Nút menu 3 chấm ở góc phải trên trên mobile */}
          <div className="sm:hidden">{menuButton}</div>
        </div>

        {/* HÀNG DƯỚI (Mobile < 640px) / CỘT PHẢI (Desktop >= 640px): Số tiền to rõ + Nút hành động chính */}
        <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-2.5 sm:border-t-0 sm:pt-0 sm:shrink-0 sm:gap-2.5">
          <div className="leading-tight sm:text-right">
            <p className="text-base sm:text-[17px] font-black tracking-tight text-foreground tabular-nums whitespace-nowrap">
              {formatVND(item.my_share)}
            </p>
            {(isSplit || isGroupItem) && (
              <p className="text-[11px] font-bold text-pink-600 dark:text-pink-400 whitespace-nowrap">
                / người (tổng {formatVND(item.amount)})
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {primaryActionButton}
            <div className="hidden sm:block">{menuButton}</div>
          </div>
        </div>
      </div>

      {/* Dải tiến độ tự tích đóng tiền của từng thành viên trong Nhóm chung */}
      {isGroupItem && isActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/35 px-2.5 py-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {contributedCount > 0 ? (
              <div className="flex -space-x-1.5 shrink-0">
                {item.group_contributions.slice(0, 4).map((c) => (
                  <GroupMemberAvatar
                    key={c.user_id}
                    userId={c.user_id}
                    fullName={c.full_name}
                    avatarUrl={c.avatar_url}
                    size="xs"
                    className="size-6 text-[9px]"
                  />
                ))}
              </div>
            ) : null}

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 font-extrabold">
                <span className="truncate text-muted-foreground">
                  Kỳ này:{" "}
                  <strong className="text-foreground tabular-nums">
                    {contributedCount}/{expectedGroupCount}
                  </strong>{" "}
                  đã đóng phần mình
                </span>
              </div>
              <div className="h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    contribPercent >= 100 ? "bg-emerald-500" : "bg-pink-500"
                  )}
                  style={{ width: `${contribPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isSplit && (
              <button
                type="button"
                onClick={() => onOpenQR(item)}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border bg-card px-2 py-1 text-[11px] font-extrabold text-pink-600 hover:bg-pink-50 cursor-pointer dark:text-pink-400 dark:hover:bg-pink-950/40"
              >
                <QrCode className="size-3" />
                QR
              </button>
            )}
            <button
              type="button"
              onClick={() => onPay(item)}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/90 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100 cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <CheckCircle2 className="size-3" />
              Chốt hoàn tất cả kỳ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
