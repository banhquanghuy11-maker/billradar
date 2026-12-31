"use client";

import * as React from "react";
import {
  AlertCircle,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { cn } from "cn";
import {
  AVATAR_PRESETS,
  type AvatarPresetId,
} from "@/src/lib/avatar-presets";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TingViAvatarPresetSvg } from "./tingvi-avatar-svgs";
import { UserAvatar } from "./user-avatar";

const TARGET_DIMENSION = 400;
const ALLOWED_INPUT_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Dùng HTML5 Canvas cắt vuông chính giữa (center square crop), thu nhỏ về 400x400px
 * và nén sang WebP (hoặc JPEG dự phòng) ngay trên trình duyệt để ảnh chụp 5–10MB tải lên siêu nhanh.
 */
async function cropAndCompressSquareAvatar(file: File): Promise<{
  blob: Blob;
  previewUrl: string;
  mimeType: string;
  ext: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Không thể đọc tệp ảnh này."));
      el.src = objectUrl;
    });

    const minSide = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.floor((img.naturalWidth - minSide) / 2);
    const sy = Math.floor((img.naturalHeight - minSide) / 2);

    const canvas = document.createElement("canvas");
    canvas.width = TARGET_DIMENSION;
    canvas.height = TARGET_DIMENSION;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Trình duyệt không hỗ trợ xử lý ảnh Canvas.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      sx,
      sy,
      minSide,
      minSide,
      0,
      0,
      TARGET_DIMENSION,
      TARGET_DIMENSION
    );

    const tryExport = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => {
        canvas.toBlob((blob) => resolve(blob), type, quality);
      });

    let blob = await tryExport("image/webp", 0.86);
    let mimeType = "image/webp";
    let ext = "webp";

    if (!blob || blob.type !== "image/webp") {
      blob = await tryExport("image/jpeg", 0.86);
      mimeType = "image/jpeg";
      ext = "jpg";
    }

    if (!blob) {
      throw new Error("Không thể nén ảnh đại diện.");
    }

    const previewUrl = URL.createObjectURL(blob);
    return { blob, previewUrl, mimeType, ext };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface AvatarPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentAvatarUrl: string | null;
  googleAvatarUrl: string | null;
  displayName: string;
  userId: string;
  onAvatarChanged: (nextAvatarUrl: string | null, message: string) => void;
}

export function AvatarPickerDialog({
  open,
  onOpenChange,
  currentAvatarUrl,
  googleAvatarUrl,
  displayName,
  userId,
  onAvatarChanged,
}: AvatarPickerDialogProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [preparedBlob, setPreparedBlob] = React.useState<{
    blob: Blob;
    previewUrl: string;
    mimeType: string;
    ext: string;
  } | null>(null);
  const [processingFile, setProcessingFile] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [savingPresetId, setSavingPresetId] = React.useState<string | null>(
    null
  );
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open && preparedBlob) {
      URL.revokeObjectURL(preparedBlob.previewUrl);
      setPreparedBlob(null);
    }
    if (open) {
      setErrorMessage(null);
    }
  }, [open, preparedBlob]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMessage(null);
    if (!ALLOWED_INPUT_TYPES.includes(file.type)) {
      setErrorMessage(
        "Vui lòng chọn ảnh định dạng JPG, PNG hoặc WebP."
      );
      return;
    }

    setProcessingFile(true);
    try {
      const processed = await cropAndCompressSquareAvatar(file);
      if (preparedBlob) {
        URL.revokeObjectURL(preparedBlob.previewUrl);
      }
      setPreparedBlob(processed);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể xử lý ảnh đã chọn."
      );
    } finally {
      setProcessingFile(false);
    }
  }

  async function handleUploadPreparedPhoto() {
    if (!preparedBlob) return;
    setErrorMessage(null);
    setSaving(true);
    try {
      const formData = new FormData();
      const uploadFile = new File(
        [preparedBlob.blob],
        `avatar.${preparedBlob.ext}`,
        { type: preparedBlob.mimeType }
      );
      formData.append("file", uploadFile);

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.avatarUrl) {
        setErrorMessage(
          data.error || "Không thể tải ảnh đại diện lên. Vui lòng thử lại."
        );
        return;
      }

      onOpenChange(false);
      onAvatarChanged(
        data.avatarUrl as string,
        "Đã cập nhật ảnh đại diện mới thành công!"
      );
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi tải ảnh lên.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectAvatarValue(
    nextValue: AvatarPresetId | string | null,
    successText: string,
    keyId: string
  ) {
    setErrorMessage(null);
    setSavingPresetId(keyId);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_url: nextValue }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || "Không thể đổi ảnh đại diện.");
        return;
      }

      onOpenChange(false);
      onAvatarChanged(nextValue, successText);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ khi đổi ảnh đại diện.");
    } finally {
      setSavingPresetId(null);
    }
  }

  const busy = saving || savingPresetId !== null || processingFile;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 pb-0 md:p-0 md:max-w-lg overflow-hidden">
        <div className="shrink-0 px-4 pt-1 pb-2 pr-12 md:px-6 md:pt-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Camera className="size-5 text-primary" />
              <span>Đổi ảnh đại diện</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold">
              Tải ảnh thật từ điện thoại (tự cắt vuông 400×400 cực nhanh) hoặc chọn 1 trong 6 linh vật TingVí siêu đáng yêu!
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain space-y-5 px-4 py-2 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pb-6">
          {errorMessage && (
            <Alert variant="destructive" className="rounded-2xl border-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-bold">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* 1. Tải ảnh từ máy kèm xem trước ảnh tròn */}
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4 space-y-3 dark:border-emerald-900/70 dark:bg-emerald-950/25">
            <div className="flex items-center gap-3.5">
              <UserAvatar
                avatarUrl={preparedBlob ? preparedBlob.previewUrl : currentAvatarUrl}
                fallbackGoogleAvatar={preparedBlob ? null : googleAvatarUrl}
                displayName={displayName}
                seed={userId}
                size="xl"
                showStreakBadge={false}
              />

              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-black text-foreground">
                  Tải ảnh từ máy của bạn
                </p>
                <p className="text-[11px] font-semibold text-muted-foreground leading-snug">
                  Tự động cắt vuông chính giữa và nén gọn nhẹ (&lt; 2MB), hỗ trợ JPG, PNG, WebP.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={preparedBlob ? "outline" : "default"}
                    size="sm"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {processingFile ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="size-3.5" />
                    )}
                    {preparedBlob ? "Chọn ảnh khác" : "Chọn ảnh từ máy"}
                  </Button>

                  {preparedBlob && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleUploadPreparedPhoto()}
                    >
                      {saving ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Upload className="size-3.5" />
                      )}
                      Lưu ảnh này
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Lưới 6 Linh vật SVG TingVí độc quyền (bấm chọn 1 chạm) */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-muted-foreground">
              <Sparkles className="size-3.5 text-amber-500" />
              <span>6 Linh vật TingVí độc quyền (1 chạm)</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {AVATAR_PRESETS.map((preset) => {
                const isSelected = currentAvatarUrl === preset.id;
                const isSavingThis = savingPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleSelectAvatarValue(
                        preset.id,
                        `Đã đổi sang linh vật "${preset.label}"!`,
                        preset.id
                      )
                    }
                    className={cn(
                      "relative flex flex-col items-center gap-1.5 rounded-2xl border-2 border-b-4 p-2.5 text-center transition-all active:translate-y-0.5 active:border-b-2 disabled:opacity-60 cursor-pointer",
                      isSelected
                        ? "border-emerald-500 border-b-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40"
                        : "border-border border-b-slate-300 bg-card hover:border-emerald-300 dark:border-b-slate-700"
                    )}
                  >
                    <div className="relative size-16 overflow-hidden rounded-full ring-2 ring-white shadow-xs dark:ring-slate-800">
                      <TingViAvatarPresetSvg preset={preset.id} />
                      {isSavingThis && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                          <Loader2 className="size-5 animate-spin text-white" />
                        </div>
                      )}
                    </div>

                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                        <Check className="size-3 stroke-[3]" />
                      </span>
                    )}

                    <span className="text-xs font-extrabold text-foreground leading-tight">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Dùng ảnh Google (nếu có) hoặc Về mặc định */}
          <div className="flex flex-wrap gap-2 pt-1">
            {googleAvatarUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() =>
                  void handleSelectAvatarValue(
                    googleAvatarUrl,
                    "Đã chuyển về ảnh đại diện Google!",
                    "google"
                  )
                }
                className="flex-1"
              >
                {savingPresetId === "google" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={googleAvatarUrl}
                    alt="Google"
                    referrerPolicy="no-referrer"
                    className="size-4 rounded-full object-cover"
                  />
                )}
                Dùng ảnh Google
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                void handleSelectAvatarValue(
                  null,
                  "Đã đưa ảnh đại diện về mặc định.",
                  "reset"
                )
              }
              className="flex-1"
            >
              {savingPresetId === "reset" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RotateCcw className="size-3.5" />
              )}
              Về mặc định
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
