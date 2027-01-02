"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "cn";
import { playCoinTing } from "@/src/lib/chibi-sound";
import {
  FINANCIAL_GOAL_CONFIGS,
  FINANCIAL_GOAL_LIST,
  PERSONA_CONFIGS,
  USER_PERSONA_LIST,
} from "@/src/lib/persona-config";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { useUserPrefs } from "@/components/layout/user-prefs-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FinancialGoal, UserPersona } from "@/types/database";

interface ProfileEditDialogProps {
  open: boolean;
  mode: "profile" | "persona";
  initialDisplayName: string;
  onOpenChange: (open: boolean) => void;
  onUpdated: (nextName?: string) => void;
}

export function ProfileEditDialog({
  open,
  mode,
  initialDisplayName,
  onOpenChange,
  onUpdated,
}: ProfileEditDialogProps) {
  const { userPersona, financialGoal, updatePrefs } = useUserPrefs();
  const [name, setName] = React.useState(initialDisplayName);
  const [persona, setPersona] = React.useState<UserPersona>(userPersona);
  const [goal, setGoal] = React.useState<FinancialGoal>(financialGoal);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setName(initialDisplayName);
    setPersona(userPersona);
    setGoal(financialGoal);
  }, [open, initialDisplayName, userPersona, financialGoal]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload =
        mode === "profile"
          ? { display_name: name.trim() || null }
          : {
              user_persona: persona,
              financial_goal: goal,
              cycle_type: PERSONA_CONFIGS[persona].defaultCycleType,
            };

      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Chưa lưu được thay đổi.");
        return;
      }

      if (mode === "persona") {
        const nextPrefs = {
          userPersona: persona,
          financialGoal: goal,
          cycleType: PERSONA_CONFIGS[persona].defaultCycleType,
        };
        updatePrefs(nextPrefs);
        window.dispatchEvent(
          new CustomEvent("tingvi:prefs-updated", { detail: nextPrefs })
        );
      } else if (name.trim()) {
        window.dispatchEvent(
          new CustomEvent("tingvi:profile-updated", {
            detail: { displayName: name.trim() },
          })
        );
      }

      playCoinTing();
      triggerSparkleBurst();
      onOpenChange(false);
      onUpdated(mode === "profile" ? name.trim() : undefined);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              {mode === "profile"
                ? "Đổi tên hiển thị"
                : "Đổi đối tượng & mục tiêu"}
            </DialogTitle>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSave}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto space-y-4 px-4 pb-4 md:px-5">
            {error && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            {mode === "profile" ? (
              <div className="space-y-1.5">
                <Label htmlFor="prof-edit-name" className="text-xs font-extrabold">
                  Tên hiển thị
                </Label>
                <Input
                  id="prof-edit-name"
                  autoComplete="off"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Minh Anh"
                  className="h-11 font-extrabold"
                />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground">
                    Bạn thuộc nhóm nào?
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
                            "flex min-h-10 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs transition-all active:scale-[0.98] cursor-pointer",
                            active
                              ? "border-emerald-600 bg-emerald-50/80 font-semibold text-emerald-900 ring-1 ring-emerald-600/20 dark:border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-200"
                              : "border-slate-200/80 bg-white font-medium text-foreground hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800/50"
                          )}
                        >
                          <span className="truncate">{cfg.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground">
                    Mục tiêu lớn nhất?
                  </p>
                  <div className="space-y-1.5">
                    {FINANCIAL_GOAL_LIST.map((key) => {
                      const cfg = FINANCIAL_GOAL_CONFIGS[key];
                      const active = goal === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setGoal(key)}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-xs transition-all active:scale-[0.99] cursor-pointer",
                            active
                              ? "border-emerald-600 bg-emerald-50/80 font-semibold text-emerald-900 ring-1 ring-emerald-600/20 dark:border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-200"
                              : "border-slate-200/80 bg-white font-medium text-foreground hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800/50"
                          )}
                        >
                          <span className="truncate">{cfg.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-200/70 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5 dark:border-white/8">
            <Button type="submit" size="lg" disabled={saving} className="w-full">
              {saving && <Loader2 className="size-4 animate-spin" />}
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
