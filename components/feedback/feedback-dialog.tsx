"use client";

import * as React from "react";
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Lightbulb,
  Loader2,
  MessageSquareHeart,
  Send,
} from "lucide-react";
import { cn } from "cn";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type FeedbackCategoryOption = "bug" | "feature" | "other";

const CATEGORY_CHIPS: Array<{
  value: FeedbackCategoryOption;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}> = [
  {
    value: "bug",
    label: "Báo lỗi",
    icon: Bug,
    activeClass:
      "border-rose-600 border-b-rose-700 bg-rose-500 text-white",
  },
  {
    value: "feature",
    label: "Góp ý tính năng",
    icon: Lightbulb,
    activeClass:
      "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white",
  },
  {
    value: "other",
    label: "Khác",
    icon: MessageSquareHeart,
    activeClass:
      "border-pink-600 border-b-pink-700 bg-pink-500 text-white",
  },
];

const MIN_CHARS = 10;
const MAX_CHARS = 1000;

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FeedbackDialog({ open, onOpenChange }: FeedbackDialogProps) {
  const [category, setCategory] =
    React.useState<FeedbackCategoryOption>("feature");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setErrorMessage(null);
      setSubmitted(false);
    }
  }, [open]);

  const trimmedLen = message.trim().length;
  const canSubmit =
    !submitting && trimmedLen >= MIN_CHARS && trimmedLen <= MAX_CHARS;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (trimmedLen < MIN_CHARS) {
      setErrorMessage(
        `Vui lòng nhập ít nhất ${MIN_CHARS} ký tự để TingVí nắm rõ ý của bạn nhé.`
      );
      return;
    }

    if (trimmedLen > MAX_CHARS) {
      setErrorMessage(`Nội dung tối đa ${MAX_CHARS} ký tự.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: message.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(
          data.error ||
            (res.status === 429
              ? "Bạn gửi quá nhanh rồi, vui lòng đợi vài phút rồi thử lại nhé!"
              : "Không thể gửi góp ý lúc này. Vui lòng thử lại sau.")
        );
        return;
      }

      setSubmitted(true);
      setMessage("");
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Kiểm tra mạng và thử lại nhé!");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-pink-50 ring-2 ring-pink-200 dark:bg-pink-950/50 dark:ring-pink-800">
                <TingViMascot className="size-8" />
              </div>
              <div>
                <DialogTitle className="text-lg font-black">
                  Góp ý &amp; Báo lỗi TingVí
                </DialogTitle>
                <DialogDescription className="text-xs font-semibold">
                  Mọi ý kiến của bạn đều giúp TingVí ngày càng mượt và hữu ích hơn!
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center gap-3 px-5 py-8 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="size-8" />
            </div>
            <h3 className="text-lg font-black text-foreground">
              TingVí đã nhận được góp ý!
            </h3>
            <p className="max-w-xs text-xs font-semibold leading-relaxed text-muted-foreground">
              Cảm ơn bạn rất nhiều vì đã dành thời gian chia sẻ. Đội ngũ phát triển sẽ xem và phản hồi sớm nhất có thể.
            </p>
            <Button
              type="button"
              size="lg"
              className="mt-2 w-full sm:w-auto"
              onClick={() => onOpenChange(false)}
            >
              Đóng cửa sổ
            </Button>
          </div>
        ) : (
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

              {/* Chọn loại góp ý nhanh */}
              <div className="space-y-2">
                <Label className="text-xs font-extrabold">
                  Bạn muốn gửi loại nào?
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORY_CHIPS.map((chip) => {
                    const active = category === chip.value;
                    const Icon = chip.icon;
                    return (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => setCategory(chip.value)}
                        className={cn(
                          "inline-flex min-h-11 flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl border-2 border-b-4 px-2 py-2 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                          active
                            ? chip.activeClass
                            : "border-border border-b-slate-300 bg-card text-muted-foreground hover:text-foreground dark:border-b-slate-700"
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span className="truncate">{chip.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ô nhập nội dung */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="feedback-message"
                    className="text-xs font-extrabold"
                  >
                    Nội dung chi tiết
                  </Label>
                  <span
                    className={cn(
                      "text-[11px] font-bold tabular-nums",
                      trimmedLen > MAX_CHARS
                        ? "text-destructive"
                        : trimmedLen >= MIN_CHARS
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground"
                    )}
                  >
                    {trimmedLen} / {MAX_CHARS}
                  </span>
                </div>

                <Textarea
                  id="feedback-message"
                  rows={5}
                  maxLength={MAX_CHARS}
                  placeholder={
                    category === "bug"
                      ? "Mô tả lỗi bạn gặp (bạn đang ở màn hình nào, bấm nút gì thì xảy ra lỗi)..."
                      : category === "feature"
                        ? "Chia sẻ tính năng bạn mong muốn có thêm trên TingVí..."
                        : "Nhập lời nhắn của bạn tới TingVí (tối thiểu 10 ký tự)..."
                  }
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={submitting}
                  className="min-h-[128px] resize-none text-base md:text-sm"
                  required
                />
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Tối thiểu {MIN_CHARS} ký tự. Email tài khoản của bạn sẽ được đính kèm để TingVí tiện phản hồi lại.
                </p>
              </div>
            </div>

            {/* Nút gửi cố định ở đáy Bottom Sheet */}
            <div className="sticky bottom-0 z-10 flex gap-2 border-t-2 bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:px-6 md:py-4">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => onOpenChange(false)}
                className="shrink-0"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={!canSubmit}
                className="flex-1"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
                Gửi góp ý ngay
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
