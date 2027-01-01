"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Loader2,
  Mail,
  PlusSquare,
  Share,
  Smartphone,
} from "lucide-react";
import { cn } from "cn";
import { ALLOWED_REMINDER_HOURS } from "@/src/lib/billing-date";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

interface NoticeState {
  type: "success" | "error";
  text: string;
}

interface SettingsRemindersCardProps {
  reminderHour: number;
  savingHour: boolean;
  hourNotice: NoticeState | null;
  onSelectHour: (hour: number) => void;
  emailNotifications: boolean;
  savingEmailNotif: boolean;
  onToggleEmailNotifications: (checked: boolean) => void;
  pushSupported: boolean;
  pushEnabled: boolean;
  subscribedCount: number;
  togglingPush: boolean;
  testingPush: boolean;
  pushNotice: NoticeState | null;
  onTogglePush: (checked: boolean) => void;
  onTestPush: () => void;
}

export function SettingsRemindersCard({
  reminderHour,
  savingHour,
  hourNotice,
  onSelectHour,
  emailNotifications,
  savingEmailNotif,
  onToggleEmailNotifications,
  pushSupported,
  pushEnabled,
  subscribedCount,
  togglingPush,
  testingPush,
  pushNotice,
  onTogglePush,
  onTestPush,
}: SettingsRemindersCardProps) {
  const [iphoneGuideOpen, setIphoneGuideOpen] = React.useState(false);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
              <Clock className="size-4" />
            </span>
            <CardTitle className="text-base font-black">Giờ nhắc nhở</CardTitle>
            {subscribedCount > 0 && (
              <Badge className="rounded-full bg-[#E8FBF3] text-emerald-700 hover:bg-[#E8FBF3] text-[10px] font-black dark:bg-emerald-950/70 dark:text-emerald-300">
                Đã bật
              </Badge>
            )}
          </div>
          <TingViMascot variant="bell" animated className="size-11 shrink-0" />
        </div>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {/* Lưới các nút chọn khung giờ */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {ALLOWED_REMINDER_HOURS.map((hour) => {
              const active = reminderHour === hour;
              const label = `${String(hour).padStart(2, "0")}:00`;
              return (
                <button
                  key={hour}
                  type="button"
                  disabled={savingHour}
                  onClick={() => onSelectHour(hour)}
                  className={cn(
                    "min-h-10 min-w-[68px] rounded-full border-2 border-b-4 px-3 py-1 text-sm font-black tabular-nums transition-all active:border-b-0 active:translate-y-[3px] disabled:opacity-60 cursor-pointer",
                    active
                      ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                      : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/60 dark:border-b-[#151A24]"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {hourNotice && (
            <Alert
              variant={hourNotice.type === "error" ? "destructive" : "default"}
              className={
                hourNotice.type === "success"
                  ? "rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "rounded-2xl border-2"
              }
            >
              {hourNotice.type === "success" ? (
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="size-4" />
              )}
              <AlertDescription className="text-xs font-bold">
                {hourNotice.text}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <Separator />

        {pushNotice && (
          <Alert
            variant={pushNotice.type === "error" ? "destructive" : "default"}
            className={
              pushNotice.type === "success"
                ? "rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                : "rounded-2xl border-2"
            }
          >
            {pushNotice.type === "success" ? (
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="size-4" />
            )}
            <AlertDescription className="text-xs font-bold">
              {pushNotice.text}
            </AlertDescription>
          </Alert>
        )}

        {/* Công tắc Nhắc hạn qua Email — nằm chung đúng chỗ trong thẻ Giờ nhắc nhở */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-muted/35 px-3.5 py-2.5">
          <Label
            htmlFor="settings-email-notif"
            className="flex items-center gap-2 text-sm font-extrabold"
          >
            <Mail className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span>Nhắc hạn qua Email</span>
          </Label>
          <Switch
            id="settings-email-notif"
            checked={emailNotifications}
            disabled={savingEmailNotif}
            onCheckedChange={onToggleEmailNotifications}
          />
        </div>

        {/* Công tắc Nhận thông báo trên thiết bị */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-muted/35 px-3.5 py-2.5">
          <Label
            htmlFor="settings-device-notif"
            className="flex items-center gap-2 text-sm font-extrabold"
          >
            <BellRing className="size-4 text-amber-500" />
            <span>Nhận thông báo trên máy này</span>
          </Label>
          <Switch
            id="settings-device-notif"
            checked={pushEnabled && subscribedCount > 0}
            disabled={togglingPush || !pushSupported}
            onCheckedChange={onTogglePush}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onTestPush}
            disabled={testingPush || subscribedCount === 0}
          >
            {testingPush ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <BellRing className="size-4" />
            )}
            Thử reo chuông
          </Button>
          {(togglingPush || savingEmailNotif) && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          )}
        </div>

        {/* Hướng dẫn iPhone thu gọn (mặc định đóng) */}
        <div className="rounded-2xl border-2 border-border bg-muted/30">
          <button
            type="button"
            onClick={() => setIphoneGuideOpen((prev) => !prev)}
            aria-expanded={iphoneGuideOpen}
            className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-extrabold text-foreground cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Smartphone className="size-4 text-sky-500" />
              <span>Dùng iPhone? Xem cách bật chuông</span>
            </span>
            <ChevronRight
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform",
                iphoneGuideOpen && "rotate-90"
              )}
            />
          </button>

          {iphoneGuideOpen && (
            <div className="border-t-2 border-border px-3 py-3">
              <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center">
                <div className="flex flex-col items-center gap-1.5">
                  <span className="flex size-9 items-center justify-center rounded-2xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/60 dark:text-sky-300">
                    <Compass className="size-4.5" />
                  </span>
                  <span className="text-[11px] font-extrabold leading-tight">
                    Mở bằng Safari
                  </span>
                </div>
                <ArrowRight className="size-3.5 text-muted-foreground" />
                <div className="flex flex-col items-center gap-1.5">
                  <span className="flex size-9 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                    <Share className="size-4.5" />
                  </span>
                  <span className="text-[11px] font-extrabold leading-tight">
                    Bấm Chia sẻ
                  </span>
                </div>
                <ArrowRight className="size-3.5 text-muted-foreground" />
                <div className="flex flex-col items-center gap-1.5">
                  <span className="flex size-9 items-center justify-center rounded-2xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <PlusSquare className="size-4.5" />
                  </span>
                  <span className="text-[11px] font-extrabold leading-tight">
                    Thêm ra MH chính
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
