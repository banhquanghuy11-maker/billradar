"use client";

import * as React from "react";
import { AlertCircle, Loader2, Plus } from "lucide-react";
import { cn } from "cn";
import {
  GROUP_ICON_OPTIONS,
  type GroupDTO,
  type GroupIconKey,
} from "@/src/lib/groups";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const [description, setDescription] = React.useState("");
  const [icon, setIcon] = React.useState<GroupIconKey>("home");
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setIcon("home");
      setErrorMessage(null);
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (name.trim().length < 2) {
      setErrorMessage("Tên nhóm cần có ít nhất 2 ký tự.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          icon,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.code === "PRO_REQUIRED") {
        onProRequired?.();
        return;
      }
      if (!res.ok || !data.group) {
        setErrorMessage(data.error || "Không thể tạo nhóm mới.");
        return;
      }

      onOpenChange(false);
      onCreated(data.group as GroupDTO);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">
              Tạo nhóm chung mới
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Tạo nhóm phòng trọ, gia đình hoặc share gói (tối đa 10 người) và nhận ngay mã mời 6 ký tự.
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 py-2 md:px-6">
            {errorMessage && (
              <Alert variant="destructive" className="rounded-2xl border-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs font-bold">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {/* Chọn biểu tượng nhóm */}
            <div className="space-y-2">
              <Label className="text-xs font-extrabold">
                Chọn biểu tượng nhóm
              </Label>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-4">
                {GROUP_ICON_OPTIONS.map((opt) => {
                  const active = icon === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setIcon(opt.key)}
                      className={cn(
                        "flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 p-2 text-center transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                        active
                          ? "border-emerald-500 border-b-emerald-600 bg-emerald-50/80 text-foreground dark:bg-emerald-950/40"
                          : "border-border border-b-slate-300 bg-card text-muted-foreground hover:text-foreground dark:border-b-slate-700"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-8 items-center justify-center rounded-xl",
                          opt.bgClass
                        )}
                      >
                        <GroupIconGlyph icon={opt.key} className="size-4" />
                      </span>
                      <span className="text-[11px] font-extrabold leading-tight">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-group-name" className="text-xs font-extrabold">
                Tên nhóm *
              </Label>
              <Input
                id="create-group-name"
                maxLength={60}
                placeholder="VD: Phòng trọ 302, Nhóm Netflix 4 bạn..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={saving}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-group-desc" className="text-xs font-extrabold">
                Mô tả ngắn (tùy chọn)
              </Label>
              <Input
                id="create-group-desc"
                maxLength={160}
                placeholder="VD: Chia tiền phòng, điện nước, Wifi hàng tháng"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 flex gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={saving || name.trim().length < 2}
              className="flex-1"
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
