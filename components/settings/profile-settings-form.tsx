"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BellRing,
  BookOpen,
  CalendarSync,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Crown,
  EyeOff,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Landmark,
  Loader2,
  Lock,
  Mail,
  MessageSquareHeart,
  Moon,
  PlusSquare,
  RotateCcw,
  Share,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  Volume2,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/client";
import {
  ALLOWED_REMINDER_HOURS,
  DEFAULT_REMINDER_HOUR,
} from "@/src/lib/billing-date";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
import { getLowestProPriceShortLabel } from "@/src/lib/pro-plans";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { CalendarSyncSheet } from "@/components/calendar/calendar-sync-sheet";
import type { RecurringItemDTO } from "@/components/items/types";
import { useMascot } from "@/components/mascot/mascot-context";
import { PinSetupDialog } from "@/components/privacy/pin-setup-dialog";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { ReferralCard } from "@/components/referral/referral-card";
import { ThemeModeSelector } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

const BUDGET_QUICK_PICKS = [
  { amount: 3000000, label: "3tr" },
  { amount: 5000000, label: "5tr" },
  { amount: 7000000, label: "7tr" },
  { amount: 10000000, label: "10tr" },
];

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function ProfileSettingsForm({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const { isPro, openUpgradeModal } = usePro();
  const { soundEnabled, toggleSound } = useMascot();
  const {
    hideAmounts,
    setHideAmounts,
    pinEnabled,
    enablePin,
    disablePin,
    verifyPin,
  } = usePrivacy();
  const [pinDialogOpen, setPinDialogOpen] = React.useState(false);
  const [pinDialogMode, setPinDialogMode] = React.useState<"setup" | "disable">(
    "setup"
  );
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );

  // Hồ sơ & Ngân sách & VietQR
  const [fullName, setFullName] = React.useState("");
  const [monthlyBudget, setMonthlyBudget] = React.useState("5000000");
  const [bankBin, setBankBin] = React.useState("");
  const [bankAccountNo, setBankAccountNo] = React.useState("");
  const [bankAccountName, setBankAccountName] = React.useState("");
  const [emailNotifications, setEmailNotifications] = React.useState(true);
  const [reminderHour, setReminderHour] = React.useState<number>(
    DEFAULT_REMINDER_HOUR
  );
  const [savingHour, setSavingHour] = React.useState(false);
  const [hourNotice, setHourNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Thông báo trên thiết bị
  const [pushSupported, setPushSupported] = React.useState(false);
  const [pushEnabled, setPushEnabled] = React.useState(false);
  const [subscribedCount, setSubscribedCount] = React.useState(0);
  const [vapidPublicKey, setVapidPublicKey] = React.useState<string | null>(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null
  );
  const [togglingPush, setTogglingPush] = React.useState(false);
  const [testingPush, setTestingPush] = React.useState(false);
  const [pushNotice, setPushNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [iphoneGuideOpen, setIphoneGuideOpen] = React.useState(false);

  // Lịch & Sao lưu
  const [exporting, setExporting] = React.useState<"csv" | "json" | null>(null);
  const [calendarSheetOpen, setCalendarSheetOpen] = React.useState(false);
  const [activeItems, setActiveItems] = React.useState<RecurringItemDTO[]>([]);

  // Vùng nguy hiểm — Xóa tài khoản
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const supported =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setPushSupported(supported);

    let active = true;
    async function loadAll() {
      try {
        const [profileRes, pushRes, itemsRes] = await Promise.all([
          fetch("/api/profile", { cache: "no-store" }),
          fetch("/api/push/subscribe", { cache: "no-store" }),
          fetch("/api/items?status=active", { cache: "no-store" }),
        ]);

        if (!active) return;

        const profileData = await profileRes.json();
        if (!profileRes.ok) {
          setErrorMessage(profileData.error || "Không thể tải cài đặt.");
          return;
        }

        if (profileData.profile) {
          setFullName(profileData.profile.full_name ?? "");
          setMonthlyBudget(
            String(profileData.profile.monthly_budget_limit ?? 5000000)
          );
          setBankBin(profileData.profile.bank_bin ?? "");
          setBankAccountNo(profileData.profile.bank_account_no ?? "");
          setBankAccountName(profileData.profile.bank_account_name ?? "");
          setEmailNotifications(
            Boolean(profileData.profile.email_notifications ?? true)
          );
          setPushEnabled(Boolean(profileData.profile.push_notifications));
          if (typeof profileData.profile.reminder_hour === "number") {
            setReminderHour(profileData.profile.reminder_hour);
          }
        }

        if (pushRes.ok) {
          const pushData = await pushRes.json();
          setSubscribedCount(Number(pushData.subscribed_count ?? 0));
          if (pushData.vapid_public_key) {
            setVapidPublicKey(pushData.vapid_public_key);
          }
          if (pushData.has_subscriptions) {
            setPushEnabled(true);
          }
        }

        if (itemsRes.ok) {
          const itemsData = await itemsRes.json().catch(() => ({}));
          setActiveItems((itemsData.items ?? []) as RecurringItemDTO[]);
        }
      } catch {
        if (active) setErrorMessage("Lỗi kết nối khi tải cài đặt.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAll();
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const budgetNumber = Number(monthlyBudget);
    if (!Number.isFinite(budgetNumber) || budgetNumber < 0) {
      setErrorMessage("Ngân sách tháng phải là số không âm.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim() || null,
          monthly_budget_limit: budgetNumber,
          bank_bin: bankBin.trim() || null,
          bank_account_no: bankAccountNo.trim() || null,
          bank_account_name: bankAccountName.trim()
            ? bankAccountName.trim().toUpperCase()
            : null,
          email_notifications: emailNotifications,
          reminder_hour: reminderHour,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Không thể lưu thay đổi.");
        return;
      }

      if (data.profile?.bank_account_name) {
        setBankAccountName(data.profile.bank_account_name);
      }
      setSuccessMessage("Đã lưu thay đổi thành công!");
      triggerSparkleBurst();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectReminderHour(hour: number) {
    setHourNotice(null);
    const prevHour = reminderHour;
    setReminderHour(hour);
    setSavingHour(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminder_hour: hour }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReminderHour(prevHour);
        setHourNotice({
          type: "error",
          text: data.error || "Không thể lưu giờ nhắc.",
        });
        return;
      }

      const label = `${String(hour).padStart(2, "0")}:00`;
      setHourNotice({
        type: "success",
        text: `Đã đổi giờ nhắc sang ${label}!`,
      });
      triggerSparkleBurst();
    } catch {
      setReminderHour(prevHour);
      setHourNotice({
        type: "error",
        text: "Lỗi kết nối khi lưu giờ nhắc.",
      });
    } finally {
      setSavingHour(false);
    }
  }

  async function handleToggleDeviceNotification(nextChecked: boolean) {
    setPushNotice(null);

    if (!pushSupported) {
      setPushNotice({
        type: "error",
        text: "Trình duyệt này chưa hỗ trợ thông báo. Nếu dùng iPhone, hãy thêm TingVí ra màn hình chính trước nhé!",
      });
      return;
    }

    setTogglingPush(true);
    try {
      if (nextChecked) {
        if (!vapidPublicKey) {
          setPushNotice({
            type: "error",
            text: "Chức năng chuông nhắc trên máy tạm thời chưa sẵn sàng.",
          });
          return;
        }

        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setPushNotice({
            type: "error",
            text: "Bạn chưa cấp quyền thông báo cho trình duyệt này.",
          });
          return;
        }

        const reg =
          (await navigator.serviceWorker.getRegistration("/sw.js")) ||
          (await navigator.serviceWorker.register("/sw.js"));
        await navigator.serviceWorker.ready;

        let subscription = await reg.pushManager.getSubscription();
        if (!subscription) {
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }

        const subJson = subscription.toJSON();
        if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
          throw new Error("Không thể kết nối thông báo trên thiết bị này.");
        }

        const res = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: subJson.endpoint,
            keys: {
              p256dh: subJson.keys.p256dh,
              auth: subJson.keys.auth,
            },
            userAgent: navigator.userAgent,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Không thể bật thông báo.");
        }

        setPushEnabled(true);
        setSubscribedCount((c) => Math.max(1, c));
        setPushNotice({
          type: "success",
          text: "Đã bật chuông nhắc trên máy này!",
        });
        triggerSparkleBurst();
      } else {
        let endpoint: string | undefined;
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        if (reg) {
          const existing = await reg.pushManager.getSubscription();
          if (existing) {
            endpoint = existing.endpoint;
            await existing.unsubscribe();
          }
        }

        const res = await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(endpoint ? { endpoint } : {}),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Không thể tắt thông báo.");
        }

        setPushEnabled(false);
        setSubscribedCount(0);
        setPushNotice({
          type: "success",
          text: "Đã tắt thông báo trên máy này.",
        });
      }
    } catch (err) {
      setPushNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Không thể đổi trạng thái thông báo.",
      });
    } finally {
      setTogglingPush(false);
    }
  }

  async function handleTestPush() {
    setPushNotice(null);
    setTestingPush(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setPushNotice({
          type: "error",
          text: data.error || "Chưa gửi được chuông thử.",
        });
        return;
      }

      setPushNotice({
        type: "success",
        text: data.message || "Ting ting! Đã reo chuông thử thành công!",
      });
      triggerSparkleBurst();
    } catch {
      setPushNotice({
        type: "error",
        text: "Lỗi kết nối khi thử reo chuông.",
      });
    } finally {
      setTestingPush(false);
    }
  }

  async function handleExport(format: "csv" | "json") {
    if (format === "csv" && !isPro) {
      openUpgradeModal("recap_csv");
      return;
    }
    setExporting(format);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/export?format=${format}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 403 && data.code === "PRO_REQUIRED") {
          openUpgradeModal("recap_csv");
          return;
        }
        setErrorMessage(data.error || "Không thể tải tệp sao lưu.");
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const fileNameMatch = /filename="([^"]+)"/.exec(disposition);
      const fileName = fileNameMatch?.[1] || `tingvi-sao-luu.${format}`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setSuccessMessage(
        format === "csv"
          ? "Đã tải bảng Excel về máy!"
          : "Đã tải bản sao lưu dự phòng về máy!"
      );
      triggerSparkleBurst();
    } catch {
      setErrorMessage("Lỗi kết nối khi tải tệp.");
    } finally {
      setExporting(null);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText.trim() !== "XOA") {
      setDeleteError('Vui lòng nhập chính xác chữ "XOA" để xác nhận.');
      return;
    }

    setDeleteError(null);
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: deleteConfirmText.trim() }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setDeleteError(
          data.error || "Không thể xóa tài khoản lúc này. Vui lòng thử lại."
        );
        return;
      }

      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Bỏ qua nếu server đã hủy phiên
      }

      setDeleteDialogOpen(false);
      router.replace("/login?account_deleted=1");
      router.refresh();
    } catch {
      setDeleteError("Lỗi kết nối máy chủ khi xóa tài khoản.");
    } finally {
      setDeletingAccount(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-3xl" />
        <Skeleton className="h-56 w-full rounded-3xl" />
        <Skeleton className="h-52 w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 0. THẺ LỐI TẮT TINGVÍ PRO VIP */}
      <Link
        href="/pro"
        className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-[#FEF3C7] via-[#FFF8E1] to-[#E8FBF3] px-4 py-3.5 shadow-[0_4px_0_0_rgba(245,158,11,0.16)] transition-transform active:scale-[0.99] dark:border-amber-800 dark:from-[#342613] dark:via-[#221E18] dark:to-[#132B23]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 text-amber-950 shadow-xs">
            <Crown className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-black text-amber-950 dark:text-amber-100">
              {isPro ? "Thẻ thành viên TingVí Pro 👑" : "Nâng cấp TingVí Pro 👑"}
            </p>
            <p className="truncate text-xs font-bold text-amber-800/85 dark:text-amber-200/80">
              {isPro
                ? "Xem hạn dùng, gia hạn & nhập mã ưu đãi"
                : `Ưu đãi ra mắt chỉ từ ${getLowestProPriceShortLabel()} · x2 Xu & không giới hạn Ví`}
            </p>
          </div>
        </div>
        <ChevronRight className="size-5 shrink-0 text-amber-700 transition-transform group-hover:translate-x-0.5 dark:text-amber-300" />
      </Link>

      {/* 1. MÀU NỀN */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#F3E8FF] text-violet-600 dark:bg-violet-950/60 dark:text-violet-300">
                <Moon className="size-4" />
              </span>
              <span>Màu nền</span>
            </CardTitle>
            <TingViMascot variant="sleepy" animated className="size-11 shrink-0" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <ThemeModeSelector />
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 bg-muted/35 px-3.5 py-2.5">
            <Label
              htmlFor="settings-chibi-sound"
              className="flex items-center gap-2 text-sm font-extrabold"
            >
              <Volume2 className="size-4 text-rose-500" />
              <span>Âm thanh vui nhộn</span>
            </Label>
            <Switch
              id="settings-chibi-sound"
              checked={soundEnabled}
              onCheckedChange={(checked) => void toggleSound(checked)}
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 bg-muted/35 px-3.5 py-2.5">
            <Label
              htmlFor="settings-hide-amounts"
              className="flex items-center gap-2 text-sm font-extrabold"
            >
              <EyeOff className="size-4 text-sky-500" />
              <span>Ẩn số tiền toàn app</span>
            </Label>
            <Switch
              id="settings-hide-amounts"
              checked={hideAmounts}
              onCheckedChange={(checked) => setHideAmounts(checked)}
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 bg-muted/35 px-3.5 py-2.5">
            <Label
              htmlFor="settings-pin-lock"
              className="flex items-center gap-2 text-sm font-extrabold"
            >
              <Lock className="size-4 text-amber-500" />
              <span>Khóa mã PIN</span>
            </Label>
            <Switch
              id="settings-pin-lock"
              checked={pinEnabled}
              onCheckedChange={(checked) => {
                setPinDialogMode(checked ? "setup" : "disable");
                setPinDialogOpen(true);
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* 2. TÊN & NGÂN SÁCH + TÀI KHOẢN VIETQR */}
      <form onSubmit={handleSaveProfile} className="space-y-4">
        {errorMessage && (
          <Alert variant="destructive" className="rounded-2xl border-2">
            <AlertCircle className="size-4" />
            <AlertDescription className="text-xs font-bold">
              {errorMessage}
            </AlertDescription>
          </Alert>
        )}

        {successMessage && (
          <Alert className="rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <AlertDescription className="text-xs font-bold">
              {successMessage}
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Wallet className="size-4" />
              </span>
              <span>Tên &amp; Ngân sách</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="settings-fullname"
                className="flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground"
              >
                <User className="size-3.5" />
                Tên của bạn
              </Label>
              <Input
                id="settings-fullname"
                placeholder="Nguyễn Minh Anh"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="settings-budget"
                className="text-xs font-extrabold text-muted-foreground"
              >
                Ngân sách tháng này
              </Label>
              <MoneyInput
                id="settings-budget"
                value={monthlyBudget}
                onValueChange={setMonthlyBudget}
                className="font-extrabold tabular-nums"
                required
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {BUDGET_QUICK_PICKS.map((pick) => {
                  const selected = Number(monthlyBudget) === pick.amount;
                  return (
                    <button
                      key={pick.amount}
                      type="button"
                      onClick={() => setMonthlyBudget(String(pick.amount))}
                      className={cn(
                        "min-h-9 rounded-full border-2 border-b-3 px-3.5 py-1 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-0 cursor-pointer",
                        selected
                          ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                          : "border-border border-b-[#DCD3C4] bg-muted/40 text-foreground hover:bg-muted dark:border-b-[#151A28]"
                      )}
                    >
                      {pick.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tài khoản nhận VietQR */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-black">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/60 dark:text-sky-300">
                <Landmark className="size-4" />
              </span>
              <span>Tài khoản nhận VietQR</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="space-y-1.5">
              <Label className="text-xs font-extrabold text-muted-foreground">
                Ngân hàng
              </Label>
              <Select
                value={bankBin}
                onValueChange={(value) => setBankBin(value ?? "")}
              >
                <SelectTrigger className="w-full rounded-2xl border-2">
                  <SelectValue placeholder="Chọn ngân hàng của bạn">
                    {bankBin
                      ? `${getBankShortName(bankBin)} — ${bankBin}`
                      : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {VIETNAM_BANKS.map((bank) => (
                    <SelectItem key={bank.bin} value={bank.bin}>
                      {bank.shortName} — {bank.bin}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="settings-bank-no"
                  className="text-xs font-extrabold text-muted-foreground"
                >
                  Số tài khoản
                </Label>
                <Input
                  id="settings-bank-no"
                  inputMode="numeric"
                  placeholder="0123456789"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="settings-bank-name"
                  className="text-xs font-extrabold text-muted-foreground"
                >
                  Tên chủ tài khoản
                </Label>
                <Input
                  id="settings-bank-name"
                  placeholder="NGUYEN MINH ANH"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                />
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-3">
              <Label
                htmlFor="settings-email-notif"
                className="flex items-center gap-2 text-sm font-extrabold"
              >
                <Mail className="size-4 text-primary" />
                Nhắc hạn qua Email
              </Label>
              <Switch
                id="settings-email-notif"
                checked={emailNotifications}
                onCheckedChange={(checked) => setEmailNotifications(checked)}
              />
            </div>

            <Button type="submit" size="lg" disabled={saving} className="w-full">
              {saving && <Loader2 className="size-4 animate-spin" />}
              Lưu thay đổi
            </Button>
          </CardContent>
        </Card>
      </form>

      {/* 3. GIỜ NHẮC NHỞ */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                <Clock className="size-4" />
              </span>
              <CardTitle className="text-base font-black">
                Giờ nhắc nhở
              </CardTitle>
              {subscribedCount > 0 && (
                <Badge className="rounded-full bg-[#E8FBF3] text-emerald-700 hover:bg-[#E8FBF3] text-[10px] font-black dark:bg-emerald-950/70 dark:text-emerald-300">
                  Đã bật
                </Badge>
              )}
            </div>
            <TingViMascot variant="bell" animated className="size-11 shrink-0" />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Lưới các nút giờ tròn xinh */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {ALLOWED_REMINDER_HOURS.map((hour) => {
                const active = reminderHour === hour;
                const label = `${String(hour).padStart(2, "0")}:00`;
                return (
                  <button
                    key={hour}
                    type="button"
                    disabled={savingHour}
                    onClick={() => void handleSelectReminderHour(hour)}
                    className={cn(
                      "min-h-11 min-w-[72px] rounded-full border-2 border-b-4 px-3.5 py-1.5 text-sm font-black tabular-nums transition-all active:border-b-0 active:translate-y-[3px] disabled:opacity-60 cursor-pointer",
                      active
                        ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                        : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/60 dark:border-b-[#151A28]"
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {hourNotice && (
              <Alert
                variant={hourNotice.type === "error" ? "destructive" : "default"}
                className={
                  hourNotice.type === "success"
                    ? "rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                    : "rounded-2xl border-2"
                }
              >
                {hourNotice.type === "success" ? (
                  <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertCircle className="size-4" />
                )}
                <AlertDescription className="text-xs font-bold">
                  {hourNotice.text}
                </AlertDescription>
              </Alert>
            )}
          </div>

          <Separator />

          {pushNotice && (
            <Alert
              variant={pushNotice.type === "error" ? "destructive" : "default"}
              className={
                pushNotice.type === "success"
                  ? "rounded-2xl border-2 border-emerald-200 bg-[#E8FBF3] text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "rounded-2xl border-2"
              }
            >
              {pushNotice.type === "success" ? (
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="size-4" />
              )}
              <AlertDescription className="text-xs font-bold">
                {pushNotice.text}
              </AlertDescription>
            </Alert>
          )}

          {/* Công tắc gọn */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 bg-muted/35 px-3.5 py-3">
            <Label
              htmlFor="settings-device-notif"
              className="flex items-center gap-2 text-sm font-extrabold"
            >
              <BellRing className="size-4 text-amber-500" />
              <span>Nhận thông báo trên máy này</span>
            </Label>
            <Switch
              id="settings-device-notif"
              checked={pushEnabled && subscribedCount > 0}
              disabled={togglingPush || !pushSupported}
              onCheckedChange={(checked) =>
                void handleToggleDeviceNotification(checked)
              }
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleTestPush()}
              disabled={testingPush || subscribedCount === 0}
            >
              {testingPush ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <BellRing className="size-4" />
              )}
              Thử reo chuông
            </Button>
            {togglingPush && (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            )}
          </div>

          {/* Thanh thu gọn hướng dẫn iPhone — mặc định ĐÓNG KÍN */}
          <div className="rounded-2xl border-2 border-border bg-muted/30">
            <button
              type="button"
              onClick={() => setIphoneGuideOpen((prev) => !prev)}
              aria-expanded={iphoneGuideOpen}
              className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-extrabold text-foreground cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Smartphone className="size-4 text-sky-500" />
                <span>Dùng iPhone? Xem cách bật chuông</span>
              </span>
              <ChevronRight
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform",
                  iphoneGuideOpen && "rotate-90"
                )}
              />
            </button>

            {iphoneGuideOpen && (
              <div className="border-t-2 border-border px-3 py-3">
                <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="flex size-9 items-center justify-center rounded-2xl bg-[#E0F2FE] text-sky-600 dark:bg-sky-950/60 dark:text-sky-300">
                      <Compass className="size-4.5" />
                    </span>
                    <span className="text-[11px] font-extrabold leading-tight">
                      Mở bằng Safari
                    </span>
                  </div>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="flex size-9 items-center justify-center rounded-2xl bg-[#FEF3C7] text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                      <Share className="size-4.5" />
                    </span>
                    <span className="text-[11px] font-extrabold leading-tight">
                      Bấm Chia sẻ
                    </span>
                  </div>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="flex size-9 items-center justify-center rounded-2xl bg-[#E8FBF3] text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <PlusSquare className="size-4.5" />
                    </span>
                    <span className="text-[11px] font-extrabold leading-tight">
                      Thêm ra MH chính
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 4. LỊCH & SAO LƯU */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <span className="flex size-8 items-center justify-center rounded-2xl bg-[#FFE4EC] text-rose-500 dark:bg-rose-950/60 dark:text-rose-300">
              <CalendarSync className="size-4" />
            </span>
            <span>Lịch &amp; Sao lưu</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {/* Nút chính nổi bật */}
          <Button
            type="button"
            variant="accent"
            size="lg"
            onClick={() => {
              if (isPro) {
                setCalendarSheetOpen(true);
              } else {
                openUpgradeModal("calendar_sync");
              }
            }}
            className="w-full"
          >
            <CalendarSync className="size-4.5" />
            <span>Đồng bộ Lịch điện thoại</span>
            {!isPro && <ProCrownBadge size="xs" />}
          </Button>

          {/* Nút phụ gọn bên dưới */}
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleExport("csv")}
            disabled={exporting !== null}
            className="w-full"
          >
            {exporting === "csv" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>Tải bảng Excel</span>
            {!isPro && <ProCrownBadge size="xs" />}
          </Button>
        </CardContent>
      </Card>

      {/* 4.5. CÀI ĐẶT TINGVÍ RA MÀN HÌNH CHÍNH */}
      <InstallAppCard variant="card" />

      {/* 4.6. MỜI BẠN BÈ CÙNG NUÔI BÉ VÍ */}
      <ReferralCard />

      {/* 5. GÓP Ý & HƯỚNG DẪN */}
      <Card className="border-rose-200/80 bg-gradient-to-r from-[#FFE4EC]/60 via-card to-[#E8FBF3]/60 dark:border-rose-900/50 dark:from-[#371F33]/50 dark:via-card dark:to-[#14362C]/40">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <MessageSquareHeart className="size-4.5 text-rose-500" />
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
            Cài về điện thoại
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
        <Card className="border-rose-200 bg-gradient-to-r from-[#FFE4EC]/50 via-card to-[#E8FBF3]/40 dark:border-rose-900/60 dark:from-[#371F33]/50 dark:via-card">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-black">
              <ShieldCheck className="size-4.5 text-rose-500" />
              <span>Quản trị hệ thống</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/admin"
              className={buttonVariants({ variant: "accent", size: "sm" })}
            >
              <ShieldCheck className="size-4" />
              Mở Trang Quản trị
            </Link>
          </CardContent>
        </Card>
      )}

      {/* 6. TÀI KHOẢN & PHÁP LÝ */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <HelpCircle className="size-4 text-primary" />
            <span>Tài khoản</span>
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
              onClick={() => void handleExport("json")}
              className="text-xs font-bold text-muted-foreground/80 underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50 cursor-pointer"
            >
              {exporting === "json"
                ? "Đang tải..."
                : "Tải bản sao lưu dự phòng"}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Bottom Sheet Đồng bộ Lịch 1 chạm */}
      <CalendarSyncSheet
        open={calendarSheetOpen}
        onOpenChange={setCalendarSheetOpen}
        items={activeItems}
        reminderHour={reminderHour}
        onToast={(msg) => setSuccessMessage(msg)}
      />

      {/* Hộp thoại tạo / tắt Khóa mã PIN 4 số */}
      <PinSetupDialog
        open={pinDialogOpen}
        mode={pinDialogMode}
        onOpenChange={setPinDialogOpen}
        onEnablePin={enablePin}
        onDisablePin={disablePin}
        onVerifyPin={verifyPin}
        onSuccessToast={(msg) => setSuccessMessage(msg)}
      />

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
              Toàn bộ khoản chi, lịch sử đóng tiền và cài đặt của bạn sẽ bị xóa vĩnh viễn.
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
              onClick={() => void handleDeleteAccount()}
            >
              {deletingAccount && <Loader2 className="size-4 animate-spin" />}
              Xóa vĩnh viễn
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
