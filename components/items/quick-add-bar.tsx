"use client";

import * as React from "react";
import {
  ArrowRight,
  Calendar,
  Repeat,
  Sparkles,
  Tag,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { formatDisplayDate, formatVND } from "@/src/lib/billing-date";
import {
  parseQuickAddText,
  type QuickParsedItem,
} from "@/src/lib/quick-parse";
import { BILLING_CYCLE_LABELS } from "@/components/items/types";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ROTATING_PLACEHOLDERS = [
  "VD: 4G 90k ngày 12",
  "VD: Dùng thử CapCut 7 ngày",
  "VD: Tiền phòng 3tr5 chia 2",
  "VD: Spotify 59k ngày 10",
];

interface QuickAddBarProps {
  onApply: (parsed: QuickParsedItem) => void;
  compact?: boolean;
  buttonLabel?: string;
  className?: string;
}

/**
 * Thanh "Nhập nhanh 1 dòng" gói gọn đúng 1 hàng ngang:
 * ô nhập chiếm hết chiều rộng bên trái, nút mũi tên/Thêm nhanh gọn bên phải.
 */
export function QuickAddBar({
  onApply,
  compact = false,
  buttonLabel = "Thêm nhanh",
  className,
}: QuickAddBarProps) {
  const { isPro, openUpgradeModal } = usePro();
  const [text, setText] = React.useState("");
  const [placeholderIndex, setPlaceholderIndex] = React.useState(0);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIndex((i) => (i + 1) % ROTATING_PLACEHOLDERS.length);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  const trimmed = text.trim();
  const parsed = React.useMemo(
    () => (trimmed.length > 0 ? parseQuickAddText(trimmed) : null),
    [trimmed]
  );

  function applyCurrent() {
    if (!isPro) {
      openUpgradeModal("sinking_quick_add");
      return;
    }
    if (!parsed) return;
    onApply(parsed);
    setText("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      applyCurrent();
    }
  }

  const cycleLabel = parsed
    ? parsed.billing_cycle === "custom_days" && parsed.custom_interval_days
      ? parsed.custom_interval_days === 180
        ? "6 tháng"
        : `Mỗi ${parsed.custom_interval_days} ngày`
      : BILLING_CYCLE_LABELS[parsed.billing_cycle]
    : "";

  return (
    <div
      className={cn(
        "rounded-2xl border-2 border-emerald-200/90 bg-gradient-to-r from-emerald-50/70 via-card to-pink-50/40 p-2 space-y-2 dark:border-emerald-900/70 dark:from-emerald-950/25 dark:via-card dark:to-pink-950/15",
        className
      )}
    >
      {/* Luôn nằm đúng 1 hàng ngang trên cả Mobile và Desktop */}
      <div className="flex flex-row items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Sparkles className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-amber-500" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={ROTATING_PLACEHOLDERS[placeholderIndex]}
            aria-label="Nhập nhanh 1 dòng"
            className={cn(
              "h-10 pl-9 pr-2.5 bg-white text-base sm:text-sm dark:bg-slate-900/90",
              compact && "h-10"
            )}
          />
        </div>

        <Button
          type="button"
          size="sm"
          disabled={!parsed && isPro}
          onClick={applyCurrent}
          aria-label={buttonLabel}
          className="h-10 shrink-0 px-3 active:scale-95"
        >
          <span className="hidden sm:inline">{buttonLabel}</span>
          {!isPro && <ProCrownBadge size="xs" />}
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {/* Chip xem trước trực tiếp khi đang gõ */}
      {parsed && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100/90 px-2 py-0.5 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
            <Tag className="size-3" />
            {parsed.name}
          </span>

          {parsed.isTrial && (
            <span className="inline-flex items-center rounded-full bg-amber-500 px-2 py-0.5 text-white">
              Dùng thử
            </span>
          )}

          {parsed.hasAmount && parsed.amount !== null && (
            <span className="inline-flex items-center gap-1 rounded-full border border-pink-300 bg-pink-100/90 px-2 py-0.5 text-pink-800 tabular-nums dark:border-pink-800 dark:bg-pink-950/70 dark:text-pink-200">
              <Wallet className="size-3" />
              {formatVND(parsed.amount)}
            </span>
          )}

          <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-100/90 px-2 py-0.5 text-sky-800 tabular-nums dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200">
            <Calendar className="size-3" />
            {formatDisplayDate(parsed.next_due_date)}
          </span>

          {!parsed.isTrial && (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-foreground">
              <Repeat className="size-3" />
              {cycleLabel}
            </span>
          )}

          {parsed.split_count > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-300 bg-violet-100/90 px-2 py-0.5 text-violet-800 dark:border-violet-800 dark:bg-violet-950/70 dark:text-violet-200">
              <Users className="size-3" />
              Chia {parsed.split_count}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
