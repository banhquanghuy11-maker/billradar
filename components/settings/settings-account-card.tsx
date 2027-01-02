"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CalendarSync,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Loader2,
  MessageSquareHeart,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

interface SettingsAccountCardProps {
  isPro: boolean;
  isAdmin: boolean;
  exporting: "csv" | "json" | null;
  onOpenCalendarSync: () => void;
  onExport: (format: "csv" | "json") => void;
  onDeleteAccount: (confirmText: string) => Promise<{ ok: boolean; error?: string }>;
}

export function SettingsAccountCard({
  isPro,
  isAdmin,
  exporting,
  onOpenCalendarSync,
  onExport,
  onDeleteAccount,
}: SettingsAccountCardProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  async function handleConfirmDelete() {
    if (deleteConfirmText.trim() !== "XOA") {
      setDeleteError('Vui lòng nhập chính xác chữ "XOA" để xác nhận.');
      return;
    }
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      const res = await onDeleteAccount(deleteConfirmText.trim());
      if (!res.ok) {
        setDeleteError(res.error || "Không thể xóa tài khoản lúc này.");
        return;
      }
      setDeleteDialogOpen(false);
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <>
      {/* Lịch & Sao lưu */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex size-8 items-center justify-center rounded-xl border-2 border-sky-200 bg-sky-50 text-[#1CB0F6] dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
              <CalendarSync className="size-4" />
            </span>
            <span>Lịch &amp; Sao lưu</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <Button
            type="button"
            variant="accent"
            size="lg"
            onClick={onOpenCalendarSync}
            className="w-full"
          >
            <CalendarSync className="size-4.5" />
            <span>Đồng bộ Lịch</span>
            {!isPro && <ProCrownBadge size="xs" />}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => onExport("csv")}
            disabled={exporting !== null}
            className="w-full"
          >
            {exporting === "csv" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>Xuất Excel</span>
            {!isPro && <ProCrownBadge size="xs" />}
          </Button>
        </CardContent>
      </Card>

      {/* Hỗ trợ & Góp ý */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex size-8 items-center justify-center rounded-xl border-2 border-emerald-200 bg-emerald-50 text-[#10B981] dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
              <MessageSquareHeart className="size-4" />
            </span>
            <span>Hỗ trợ &amp; Góp ý</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("tingvi:open-feedback"))
            }
          >
            <MessageSquareHeart className="size-4" />
            Góp ý / Báo lỗi
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("tingvi:open-help", {
                  detail: { tab: "install" },
                })
              )
            }
          >
            <Smartphone className="size-4" />
            Tải app
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("tingvi:open-help", { detail: { tab: "guide" } })
              )
            }
          >
            <BookOpen className="size-4 text-emerald-600 dark:text-emerald-400" />
            Cách dùng nhanh
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("tingvi:open-onboarding"))
            }
          >
            <RotateCcw className="size-4" />
            Xem lại chào mừng
          </Button>
        </CardContent>
      </Card>

      {/* Lối vào Trang Quản trị — CHỈ hiển thị cho Admin */}
      {isAdmin && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-xl border-2 border-violet-200 bg-violet-50 text-[#8B5CF6] dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300">
                <ShieldCheck className="size-4" />
              </span>
              <span>Quản trị hệ thống</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/admin"
              className={buttonVariants({ variant: "accent", size: "sm" })}
            >
              <ShieldCheck className="size-4" />
              Mở Trung tâm Quản trị
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Tài khoản & Pháp lý */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <HelpCircle className="size-4 text-primary" />
            <span>Tài khoản &amp; Pháp lý</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Link
              href="/privacy"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              Chính sách bảo mật
            </Link>
            <Link
              href="/terms"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <FileText className="size-4 text-rose-500 dark:text-rose-400" />
              Điều khoản sử dụng
            </Link>
          </div>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                setDeleteConfirmText("");
                setDeleteError(null);
                setDeleteDialogOpen(true);
              }}
            >
              <Trash2 className="size-4" />
              Xóa tài khoản
            </Button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => onExport("json")}
              className="text-xs font-bold text-muted-foreground/80 underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50 cursor-pointer"
            >
              {exporting === "json"
                ? "Đang tải..."
                : "Tải bản sao lưu dự phòng"}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Hộp thoại xác nhận xóa tài khoản */}
      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!deletingAccount) {
            setDeleteDialogOpen(open);
            if (!open) {
              setDeleteConfirmText("");
              setDeleteError(null);
            }
          }
        }}
      >
        <DialogContent className="md:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="size-5 shrink-0" />
              <span>Xóa tài khoản vĩnh viễn</span>
            </DialogTitle>
            <DialogDescription>
              Toàn bộ khoản chi, lịch sử đóng tiền và cài đặt của bạn sẽ bị xóa
              vĩnh viễn.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto overscroll-y-contain py-2">
            {deleteError && (
              <Alert variant="destructive" className="rounded-2xl">
                <AlertCircle className="size-4" />
                <AlertTitle className="sr-only">Lỗi</AlertTitle>
                <AlertDescription className="text-xs font-bold">
                  {deleteError}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label
                htmlFor="confirm-delete-account"
                className="text-xs font-extrabold text-foreground"
              >
                Nhập chữ{" "}
                <span className="rounded-lg bg-rose-100 px-1.5 py-0.5 font-mono text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  XOA
                </span>{" "}
                để xác nhận:
              </Label>
              <Input
                id="confirm-delete-account"
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="Nhập XOA"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                disabled={deletingAccount}
              />
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 z-10 border-t-2 bg-popover/95 pt-3 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))]">
            <Button
              type="button"
              variant="outline"
              disabled={deletingAccount}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingAccount || deleteConfirmText.trim() !== "XOA"}
              onClick={() => void handleConfirmDelete()}
            >
              {deletingAccount && <Loader2 className="size-4 animate-spin" />}
              Xóa vĩnh viễn
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
