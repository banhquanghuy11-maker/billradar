"use client";

import * as React from "react";
import { Check, Copy, Loader2, Share2 } from "lucide-react";
import { cn } from "cn";
import { playCoinTing } from "@/src/lib/chibi-sound";
import {
  buildGroupBillShareText,
  renderGroupBillCardPngBlob,
  type GroupBillCardPayload,
  type GroupBillQrRecipient,
} from "@/src/lib/group-bill-card-generator";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ShareGroupBillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payload: Omit<GroupBillCardPayload, "qrRecipient"> | null;
  recipientOptions: GroupBillQrRecipient[];
}

export function ShareGroupBillDialog({
  open,
  onOpenChange,
  payload,
  recipientOptions,
}: ShareGroupBillDialogProps) {
  const [selectedIdx, setSelectedIdx] = React.useState(0);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [pngBlob, setPngBlob] = React.useState<Blob | null>(null);
  const [rendering, setRendering] = React.useState(false);
  const [sharing, setSharing] = React.useState(false);
  const [copiedText, setCopiedText] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      // Ưu tiên chọn người nhận đầu tiên có sẵn STK ngân hàng
      const withBankIdx = recipientOptions.findIndex(
        (r) => Boolean(r.bankBin && r.bankAccountNo)
      );
      setSelectedIdx(withBankIdx >= 0 ? withBankIdx : 0);
      setCopiedText(false);
    }
  }, [open, recipientOptions]);

  const activeRecipient = recipientOptions[selectedIdx] ?? null;

  const fullPayload = React.useMemo<GroupBillCardPayload | null>(() => {
    if (!payload) return null;
    return {
      ...payload,
      qrRecipient: activeRecipient,
    };
  }, [payload, activeRecipient]);

  React.useEffect(() => {
    if (!open || !fullPayload) {
      setPreviewUrl(null);
      setPngBlob(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setRendering(true);

    renderGroupBillCardPngBlob(fullPayload)
      .then((blob) => {
        if (cancelled) return;
        setPngBlob(blob);
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setPngBlob(null);
          setPreviewUrl(null);
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, fullPayload]);

  if (!fullPayload) return null;

  async function handleShareOrDownload() {
    if (!fullPayload || sharing) return;
    setSharing(true);
    try {
      const blob = pngBlob ?? (await renderGroupBillCardPngBlob(fullPayload));
      const safeName = fullPayload.groupName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase();
      const fileName = `tingvi-chot-bill-${safeName || "nhom"}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        try {
          await navigator.share({
            title: `Chốt bill ${fullPayload.groupName}`,
            text: buildGroupBillShareText(fullPayload),
            files: [file],
          });
          playCoinTing();
          return;
        } catch {
          // Người dùng đóng bảng share hoặc trình duyệt không cho gửi file -> tải ảnh xuống
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      playCoinTing();
      window.dispatchEvent(
        new CustomEvent("tingvi:toast", {
          detail: { text: "Đã tải ảnh chốt bill — gửi thẳng vào Zalo ngay!" },
        })
      );
    } finally {
      setSharing(false);
    }
  }

  async function handleCopyText() {
    if (!fullPayload) return;
    const text = buildGroupBillShareText(fullPayload);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    playCoinTing();
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2 pr-12 md:px-5">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              Ảnh chốt bill gửi Zalo
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold text-muted-foreground">
              Gửi thẳng vào nhóm Zalo — bạn bè quét mã QR chuyển tiền ngay không cần tải app.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3 px-4 pb-3 md:px-5">
          {/* Chọn mã QR của người nhận nếu có nhiều chủ nợ */}
          {recipientOptions.length > 1 && (
            <div className="space-y-1">
              <p className="text-[11px] font-extrabold text-muted-foreground">
                Gắn mã VietQR của:
              </p>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {recipientOptions.map((r, idx) => (
                  <button
                    key={`${r.name}-${idx}`}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={cn(
                      "min-h-8 shrink-0 rounded-full border-2 px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer",
                      selectedIdx === idx
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-border bg-card text-foreground"
                    )}
                  >
                    {r.name}
                    {r.bankBin && r.bankAccountNo ? " · QR" : ""}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Xem trước ảnh 1080×1350 */}
          <div className="flex min-h-[280px] items-center justify-center overflow-hidden rounded-2xl border-2 border-border bg-muted/35 p-2">
            {rendering || !previewUrl ? (
              <div className="flex flex-col items-center gap-2 py-12 text-xs font-bold text-muted-foreground">
                <Loader2 className="size-6 animate-spin text-emerald-500" />
                <span>Đang tạo ảnh chốt bill kèm VietQR...</span>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`Ảnh chốt bill ${fullPayload.groupName}`}
                className="max-h-[420px] w-auto rounded-xl object-contain shadow-sm"
              />
            )}
          </div>
        </div>

        <div className="shrink-0 space-y-2 border-t-2 border-border bg-popover/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:px-5">
          <Button
            type="button"
            size="lg"
            disabled={rendering || sharing}
            onClick={() => void handleShareOrDownload()}
            className="w-full"
          >
            {sharing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Share2 className="size-4" />
            )}
            <span>Chia sẻ / Tải ảnh gửi Zalo</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleCopyText()}
            className="w-full"
          >
            {copiedText ? (
              <Check className="size-4 text-emerald-600" />
            ) : (
              <Copy className="size-4" />
            )}
            <span>
              {copiedText ? "Đã sao chép tin nhắn!" : "Copy tin nhắn chốt bill"}
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
