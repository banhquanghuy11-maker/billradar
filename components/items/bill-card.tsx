"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  QrCode,
} from "lucide-react";
import { cn } from "cn";
import type { ItemStatus } from "@/types/database";
import { formatVND } from "@/src/lib/billing-date";
import { resolveServiceVisual } from "@/src/lib/service-icons";
import { GroupMemberAvatar } from "@/components/groups/group-icon";
import { useOptionalPrivacy } from "@/components/privacy/privacy-context";
import { Button, buttonVariants } from "@/components/ui/button";
import { ITEM_STATUS_LABELS, type RecurringItemDTO } from "./types";

interface BillCardProps {
  item: RecurringItemDTO;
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
      text: `Quá hạn ${Math.abs(daysLeft)} ngày`,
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

/**
 * Thẻ khoản chi tối giản:
 * - Trái: Icon danh mục + Tên khoản + 1 dòng phụ ngắn (đếm ngược / Dùng thử / tên nhóm).
 * - Phải: Số tiền đậm rõ + 1 nút gọn (Đã đóng / Hủy gói / Tôi đã đóng).
 * - Chạm vào thẻ mở chi tiết (nguồn thanh toán, ghi chú, sửa/xóa, chia nhóm, QR, lịch sử).
 */
export function BillCard({
  item,
  preferQrPrimary = false,
  togglingContribution = false,
  onOpenDetail,
  onPay,
  onToggleContribution,
  onOpenQR,
}: BillCardProps) {
  const { hideAmounts } = useOptionalPrivacy();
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

  // Dòng phụ ngắn gọn nhất: chỉ hiện đếm ngược + tối đa 1 ngữ cảnh (Dùng thử / Tên nhóm / Chia N)
  const secondaryTag = isTrial
    ? "Dùng thử"
    : isGroupItem && item.group_name
      ? item.group_name
      : isSplit
        ? `Chia ${item.split_count}`
        : null;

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

  return (
    <div
      data-slot="card"
      className={cn(
        "group relative flex flex-col gap-2 rounded-2xl border-2 bg-card px-3 py-2.5 pr-3 sm:px-3.5 sm:py-3 shadow-[0_3px_0_0_rgba(15,23,42,0.04)] transition-all hover:border-slate-300 active:scale-[0.99] dark:hover:border-slate-600",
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
      <div className="flex items-center justify-between gap-2.5">
        {/* TRÁI: Icon + Tên + 1 dòng phụ ngắn */}
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer focus:outline-none"
        >
          <span
            className={cn(
              "flex size-10 sm:size-11 shrink-0 items-center justify-center rounded-xl shadow-xs ring-1 ring-black/5",
              visual.bgClass
            )}
          >
            <ServiceIcon className="size-5" />
          </span>

          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="block truncate text-sm sm:text-[15px] font-extrabold text-foreground leading-snug">
              {item.name}
            </span>
            <span className="flex items-center gap-1.5 text-xs font-bold leading-tight">
              <span className={cn("whitespace-nowrap", countdown.className)}>
                {countdown.text}
              </span>
              {secondaryTag && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span
                    className={cn(
                      "truncate font-semibold",
                      isTrial
                        ? "text-amber-600 dark:text-amber-400"
                        : isGroupItem || isSplit
                          ? "text-pink-600 dark:text-pink-400"
                          : "text-muted-foreground"
                    )}
                  >
                    {secondaryTag}
                  </span>
                </>
              )}
            </span>
          </span>
        </button>

        {/* PHẢI: Số tiền đậm rõ (kèm ~ Tạm tính nếu biến động) + 1 nút gọn */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            className="text-right cursor-pointer focus:outline-none"
          >
            <span className="block text-sm sm:text-[15px] font-black tracking-tight text-foreground tabular-nums whitespace-nowrap">
              {hideAmounts
                ? "••••••"
                : `${item.is_variable_amount ? "~" : ""}${formatVND(item.my_share)}`}
            </span>
            {item.is_variable_amount && (
              <span className="block text-[10px] font-extrabold text-amber-600 dark:text-amber-400 leading-tight whitespace-nowrap">
                · Tạm tính
              </span>
            )}
          </button>

          {primaryMode === "cancel_link" && item.cancel_url ? (
            <a
              href={item.cancel_url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ size: "xs", variant: "destructive" }),
                "h-8 px-2.5 text-xs active:scale-95"
              )}
            >
              <ExternalLink className="size-3.5" />
              <span>Hủy</span>
            </a>
          ) : primaryMode === "group_toggle" && onToggleContribution ? (
            <Button
              size="xs"
              variant={item.my_contributed ? "outline" : "default"}
              disabled={togglingContribution}
              onClick={() => onToggleContribution(item)}
              className={cn(
                "h-8 px-2.5 text-xs active:scale-95",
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
              <span>{item.my_contributed ? "Đã đóng" : "Đã đóng"}</span>
            </Button>
          ) : primaryMode === "qr" ? (
            <Button
              size="xs"
              variant="accent"
              onClick={() => onOpenQR(item)}
              className="h-8 px-2.5 text-xs active:scale-95"
            >
              <QrCode className="size-3.5" />
              <span>QR</span>
            </Button>
          ) : primaryMode === "pay" ? (
            <Button
              size="xs"
              onClick={() => onPay(item)}
              className="h-8 px-2.5 text-xs active:scale-95"
            >
              <span>Đã đóng</span>
            </Button>
          ) : (
            <Button
              size="xs"
              variant="outline"
              onClick={() => onOpenDetail(item)}
              className="h-8 px-2.5 text-xs active:scale-95"
            >
              Chi tiết
            </Button>
          )}
        </div>
      </div>

      {/* Dải gọn cho khoản Nhóm chung: tiến độ đóng phần mình + chốt cả kỳ */}
      {isGroupItem && isActive && (
        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            {contributedCount > 0 && (
              <div className="flex -space-x-1.5 shrink-0">
                {item.group_contributions.slice(0, 3).map((c) => (
                  <GroupMemberAvatar
                    key={c.user_id}
                    userId={c.user_id}
                    fullName={c.full_name}
                    avatarUrl={c.avatar_url}
                    size="xs"
                    className="size-5 text-[8px]"
                  />
                ))}
              </div>
            )}
            <span className="truncate font-bold text-muted-foreground tabular-nums">
              {contributedCount}/{expectedGroupCount} đã đóng
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isSplit && (
              <button
                type="button"
                onClick={() => onOpenQR(item)}
                className="inline-flex h-7 items-center gap-1 rounded-lg border bg-card px-2 text-[11px] font-extrabold text-pink-600 hover:bg-pink-50 active:scale-95 cursor-pointer dark:text-pink-400"
              >
                <QrCode className="size-3" />
                QR
              </button>
            )}
            <button
              type="button"
              onClick={() => onPay(item)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/90 px-2 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100 active:scale-95 cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              Chốt cả kỳ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
