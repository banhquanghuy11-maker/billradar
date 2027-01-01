"use client";

import * as React from "react";
import { EyeOff, Lock, Moon, Volume2 } from "lucide-react";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { ThemeModeSelector } from "@/components/theme/theme-toggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface SettingsAppearanceCardProps {
  soundEnabled: boolean;
  onToggleSound: (checked: boolean) => void;
  hideAmounts: boolean;
  onToggleHideAmounts: (checked: boolean) => void;
  pinEnabled: boolean;
  onTogglePin: (checked: boolean) => void;
}

export function SettingsAppearanceCard({
  soundEnabled,
  onToggleSound,
  hideAmounts,
  onToggleHideAmounts,
  pinEnabled,
  onTogglePin,
}: SettingsAppearanceCardProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex size-8 items-center justify-center rounded-2xl bg-[#F3E8FF] text-violet-600 dark:bg-violet-950/60 dark:text-violet-300">
              <Moon className="size-4" />
            </span>
            <span>Giao diện &amp; Riêng tư</span>
          </CardTitle>
          <TingViMascot variant="sleepy" animated className="size-11 shrink-0" />
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <ThemeModeSelector />

        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-muted/35 px-3.5 py-2.5">
          <Label
            htmlFor="settings-chibi-sound"
            className="flex items-center gap-2 text-sm font-extrabold"
          >
            <Volume2 className="size-4 text-rose-500" />
            <span>Âm thanh vui nhộn</span>
          </Label>
          <Switch
            id="settings-chibi-sound"
            checked={soundEnabled}
            onCheckedChange={onToggleSound}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-muted/35 px-3.5 py-2.5">
          <Label
            htmlFor="settings-hide-amounts"
            className="flex items-center gap-2 text-sm font-extrabold"
          >
            <EyeOff className="size-4 text-sky-500" />
            <span>Ẩn số tiền toàn app</span>
          </Label>
          <Switch
            id="settings-hide-amounts"
            checked={hideAmounts}
            onCheckedChange={onToggleHideAmounts}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-muted/35 px-3.5 py-2.5">
          <Label
            htmlFor="settings-pin-lock"
            className="flex items-center gap-2 text-sm font-extrabold"
          >
            <Lock className="size-4 text-amber-500" />
            <span>Khóa mã PIN 4 số</span>
          </Label>
          <Switch
            id="settings-pin-lock"
            checked={pinEnabled}
            onCheckedChange={onTogglePin}
          />
        </div>
      </CardContent>
    </Card>
  );
}
