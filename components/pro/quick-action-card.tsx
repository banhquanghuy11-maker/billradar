"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Crown, Loader2, XCircle } from "lucide-react";
import { formatVND } from "@/src/lib/billing-date";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface QuickActionCardProps {
  token: string;
  action: "approve" | "reject";
  /** Link trang từ chối có chữ ký riêng (chỉ có khi token hiện tại là approve) */
  rejectHref?: string | null;
  order: {
    transferCode: string;
    amount: number;
    planName: string;
    buyerName: string;
    buyerEmail: string;
    statusLabel: string;
    createdAtLabel: string;
  };
}

type Phase = "confirm" | "done";

export function QuickActionCard({
  token,
  action,
  rejectHref,
  order,
}: QuickActionCardProps) {
  const mode = action;
  const [note, setNote] = React.useState("Chưa thấy tiền vào tài khoản");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [phase, setPhase] = React.useState<Phase>("confirm");
  const [resultAction, setResultAction] = React.useState<"approve" | "reject">(action);
  const [resultMessage, setResultMessage] = React.useState<string>("");

  async function handleSubmit(target: "approve" | "reject") {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/pro/quick-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          note: target === "reject" ? note.trim() : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Không thể xử lý đơn lúc này.");
        return;
      }
      setResultAction(json.action === "reject" ? "reject" : "approve");
      setResultMessage(json.message || "");
      setPhase("done");
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  if (phase === "done") {
    const approved = resultAction === "approve";
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-b-4 bg-card p-6 text-center">
        <TingViMascot className="size-20" animated={approved} />
        <span
          className={
            approved
              ? "flex size-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm"
              : "flex size-14 items-center justify-center rounded-full bg-rose-500 text-white shadow-sm"
          }
        >
          {approved ? <CheckCircle2 className="size-8" /> : <XCircle className="size-8" />}
        </span>
        <div className="space-y-1">
          <h1 className="text-xl font-black text-foreground">
            {approved ? "Đã duyệt TingVí Pro thành công!" : "Đã từ chối đơn"}
          </h1>
          <p className="text-sm font-semibold leading-relaxed text-muted-foreground">
            {resultMessage}
          </p>
        </div>
        <Link
          href="/admin?tab=pro"
          className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}
        >
          Mở Trang Quản trị
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-3xl border-2 border-b-4 border-amber-200 bg-card p-5 dark:border-amber-900/70">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-pink-500 text-white shadow-sm">
          <Crown className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-base font-black text-foreground">Duyệt nhanh đơn TingVí Pro</h1>
          <p className="text-xs font-semibold text-muted-foreground">
            {order.statusLabel} · Tạo lúc {order.createdAtLabel}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 py-4 text-center dark:border-emerald-900/70 dark:bg-emerald-950/30">
        <p className="text-xs font-bold text-muted-foreground">Số tiền cần đối soát</p>
        <p className="text-3xl font-black tabular-nums text-emerald-600 dark:text-emerald-400">
          {formatVND(order.amount)}
        </p>
      </div>

      <div className="space-y-2 rounded-2xl border-2 bg-muted/25 p-3 text-sm">
        <div className="flex items-start justify-between gap-3">
          <span className="font-semibold text-muted-foreground">Nội dung CK</span>
          <span className="text-right font-mono font-black text-pink-600 dark:text-pink-400">
            {order.transferCode}
          </span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="font-semibold text-muted-foreground">Gói đăng ký</span>
          <span className="text-right font-extrabold text-foreground">{order.planName}</span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="font-semibold text-muted-foreground">Người mua</span>
          <span className="min-w-0 text-right">
            <span className="block truncate font-extrabold text-foreground">{order.buyerName}</span>
            <span className="block truncate text-xs font-semibold text-muted-foreground">
              {order.buyerEmail}
            </span>
          </span>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">{error}</AlertDescription>
        </Alert>
      )}

      {mode === "approve" ? (
        <div className="space-y-2.5">
          <Button
            type="button"
            size="lg"
            disabled={submitting}
            onClick={() => void handleSubmit("approve")}
            className="min-h-14 w-full text-base"
          >
            {submitting ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <CheckCircle2 className="size-5" />
            )}
            Xác nhận tiền đã về — Duyệt Pro ngay
          </Button>
          {rejectHref && (
            <p className="text-center text-xs font-semibold text-muted-foreground">
              <a
                href={rejectHref}
                className="inline-flex min-h-11 items-center font-extrabold text-rose-600 underline underline-offset-2 dark:text-rose-400"
              >
                Chưa thấy tiền? Từ chối đơn
              </a>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="quick-reject-note" className="text-xs font-extrabold">
              Lý do từ chối (tùy chọn)
            </Label>
            <Input
              id="quick-reject-note"
              value={note}
              maxLength={240}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
              className="text-base"
            />
          </div>
          <Button
            type="button"
            size="lg"
            variant="destructive"
            disabled={submitting}
            onClick={() => void handleSubmit("reject")}
            className="min-h-14 w-full text-base"
          >
            {submitting ? <Loader2 className="size-5 animate-spin" /> : <XCircle className="size-5" />}
            Xác nhận Từ chối đơn
          </Button>
        </div>
      )}
    </div>
  );
}
