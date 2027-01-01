"use client";

import * as React from "react";
import { AlertCircle, Loader2, Plus } from "lucide-react";
import { cn } from "cn";
import {
  GROUP_ICON_OPTIONS,
  type GroupDTO,
  type GroupIconKey,
} from "@/src/lib/groups";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GroupMode } from "@/types/database";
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
import { MoneyInput } from "@/components/ui/money-input";
import { GroupIconGlyph } from "./group-icon";

interface CreateGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (group: GroupDTO) => void;
  onProRequired?: () => void;
}

export function CreateGroupDialog({
  open,
  onOpenChange,
  onCreated,
  onProRequired,
}: CreateGroupDialogProps) {
  const [name, setName] = React.useState("");
  const [groupMode, setGroupMode] = React.useState<GroupMode>("split");
  const [lowThreshold, setLowThreshold] = React.useState("500000");
  const [icon, setIcon] = React.useState<GroupIconKey>("home");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setName("");
      setGroupMode("split");
      setLowThreshold("500000");
      setIcon("home");
      setErrorMessage(null);
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (name.trim().length < 2) {
      setErrorMessage("Tên nhóm cần ít nhất 2 ký tự.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: null,
          icon,
          group_mode: groupMode,
          low_fund_threshold:
            groupMode === "fund"
              ? Math.max(0, Math.round(Number(lowThreshold || "500000")))
              : 500_000,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.code === "PRO_REQUIRED") {
        onProRequired?.();
        return;
      }
      if (!res.ok || !data.group) {
        console.error("[CreateGroupDialog] create error:", data);
        setErrorMessage(
          toFriendlyErrorMessage(
            data?.error ?? { status: res.status },
            "Chưa tạo được nhóm mới, bạn thử lại nhé."
          )
        );
        return;
      }

      onOpenChange(false);
      onCreated(data.group as GroupDTO);
    } catch (err) {
      console.error("[CreateGroupDialog] create network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa tạo được nhóm mới, bạn thử lại nhé.")
      );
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
              Tạo nhóm mới
            </DialogTitle>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-1 flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3.5 px-4 pb-4 md:px-5">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {/* Chọn chế độ hoạt động của nhóm */}
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold">Chế độ nhóm</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGroupMode("split");
                    setIcon("home");
                  }}
                  className={cn(
                    "rounded-2xl border-2 border-b-4 p-3 text-left transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    groupMode === "split"
                      ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] dark:bg-emerald-950/55"
                      : "border-border border-b-[#DCD3C4] bg-card dark:border-b-[#151A24]"
                  )}
                >
                  <span className="text-lg">🧾</span>
                  <p className="mt-1 text-xs font-black text-foreground">
                    Chia tiền
                  </p>
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Phòng trọ · Đi ăn
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGroupMode("fund");
                    setIcon("heart");
                  }}
                  className={cn(
                    "rounded-2xl border-2 border-b-4 p-3 text-left transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
                    groupMode === "fund"
                      ? "border-amber-500 border-b-amber-600 bg-[#FEF3C7] dark:bg-amber-950/50"
                      : "border-border border-b-[#DCD3C4] bg-card dark:border-b-[#151A24]"
                  )}
                >
                  <span className="text-lg">🏦</span>
                  <p className="mt-1 text-xs font-black text-foreground">
                    Quỹ chung
                  </p>
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Gia đình · Quỹ góp
                  </p>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="create-group-name"
                className="text-xs font-extrabold"
              >
                Tên nhóm
              </Label>
              <Input
                id="create-group-name"
                autoComplete="off"
                maxLength={60}
                placeholder={
                  groupMode === "fund"
                    ? "VD: Quỹ Gia đình, Quỹ ăn phòng 302..."
                    : "VD: Phòng trọ 302, Nhóm đi Đà Lạt..."
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={saving}
                className="h-11 font-extrabold"
              />
            </div>

            {groupMode === "fund" && (
              <div className="space-y-1">
                <Label
                  htmlFor="create-group-threshold"
                  className="text-xs font-extrabold"
                >
                  Cảnh báo khi quỹ xuống dưới (đ)
                </Label>
                <MoneyInput
                  id="create-group-threshold"
                  autoComplete="off"
                  value={lowThreshold}
                  onValueChange={setLowThreshold}
                  placeholder="500.000"
                  className="h-11 font-black tabular-nums"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold">Biểu tượng</Label>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {GROUP_ICON_OPTIONS.map((opt) => {
                  const active = icon === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setIcon(opt.key)}
                      className={cn(
                        "flex shrink-0 items-center gap-1.5 rounded-2xl border-2 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer",
                        active
                          ? "border-emerald-500 bg-[#E8FBF3] text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                          : "border-border bg-card text-muted-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-6 items-center justify-center rounded-lg",
                          opt.bgClass
                        )}
                      >
                        <GroupIconGlyph icon={opt.key} className="size-3.5" />
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="shrink-0 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
            <Button
              type="submit"
              size="lg"
              disabled={saving || name.trim().length < 2}
              className="w-full"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Tạo nhóm ngay
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
