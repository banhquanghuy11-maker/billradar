"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Laptop,
  Loader2,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import {
  usePwaInstall,
  type InAppBrowserType,
  type InstallPlatform,
} from "@/hooks/use-pwa-install";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const IN_APP_BROWSER_NAMES: Record<Exclude<InAppBrowserType, null>, string> = {
  zalo: "Zalo",
  messenger: "Messenger",
  facebook: "Facebook",
};

/** Hình minh họa SVG mô phỏng 3 bước cài Safari trên iPhone */
function IosStepIllustration({ step }: { step: 1 | 2 | 3 }) {
  if (step === 1) {
    return (
      <svg
        viewBox="0 0 180 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-20 w-full max-w-[164px] shrink-0"
      >
        <rect x="6" y="6" width="168" height="84" rx="16" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2.5" />
        {/* URL bar mock */}
        <rect x="20" y="18" width="140" height="16" rx="8" fill="#E2E8F0" />
        <rect x="52" y="23" width="76" height="6" rx="3" fill="#94A3B8" />
        {/* Safari bottom bar */}
        <rect x="14" y="54" width="152" height="28" rx="10" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
        <path d="M34 68H44M136 68H146" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
        {/* Highlight circle around Share icon */}
        <circle cx="90" cy="68" r="16" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.5" />
        {/* Share icon: square + up arrow */}
        <rect x="83" y="65" width="14" height="11" rx="2.5" stroke="#059669" strokeWidth="2.2" />
        <path d="M90 58V69M90 58L86 62M90 58L94 62" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (step === 2) {
    return (
      <svg
        viewBox="0 0 180 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-20 w-full max-w-[164px] shrink-0"
      >
        <rect x="6" y="6" width="168" height="84" rx="16" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2.5" />
        {/* Sheet handle */}
        <rect x="74" y="13" width="32" height="4" rx="2" fill="#CBD5E1" />
        {/* First muted row */}
        <rect x="18" y="24" width="144" height="18" rx="7" fill="#E2E8F0" />
        {/* Highlighted "Thêm vào Màn hình chính" row */}
        <rect x="18" y="48" width="144" height="32" rx="10" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.5" />
        <rect x="28" y="56" width="16" height="16" rx="4" fill="#10B981" />
        <path d="M36 60V68M32 64H40" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="52" y="59" width="78" height="5" rx="2.5" fill="#047857" />
        <rect x="52" y="67" width="54" height="4" rx="2" fill="#34D399" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 180 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-20 w-full max-w-[164px] shrink-0"
    >
      <rect x="6" y="6" width="168" height="84" rx="16" fill="#FFFDF9" stroke="#CBD5E1" strokeWidth="2.5" />
      {/* Mini app icons grid */}
      <rect x="22" y="22" width="26" height="26" rx="8" fill="#E2E8F0" />
      <rect x="132" y="22" width="26" height="26" rx="8" fill="#E2E8F0" />
      {/* Highlighted TingVi Home Screen App Icon */}
      <rect x="68" y="18" width="44" height="44" rx="13" fill="#10B981" stroke="#047857" strokeWidth="2.8" />
      {/* Mini smile inside app icon */}
      <circle cx="83" cy="37" r="2.8" fill="#0F172A" />
      <circle cx="97" cy="37" r="2.8" fill="#0F172A" />
      <path d="M85 45C87.5 48.5 92.5 48.5 95 45" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
      {/* Little notification badge */}
      <circle cx="110" cy="20" r="8" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="2" />
      <text x="110" y="23.5" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="900">1</text>
      {/* Label TingVí */}
      <text x="90" y="77" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="800">TingVí</text>
    </svg>
  );
}

const PLATFORM_TABS: Array<{
  value: InstallPlatform;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "ios", label: "iPhone (iOS)", icon: Smartphone },
  { value: "android", label: "Android", icon: Smartphone },
  { value: "desktop", label: "Máy tính", icon: Laptop },
];

export function PwaInstallGuide() {
  const {
    mounted,
    platform,
    inAppBrowser,
    isStandalone,
    justInstalled,
    canNativeInstall,
    triggerNativeInstall,
  } = usePwaInstall();

  const [activeTab, setActiveTab] = React.useState<InstallPlatform>("ios");
  const [installing, setInstalling] = React.useState(false);
  const [copiedUrl, setCopiedUrl] = React.useState(false);
  const [installMessage, setInstallMessage] = React.useState<string | null>(
    null
  );

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Fallback
    }
  }

  // Tự động chọn sẵn tab đúng với thiết bị đang mở
  React.useEffect(() => {
    if (mounted) {
      setActiveTab(platform);
    }
  }, [mounted, platform]);

  async function handleOneTapInstall() {
    setInstalling(true);
    setInstallMessage(null);
    try {
      const outcome = await triggerNativeInstall();
      if (outcome === "accepted") {
        setInstallMessage("Tuyệt vời! TingVí đang được cài ra màn hình chính của bạn.");
      } else if (outcome === "dismissed") {
        setInstallMessage("Bạn đã đóng hộp thoại cài đặt. Có thể bấm lại bất cứ lúc nào!");
      }
    } finally {
      setInstalling(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Cảnh báo nổi bật nếu mở bên trong trình duyệt của Zalo / Messenger / Facebook */}
      {inAppBrowser && (
        <Alert className="rounded-2xl border-2 border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="font-black text-sm">
            Đang mở trong trình duyệt {IN_APP_BROWSER_NAMES[inAppBrowser]}!
          </AlertTitle>
          <AlertDescription className="space-y-2 text-xs font-semibold leading-relaxed">
            <p>
              Hãy bấm dấu{" "}
              <strong className="rounded bg-amber-200/80 px-1.5 py-0.5 text-amber-950 dark:bg-amber-900 dark:text-amber-100">
                •••
              </strong>{" "}
              ở góc trên → chọn{" "}
              <strong>
                {platform === "ios"
                  ? "Mở bằng Safari"
                  : "Mở bằng Chrome"}
              </strong>{" "}
              trước khi cài nhé!
            </p>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void handleCopyLink()}
              className="border-amber-300 border-b-amber-400 bg-white text-amber-950"
            >
              {copiedUrl ? (
                <>
                  <Check className="size-3.5 text-emerald-600" />
                  Đã sao chép link!
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  Sao chép link
                </>
              )}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Trạng thái đã cài app sẵn */}
      {(isStandalone || justInstalled) && (
        <Alert className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertTitle className="font-extrabold text-sm">
            TingVí đã được cài trên máy!
          </AlertTitle>
          <AlertDescription className="text-xs font-semibold">
            Bạn đang mở TingVí dưới dạng ứng dụng màn hình chính và có thể bật chuông nhắc Web Push trong Cài đặt.
          </AlertDescription>
        </Alert>
      )}

      {/* Nút cài đặt 1 chạm 3D nếu Android / Máy tính hỗ trợ beforeinstallprompt */}
      {canNativeInstall && (
        <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-pink-50 p-3.5 text-center space-y-2.5 dark:border-emerald-900 dark:from-emerald-950/30 dark:via-card dark:to-pink-950/20">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
            <Sparkles className="size-3.5 text-amber-500" />
            Thiết bị của bạn hỗ trợ cài đặt nhanh!
          </p>
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => void handleOneTapInstall()}
            disabled={installing}
          >
            {installing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Cài TingVí ngay (1 chạm)
          </Button>
          {installMessage && (
            <p className="text-xs font-semibold text-muted-foreground">
              {installMessage}
            </p>
          )}
        </div>
      )}

      {/* 3 Tab chọn nền tảng */}
      <div
        role="tablist"
        aria-label="Chọn loại thiết bị"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 bg-muted/40 p-1"
      >
        {PLATFORM_TABS.map((tab) => {
          const active = activeTab === tab.value;
          const Icon = tab.icon;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.value)}
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-xl border-2 border-b-4 px-2 py-2 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer",
                active
                  ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                  : "border-transparent border-b-transparent bg-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Nội dung từng tab */}
      {activeTab === "ios" && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-center gap-3 rounded-2xl border-2 bg-card p-3">
            <IosStepIllustration step={1} />
            <div className="space-y-1 text-center sm:text-left">
              <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-700">
                Bước 1
              </span>
              <p className="text-sm font-extrabold">
                Mở bằng Safari &amp; bấm nút Chia sẻ
              </p>
              <p className="text-xs font-medium text-muted-foreground">
                Chạm biểu tượng <strong>ô vuông có mũi tên hướng lên</strong> nằm ở chính giữa cạnh dưới trình duyệt Safari.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 rounded-2xl border-2 bg-card p-3">
            <IosStepIllustration step={2} />
            <div className="space-y-1 text-center sm:text-left">
              <span className="inline-block rounded-full bg-pink-100 px-2 py-0.5 text-[11px] font-black text-pink-700">
                Bước 2
              </span>
              <p className="text-sm font-extrabold">
                Chọn &ldquo;Thêm vào Màn hình chính&rdquo;
              </p>
              <p className="text-xs font-medium text-muted-foreground">
                Kéo nhẹ bảng menu lên và chạm dòng{" "}
                <strong>Thêm vào MH chính (Add to Home Screen)</strong> có biểu tượng dấu <strong>+</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 rounded-2xl border-2 bg-card p-3">
            <IosStepIllustration step={3} />
            <div className="space-y-1 text-center sm:text-left">
              <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800">
                Bước 3
              </span>
              <p className="text-sm font-extrabold">
                Bấm &ldquo;Thêm&rdquo; &amp; mở từ Màn hình chính
              </p>
              <p className="text-xs font-medium text-muted-foreground">
                Bấm <strong>Thêm</strong> ở góc trên phải, sau đó mở <strong>TingVí</strong> từ biểu tượng ngoài màn hình chính để nhận thông báo đẩy Web Push.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === "android" && (
        <div className="space-y-2.5">
          <div className="rounded-2xl border-2 bg-card p-3.5 space-y-1">
            <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-700">
              Bước 1
            </span>
            <p className="text-sm font-extrabold">Mở TingVí bằng trình duyệt Chrome</p>
            <p className="text-xs font-medium text-muted-foreground">
              Nếu có nút <strong>&ldquo;Cài TingVí ngay (1 chạm)&rdquo;</strong> ở phía trên, bạn chỉ cần bấm vào nút đó là xong!
            </p>
          </div>

          <div className="rounded-2xl border-2 bg-card p-3.5 space-y-1">
            <span className="inline-block rounded-full bg-pink-100 px-2 py-0.5 text-[11px] font-black text-pink-700">
              Bước 2
            </span>
            <p className="text-sm font-extrabold">
              Cài thủ công qua menu ⋮ của Chrome
            </p>
            <p className="text-xs font-medium text-muted-foreground">
              Chạm biểu tượng <strong>3 chấm dọc (⋮)</strong> ở góc trên bên phải → chọn <strong>&ldquo;Cài đặt ứng dụng&rdquo;</strong> hoặc <strong>&ldquo;Thêm vào Màn hình chính&rdquo;</strong>.
            </p>
          </div>

          <div className="rounded-2xl border-2 bg-card p-3.5 space-y-1">
            <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800">
              Bước 3
            </span>
            <p className="text-sm font-extrabold">Xác nhận cài &amp; bật chuông nhắc</p>
            <p className="text-xs font-medium text-muted-foreground">
              Chạm <strong>Cài đặt</strong>, mở TingVí từ màn hình chính và bật <strong>Thông báo đẩy</strong> trong mục Cài đặt.
            </p>
          </div>
        </div>
      )}

      {activeTab === "desktop" && (
        <div className="space-y-2.5">
          <div className="rounded-2xl border-2 bg-card p-3.5 space-y-1">
            <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-700">
              Bước 1
            </span>
            <p className="text-sm font-extrabold">Mở trên Chrome hoặc Microsoft Edge</p>
            <p className="text-xs font-medium text-muted-foreground">
              Nhìn ở cuối thanh địa chỉ URL bên phải, bạn sẽ thấy biểu tượng{" "}
              <strong>màn hình có mũi tên tải xuống</strong> (hoặc bấm nút cài 1 chạm phía trên).
            </p>
          </div>

          <div className="rounded-2xl border-2 bg-card p-3.5 space-y-1">
            <span className="inline-block rounded-full bg-pink-100 px-2 py-0.5 text-[11px] font-black text-pink-700">
              Bước 2
            </span>
            <p className="text-sm font-extrabold">Bấm &ldquo;Cài đặt TingVí&rdquo;</p>
            <p className="text-xs font-medium text-muted-foreground">
              TingVí sẽ mở trong cửa sổ ứng dụng riêng siêu gọn, ghim được lên Taskbar / Dock và nhận thông báo ngay trên máy tính.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
