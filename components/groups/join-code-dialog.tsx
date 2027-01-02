"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import {
  isValidInviteCodeFormat,
  normalizeInviteCode,
  type GroupDTO,
  type GroupPreviewDTO,
} from "@/src/lib/groups";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { GroupIconBadge } from "./group-icon";

interface JoinCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onJoined: (group: GroupDTO, alreadyJoined: boolean) => void;
}

export function JoinCodeDialog({
  open,
  onOpenChange,
  onJoined,
}: JoinCodeDialogProps) {
  const [rawCode, setRawCode] = React.useState("");
  const [preview, setPreview] = React.useState<GroupPreviewDTO | null>(null);
  const [loadingPreview, setLoadingPreview] = React.useState(false);
  const [joining, setJoining] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setRawCode("");
      setPreview(null);
      setErrorMessage(null);
      setLoadingPreview(false);
      setJoining(false);
    }
  }, [open]);

  const normalizedCode = normalizeInviteCode(rawCode);
  const isCodeValid = isValidInviteCodeFormat(normalizedCode);

  const fetchPreview = React.useCallback(async (codeToCheck: string) => {
    setErrorMessage(null);
    setPreview(null);
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/groups/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeToCheck }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[JoinCodeDialog] preview error:", data);
        setErrorMessage(
          toFriendlyErrorMessage(
            data?.error ?? { status: res.status },
            "Không tìm thấy nhóm với mã mời này."
          )
        );
        return;
      }
      setPreview(data as GroupPreviewDTO);
    } catch (err) {
      console.error("[JoinCodeDialog] preview network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa kiểm tra được mã mời, bạn thử lại nhé.")
      );
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  // Tự động tra cứu ngay khi người dùng nhập đủ 6 ký tự hợp lệ
  React.useEffect(() => {
    if (!open) return;
    if (normalizedCode.length === 6 && isCodeValid) {
      void fetchPreview(normalizedCode);
    } else {
      setPreview(null);
      setErrorMessage(null);
    }
  }, [open, normalizedCode, isCodeValid, fetchPreview]);

  async function handleJoin() {
    if (!isCodeValid) {
      setErrorMessage("Vui lòng nhập đủ 6 ký tự mã mời.");
      return;
    }

    setErrorMessage(null);
    setJoining(true);
    try {
      const res = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalizedCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.group) {
        console.error("[JoinCodeDialog] join error:", data);
        setErrorMessage(
          toFriendlyErrorMessage(
            data?.error ?? { status: res.status },
            "Chưa gia nhập được nhóm lúc này, bạn thử lại nhé."
          )
        );
        return;
      }

      onOpenChange(false);
      onJoined(data.group as GroupDTO, Boolean(data.alreadyJoined));
    } catch (err) {
      console.error("[JoinCodeDialog] join network error:", err);
      setErrorMessage(
        toFriendlyErrorMessage(err, "Chưa gia nhập được nhóm lúc này, bạn thử lại nhé.")
      );
    } finally {
      setJoining(false);
    }
  }

  const isFull =
    preview !== null &&
    !preview.alreadyJoined &&
    preview.memberCount >= preview.maxMembers;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <KeyRound className="size-5 text-[#10B981]" />
              <span>Nhập mã gia nhập nhóm</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Nhập mã mời 6 ký tự do bạn bè gửi để xem trước thông tin và vào nhóm ngay.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-4 px-4 py-2 md:px-6">
          <div className="space-y-1.5">
            <Label htmlFor="join-group-code" className="text-xs font-extrabold">
              Mã mời 6 ký tự
            </Label>
            <div className="flex gap-2">
              <Input
                id="join-group-code"
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={8}
                placeholder="VD: K7M9P2"
                value={rawCode}
                onChange={(e) => setRawCode(e.target.value.toUpperCase())}
                className="font-mono text-center text-lg font-black tracking-[0.25em] uppercase"
              />
              <Button
                type="button"
                variant="outline"
                disabled={!isCodeValid || loadingPreview}
                onClick={() => void fetchPreview(normalizedCode)}
                aria-label="Kiểm tra mã mời"
              >
                {loadingPreview ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Search className="size-4" />
                )}
              </Button>
            </div>
          </div>

          {errorMessage && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {loadingPreview && (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 py-6 text-xs font-medium text-muted-foreground dark:bg-slate-800/50">
              <Loader2 className="size-4 animate-spin text-emerald-600 dark:text-emerald-400" />
              Đang tìm nhóm...
            </div>
          )}

          {preview && !loadingPreview && (
            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-4 space-y-3 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex items-center gap-3">
                <GroupIconBadge icon={preview.icon} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-black text-foreground">
                    {preview.name}
                  </p>
                  {preview.description && (
                    <p className="truncate text-xs font-medium text-muted-foreground">
                      {preview.description}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="secondary"
                      className="rounded-full text-[11px] font-extrabold gap-1"
                    >
                      <Users className="size-3" />
                      {preview.memberCount} / {preview.maxMembers} thành viên
                    </Badge>
                    {preview.alreadyJoined && (
                      <Badge className="rounded-full bg-emerald-500 text-white hover:bg-emerald-500 text-[11px] font-extrabold gap-1">
                        <CheckCircle2 className="size-3" />
                        Bạn đã ở trong nhóm
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              {isFull && (
                <p className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                  Nhóm này đã đủ tối đa {preview.maxMembers} thành viên.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 z-10 flex gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
          <Button
            type="button"
            variant="outline"
            disabled={joining}
            onClick={() => onOpenChange(false)}
          >
            Đóng
          </Button>
          <Button
            type="button"
            variant="accent"
            size="lg"
            disabled={!preview || isFull || joining}
            onClick={() => void handleJoin()}
            className="flex-1"
          >
            {joining ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UserPlus className="size-4" />
            )}
            {preview?.alreadyJoined ? "Mở nhóm ngay" : "Gia nhập nhóm ngay"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
