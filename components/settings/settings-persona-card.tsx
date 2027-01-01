"use client";

import * as React from "react";
import { Compass, Loader2 } from "lucide-react";
import { cn } from "cn";
import {
  FINANCIAL_GOAL_CONFIGS,
  FINANCIAL_GOAL_LIST,
  PERSONA_CONFIGS,
  USER_PERSONA_LIST,
} from "@/src/lib/persona-config";
import { playCoinTing } from "@/src/lib/chibi-sound";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  BudgetMode,
  CycleType,
  FinancialGoal,
  UserPersona,
} from "@/types/database";

const START_DAY_PICKS = [1, 5, 10, 15, 25];

interface SettingsPersonaCardProps {
  onSavedToast?: (msg: string) => void;
  onErrorToast?: (msg: string) => void;
}

export function SettingsPersonaCard({
  onSavedToast,
  onErrorToast,
}: SettingsPersonaCardProps) {
  const {
    userPersona,
    financialGoal,
    budgetMode,
    cycleType,
    cycleStartDay,
    updatePrefs,
  } = useUserPrefs();

  const [persona, setPersona] = React.useState<UserPersona>(userPersona);
  const [goal, setGoal] = React.useState<FinancialGoal>(financialGoal);
  const [mode, setMode] = React.useState<BudgetMode>(budgetMode);
  const [cycle, setCycle] = React.useState<CycleType>(cycleType);
  const [startDay, setStartDay] = React.useState<number>(cycleStartDay);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setPersona(userPersona);
    setGoal(financialGoal);
    setMode(budgetMode);
    setCycle(cycleType);
    setStartDay(cycleStartDay);
  }, [userPersona, financialGoal, budgetMode, cycleType, cycleStartDay]);

  async function handleSave() {
    setSaving(true);
    try {
      const safeDay = Math.max(1, Math.min(31, Math.round(startDay || 1)));
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_persona: persona,
          financial_goal: goal,
          budget_mode: mode,
          cycle_type: cycle,
          cycle_start_day: safeDay,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onErrorToast?.(json.error || "Chưa lưu được chế độ dùng TingVí.");
        return;
      }

      const nextPrefs = {
        userPersona: persona,
        financialGoal: goal,
        budgetMode: mode,
        cycleType: cycle,
        cycleStartDay: safeDay,
      };
      updatePrefs(nextPrefs);
      window.dispatchEvent(
        new CustomEvent("tingvi:prefs-updated", { detail: nextPrefs })
      );
      playCoinTing();
      triggerSparkleBurst();
      onSavedToast?.("Đã cập nhật cách TingVí tính tiền cho bạn!");
    } catch {
      onErrorToast?.("Lỗi kết nối khi lưu thiết lập.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-black">
          <span className="flex size-8 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
            <Compass className="size-4" />
          </span>
          <span>Phong cách &amp; Chu kỳ</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 1. Đối tượng */}
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-muted-foreground">
            Bạn thuộc nhóm nào
          </p>
          <div className="grid grid-cols-2 gap-2">
            {USER_PERSONA_LIST.map((key) => {
              const cfg = PERSONA_CONFIGS[key];
              const active = persona === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPersona(key)}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-2xl border-2 border-b-3 px-3 py-1.5 text-left text-xs font-extrabold transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    active
                      ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "border-border border-b-[#DCD3C4] bg-card text-foreground dark:border-b-[#151A24]"
                  )}
                >
                  <span className="text-base">{cfg.emoji}</span>
                  <span className="truncate">{cfg.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Mục tiêu */}
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-muted-foreground">
            Mục tiêu ưu tiên trên Trang chủ
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {FINANCIAL_GOAL_LIST.map((key) => {
              const cfg = FINANCIAL_GOAL_CONFIGS[key];
              const active = goal === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGoal(key)}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-2xl border-2 border-b-3 px-3 py-2 text-left text-xs font-extrabold transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    active
                      ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "border-border border-b-[#DCD3C4] bg-card text-foreground dark:border-b-[#151A24]"
                  )}
                >
                  <span className="text-base">{cfg.emoji}</span>
                  <span className="truncate">{cfg.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Chế độ ngân sách */}
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-muted-foreground">
            Cách tính hạn mức mỗi ngày
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: "wallet_dynamic" as const,
                  label: "Tiền thực có",
                  sub: "Theo số dư trong ví",
                },
                {
                  id: "fixed_cap" as const,
                  label: "Trần chi cố định",
                  sub: "Theo ngân sách tháng",
                },
              ] as const
            ).map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={cn(
                    "rounded-2xl border-2 border-b-3 px-3 py-2 text-left transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    active
                      ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] dark:bg-emerald-950/60"
                      : "border-border border-b-[#DCD3C4] bg-card dark:border-b-[#151A24]"
                  )}
                >
                  <p className="text-xs font-black text-foreground">
                    {opt.label}
                  </p>
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    {opt.sub}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Chu kỳ & ngày bắt đầu */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold text-muted-foreground">
              Chu kỳ tính tiền
            </p>
            <div className="inline-flex rounded-full border-2 border-border bg-muted/50 p-0.5">
              {(
                [
                  { id: "weekly" as const, label: "Theo tuần" },
                  { id: "monthly" as const, label: "Theo tháng" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCycle(c.id)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-black transition-all cursor-pointer",
                    cycle === c.id
                      ? "bg-emerald-500 text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {cycle === "monthly" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-muted-foreground mr-1">
                Ngày đầu chu kỳ:
              </span>
              {START_DAY_PICKS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setStartDay(d)}
                  className={cn(
                    "min-h-8 rounded-xl border-2 px-2.5 text-xs font-black tabular-nums cursor-pointer",
                    startDay === d
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-border bg-card text-foreground"
                  )}
                >
                  Ngày {d}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={31}
                value={startDay}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) setStartDay(Math.max(1, Math.min(31, Math.round(n))));
                }}
                aria-label="Tự chọn ngày bắt đầu chu kỳ"
                className="h-8 w-14 rounded-xl border-2 border-border bg-card px-2 text-center text-xs font-black tabular-nums"
              />
            </div>
          )}
        </div>

        <Button
          type="button"
          size="default"
          disabled={saving}
          onClick={() => void handleSave()}
          className="w-full"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          Lưu phong cách &amp; chu kỳ
        </Button>
      </CardContent>
    </Card>
  );
}
