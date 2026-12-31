"use client";

import * as React from "react";
import {
  CalendarPlus,
  Download,
  ExternalLink,
  HelpCircle,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  buildSingleItemIcs,
  triggerIcsDownload,
} from "@/src/lib/ics";
import type { RecurringItemDTO } from "@/components/items/types";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CalendarSyncGuideDialog } from "./calendar-sync-guide-dialog";

interface AddToCalendarMenuProps {
  item: RecurringItemDTO;
  overrideDueDate?: string;
  reminderHour?: number;
  size?: "xs" | "sm";
  label?: string;
  onToast?: (msg: string) => void;
}

/**
 * Nút "Thêm vào lịch" mở menu gọn gồm:
 * - Tải file lịch (.ics)
 * - Mở nhanh Google Calendar (1 chạm cho Android / Desktop)
 * - Xem hướng dẫn đồng bộ iPhone / Android
 * (Bọc Pro Gate mượt mà cho người dùng Free)
 */
export function AddToCalendarMenu({
  item,
  overrideDueDate,
  reminderHour = 8,
  size = "xs",
  label = "Thêm vào lịch",
  onToast,
}: AddToCalendarMenuProps) {
  const { isPro, openUpgradeModal } = usePro();
  const [guideOpen, setGuideOpen] = React.useState(false);

  if (!isPro) {
    return (
      <Button
        type="button"
        size={size}
        variant="outline"
        onClick={() => openUpgradeModal("calendar_sync")}
      >
        <CalendarPlus className="size-3.5 text-primary" />
        <span>{label}</span>
        <ProCrownBadge size="xs" />
      </Button>
    );
  }

  function handleDownloadIcs() {
    const dueDate = overrideDueDate ?? item.next_due_date;
    const ics = buildSingleItemIcs(item, {
      reminderHour,
      overrideDueDate: dueDate,
    });
    const safeSlug = item.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    triggerIcsDownload(ics, `tingvi-${safeSlug || "lich"}-${dueDate}.ics`);
    onToast?.("Đã tải file lịch (.ics)! Mở file để thêm vào lịch điện thoại.");
  }

  function handleOpenGoogleCalendar() {
    const url = buildGoogleCalendarUrl(item, {
      reminderHour,
      overrideDueDate,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button type="button" size={size} variant="outline">
              <CalendarPlus className="size-3.5 text-primary" />
              <span>{label}</span>
            </Button>
          }
        />
        <DropdownMenuContent
          align="end"
          className="w-60 rounded-2xl border-2 p-1.5"
        >
          <DropdownMenuItem
            onClick={handleDownloadIcs}
            className="min-h-10 rounded-xl font-bold"
          >
            <Download className="size-4 text-emerald-600" />
            Tải file lịch (.ics)
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={handleOpenGoogleCalendar}
            className="min-h-10 rounded-xl font-bold"
          >
            <ExternalLink className="size-4 text-pink-600" />
            Mở nhanh Google Calendar
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setGuideOpen(true)}
            className="min-h-10 rounded-xl font-bold text-muted-foreground"
          >
            <HelpCircle className="size-4 text-sky-500" />
            Cách thêm vào lịch iPhone / Android
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <CalendarSyncGuideDialog open={guideOpen} onOpenChange={setGuideOpen} />
    </>
  );
}
