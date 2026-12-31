"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  BellRing,
  BookOpen,
  CalendarPlus,
  CalendarSync,
  CheckCircle2,
  Clock,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Landmark,
  Loader2,
  Mail,
  MessageSquareHeart,
  Moon,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/client";
import {
  ALLOWED_REMINDER_HOURS,
  DEFAULT_REMINDER_HOUR,
  formatVND,
} from "@/src/lib/billing-date";
import { buildIcsCalendar, triggerIcsDownload } from "@/src/lib/ics";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
import { CalendarSyncGuideDialog } from "@/components/calendar/calendar-sync-guide-dialog";
import type { RecurringItemDTO } from "@/components/items/types";
import { ProCrownBadge } from "@/components/pro/pro-badge";
import { usePro } from "@/components/pro/pro-context";
import { ThemeModeSelector } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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

const BUDGET_QUICK_PICKS = [3000000, 5000000, 7000000, 10000000];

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
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );

  // Profile & VietQR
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

  // Web Push state
  const [pushSupported, setPushSupported] = React.useState(false);
  const [pushEnabled, setPushEnabled] = React.useState(false);
  const [subscribedCount, setSubscribedCount] = React.useState(0);
  const [vapidConfigured, setVapidConfigured] = React.useState(false);
  const [vapidPublicKey, setVapidPublicKey] = React.useState<string | null>(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null
  );
  const [togglingPush, setTogglingPush] = React.useState(false);
  const [testingPush, setTestingPush] = React.useState(false);
  const [pushNotice, setPushNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Export state
  const [exporting, setExporting] = React.useState<"csv" | "json" | "ics" | null>(null);
  const [syncGuideOpen, setSyncGuideOpen] = React.useState(false);

  // Danger Zone — Xóa tài khoản vĩnh viễn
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
        const [profileRes, pushRes] = await Promise.all([
          fetch("/api/profile", { cache: "no-store" }),
          fetch("/api/push/subscribe", { cache: "no-store" }),
        ]);

        if (!active) return;

        const profileData = await profileRes.json();
        if (!profileRes.ok) {
          setErrorMessage(profileData.error || "Không thể tải cài đặt hồ sơ.");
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
          setVapidConfigured(Boolean(pushData.vapid_configured));
          if (pushData.vapid_public_key) {
            setVapidPublicKey(pushData.vapid_public_key);
          }
          if (pushData.has_subscriptions) {
            setPushEnabled(true);
          }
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
      setErrorMessage("Hạn mức ví tháng phải là số không âm.");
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
        setErrorMessage(data.error || "Không thể lưu cài đặt.");
        return;
      }

      if (data.profile?.bank_account_name) {
        setBankAccountName(data.profile.bank_account_name);
      }
      setSuccessMessage("Đã lưu cài đặt hạn mức ví, tài khoản VietQR và email.");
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
          text: data.error || "Không thể lưu khung giờ nhắc.",
        });
        return;
      }

      const label = `${String(hour).padStart(2, "0")}:00`;
      setHourNotice({
        type: "success",
        text: `Đã đổi khung giờ nhận chuông nhắc sang ${label} (giờ Việt Nam).`,
      });
    } catch {
      setReminderHour(prevHour);
      setHourNotice({
        type: "error",
        text: "Lỗi kết nối máy chủ khi lưu khung giờ nhắc.",
      });
    } finally {
      setSavingHour(false);
    }
  }

  async function handleToggleWebPush(nextChecked: boolean) {
    setPushNotice(null);

    if (!pushSupported) {
      setPushNotice({
        type: "error",
        text: "Trình duyệt hiện tại chưa hỗ trợ Web Push. Nếu dùng iPhone/iPad, hãy thêm TingVí ra Màn hình chính trước.",
      });
      return;
    }

    setTogglingPush(true);
    try {
      if (nextChecked) {
        if (!vapidPublicKey) {
          setPushNotice({
            type: "error",
            text: "Chưa cấu hình NEXT_PUBLIC_VAPID_PUBLIC_KEY trong .env.local.",
          });
          return;
        }

        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setPushNotice({
            type: "error",
            text: "Bạn đã từ chối quyền thông báo. Hãy bật lại quyền Thông báo trong cài đặt trình duyệt.",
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
          throw new Error("Không lấy được khóa Web Push từ trình duyệt.");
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
          throw new Error(data.error || "Không thể đăng ký Web Push.");
        }

        setPushEnabled(true);
        setSubscribedCount((c) => Math.max(1, c));
        setPushNotice({
          type: "success",
          text: "Đã bật Web Push cho thiết bị này! Bấm 'Gửi thử thông báo' để kiểm tra ngay.",
        });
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
          throw new Error(data.error || "Không thể tắt Web Push.");
        }

        setPushEnabled(false);
        setSubscribedCount(0);
        setPushNotice({
          type: "success",
          text: "Đã tắt thông báo đẩy Web Push trên thiết bị này.",
        });
      }
    } catch (err) {
      setPushNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Không thể thay đổi trạng thái Web Push.",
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
          text: data.error || "Gửi thử thông báo thất bại.",
        });
        return;
      }

      setPushNotice({
        type: "success",
        text: data.message || "Đã gửi thông báo thử thành công!",
      });
    } catch {
      setPushNotice({
        type: "error",
        text: "Lỗi kết nối máy chủ khi gửi thông báo thử.",
      });
    } finally {
      setTestingPush(false);
    }
  }

  async function handleExportIcs() {
    if (!isPro) {
      openUpgradeModal("calendar_sync");
      return;
    }
    setExporting("ics");
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await fetch("/api/items?status=active", {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(
          data.error || "Không thể tải danh sách khoản chi để xuất lịch."
        );
        return;
      }

      const activeItems = (data.items ?? []) as RecurringItemDTO[];
      if (activeItems.length === 0) {
        setErrorMessage(
          "Bạn chưa có khoản chi nào đang hoạt động để xuất file lịch (.ics)."
        );
        return;
      }

      const ics = buildIcsCalendar(activeItems, { reminderHour });
      triggerIcsDownload(ics, "tingvi-lich-chi-tieu.ics");
      setSuccessMessage(
        `Đã tải xuống tingvi-lich-chi-tieu.ics gồm ${activeItems.length} khoản đang hoạt động.`
      );
    } catch {
      setErrorMessage("Lỗi kết nối khi xuất tệp lịch (.ics).");
    } finally {
      setExporting(null);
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
        setErrorMessage(data.error || "Không thể xuất dữ liệu.");
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const fileNameMatch = /filename="([^"]+)"/.exec(disposition);
      const fileName =
        fileNameMatch?.[1] || `tingvi-export.${format}`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setErrorMessage("Lỗi kết nối khi tải tệp xuất dữ liệu.");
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

      // Dọn phiên đăng nhập ở client và chuyển thẳng về /login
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
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-52 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 0. Giao diện Sáng / Tối / Theo hệ thống */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Moon className="size-4 text-primary" />
            <span>Giao diện hiển thị (Sáng / Tối)</span>
          </CardTitle>
          <CardDescription>
            Chọn chế độ Tối dịu mắt cho ban đêm hoặc tự động đồng bộ theo điện thoại/máy tính của bạn.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeModeSelector />
        </CardContent>
      </Card>

      <form onSubmit={handleSaveProfile} className="space-y-5">
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {successMessage && (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        )}

        {/* 1. Hạn mức ví & Hồ sơ */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="size-4 text-primary" />
              <span>Hạn mức ví tháng & Hồ sơ</span>
            </CardTitle>
            <CardDescription>
              Hạn mức tháng được dùng để tính thanh tiến độ &ldquo;Cần đóng tháng này&rdquo; trên Trang chủ.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="settings-fullname"
                className="flex items-center gap-1.5"
              >
                <User className="size-3.5" />
                Họ và tên hiển thị
              </Label>
              <Input
                id="settings-fullname"
                placeholder="Nguyễn Minh Anh"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-budget">
                Ngân sách / Hạn mức ví mỗi tháng (VNĐ)
              </Label>
              <Input
                id="settings-budget"
                type="number"
                inputMode="numeric"
                min={0}
                step={100000}
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                required
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {BUDGET_QUICK_PICKS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setMonthlyBudget(String(amount))}
                    className="rounded-md border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {formatVND(amount)}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2. Cấu hình VietQR */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="size-4 text-primary" />
              <span>Tài khoản ngân hàng nhận VietQR</span>
            </CardTitle>
            <CardDescription>
              Tạo ảnh mã VietQR trực tiếp từ img.vietqr.io (miễn phí) để thu tiền bạn ở ghép hoặc nhóm dùng chung.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Ngân hàng</Label>
              <Select
                value={bankBin}
                onValueChange={(value) => setBankBin(value ?? "")}
              >
                <SelectTrigger className="w-full">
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
                <Label htmlFor="settings-bank-no">Số tài khoản</Label>
                <Input
                  id="settings-bank-no"
                  inputMode="numeric"
                  placeholder="VD: 0123456789"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-bank-name">
                  Tên chủ tài khoản (không dấu)
                </Label>
                <Input
                  id="settings-bank-name"
                  placeholder="VD: NGUYEN MINH ANH"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                />
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <Label
                  htmlFor="settings-email-notif"
                  className="flex items-center gap-1.5 text-sm"
                >
                  <Mail className="size-3.5 text-primary" />
                  Nhắc hạn qua Email
                </Label>
                <p className="text-xs text-muted-foreground">
                  Gửi email tự động trước ngày đến hạn và trước khi hết gói dùng thử.
                </p>
              </div>
              <Switch
                id="settings-email-notif"
                checked={emailNotifications}
                onCheckedChange={(checked) => setEmailNotifications(checked)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            Lưu cài đặt hồ sơ
          </Button>
        </div>
      </form>

      {/* 3. Thông báo đẩy Web Push + Khung giờ nhắc + Lưu ý iOS */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="size-4 text-primary" />
              <span>Thông báo đẩy &amp; Khung giờ nhắc</span>
            </CardTitle>
            {subscribedCount > 0 && (
              <Badge variant="secondary" className="text-[11px]">
                {subscribedCount} thiết bị đã bật
              </Badge>
            )}
          </div>
          <CardDescription>
            Tùy chọn khung giờ nhận chuông nhắc phù hợp thói quen của bạn và bật Web Push trực tiếp trên thiết bị.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Chọn khung giờ nhận chuông nhắc (giờ Việt Nam) */}
          <div className="space-y-2.5 rounded-2xl border-2 bg-muted/25 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5 text-sm font-extrabold">
                <Clock className="size-4 text-primary" />
                Khung giờ nhận chuông nhắc (giờ Việt Nam)
              </Label>
              {savingHour && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" />
                  Đang lưu...
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              TingVí sẽ gửi Web Push &amp; Email nhắc hạn đúng khung giờ bạn chọn (mặc định 08:00 sáng).
            </p>

            <div className="flex flex-wrap gap-2 pt-0.5">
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
                      "min-h-11 min-w-[74px] rounded-xl border-2 border-b-4 px-3 py-1.5 text-sm font-extrabold tabular-nums transition-all active:translate-y-0.5 active:border-b-2 disabled:opacity-60 cursor-pointer",
                      active
                        ? "border-emerald-600 border-b-emerald-700 bg-emerald-500 text-white"
                        : "border-border border-b-slate-300 bg-card text-foreground hover:bg-muted/70 dark:border-b-slate-700"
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
                    ? "rounded-xl border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "rounded-xl"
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
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                  : undefined
              }
            >
              {pushNotice.type === "success" ? (
                <CheckCircle2 className="size-4 text-emerald-600" />
              ) : (
                <AlertCircle className="size-4" />
              )}
              <AlertDescription>{pushNotice.text}</AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-between gap-3 rounded-lg border p-3.5">
            <div className="space-y-0.5">
              <Label htmlFor="settings-web-push" className="flex items-center gap-1.5 text-sm">
                <Bell className="size-3.5 text-primary" />
                Bật thông báo đẩy trên thiết bị này
              </Label>
              <p className="text-xs text-muted-foreground">
                {!pushSupported
                  ? "Trình duyệt này chưa hỗ trợ Push API."
                  : !vapidConfigured
                    ? "Cần cấu hình khóa VAPID trên máy chủ để kích hoạt."
                    : "Bật để đăng ký thiết bị này nhận nhắc hạn tự động."}
              </p>
            </div>
            <Switch
              id="settings-web-push"
              checked={pushEnabled && subscribedCount > 0}
              disabled={togglingPush || !pushSupported}
              onCheckedChange={(checked) => void handleToggleWebPush(checked)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleTestPush()}
              disabled={testingPush || subscribedCount === 0}
            >
              {testingPush ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Gửi thử thông báo
            </Button>
            {togglingPush && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                Đang đồng bộ trạng thái Push...
              </span>
            )}
          </div>

          {/* Lưu ý quan trọng cho iOS PWA */}
          <Alert className="border-blue-200 bg-blue-50/70 text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
            <Smartphone className="size-4 text-blue-600 dark:text-blue-400" />
            <AlertTitle className="text-xs font-semibold">
              Lưu ý dành cho người dùng iPhone / iPad (iOS)
            </AlertTitle>
            <AlertDescription className="text-xs leading-relaxed">
              Trên iOS (16.4+), Safari chỉ cho phép nhận thông báo Web Push sau khi bạn cài ứng dụng ra màn hình chính: mở TingVí bằng <strong>Safari</strong> → chạm nút <strong>Chia sẻ (Share)</strong> → chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong>, sau đó mở TingVí từ biểu tượng ngoài màn hình chính và bật lại công tắc trên.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* 4. Xuất dữ liệu CSV / JSON & Đồng bộ Lịch điện thoại (.ics) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Download className="size-4 text-primary" />
            <span>Xuất dữ liệu &amp; Lịch điện thoại</span>
          </CardTitle>
          <CardDescription>
            Tải về toàn bộ khoản chi (CSV / JSON) hoặc xuất file lịch (.ics) để đồng bộ tự động vào Apple Calendar, Samsung Calendar và Google Calendar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleExport("csv")}
              disabled={exporting !== null}
            >
              {exporting === "csv" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="size-4 text-emerald-600" />
              )}
              Xuất dữ liệu CSV
              {!isPro && <ProCrownBadge size="xs" />}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => void handleExport("json")}
              disabled={exporting !== null}
            >
              {exporting === "json" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileJson className="size-4 text-blue-600" />
              )}
              Xuất dữ liệu JSON
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleExportIcs()}
              disabled={exporting !== null}
            >
              {exporting === "ics" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CalendarPlus className="size-4 text-pink-600" />
              )}
              Xuất toàn bộ lịch (.ics)
              {!isPro && <ProCrownBadge size="xs" />}
            </Button>
          </div>

          <button
            type="button"
            onClick={() => setSyncGuideOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary hover:underline cursor-pointer"
          >
            <HelpCircle className="size-3.5" />
            Cách thêm vào lịch iPhone / Android
          </button>
        </CardContent>
      </Card>

      {/* 5. Góp ý / Báo lỗi nổi bật */}
      <Card className="border-pink-200/90 bg-gradient-to-r from-pink-50/75 via-card to-emerald-50/50 dark:border-pink-900/60 dark:from-pink-950/25 dark:via-card dark:to-emerald-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-black">
            <MessageSquareHeart className="size-4.5 text-pink-500" />
            <span>Góp ý / Báo lỗi</span>
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm font-semibold text-foreground/80">
            Phát hiện lỗi hay muốn thêm tính năng gì? Nhắn TingVí sửa liền nhé!
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="accent"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("tingvi:open-feedback"))
            }
          >
            <MessageSquareHeart className="size-4" />
            Gửi góp ý ngay
          </Button>
        </CardContent>
      </Card>

      {/* 6. Hướng dẫn sử dụng & Cài App ra màn hình chính */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="size-4 text-primary" />
            <span>Hướng dẫn &amp; Cài App về điện thoại</span>
          </CardTitle>
          <CardDescription>
            Cài TingVí ra màn hình chính iPhone/Android để mở nhanh như app gốc, hoặc xem hướng dẫn sử dụng.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("tingvi:open-help", {
                  detail: { tab: "install" },
                })
              )
            }
          >
            <Smartphone className="size-4 text-pink-600" />
            Cài TingVí về điện thoại
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("tingvi:open-help", { detail: { tab: "guide" } })
              )
            }
          >
            <BookOpen className="size-4 text-emerald-600" />
            Cách dùng nhanh
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("tingvi:open-help", {
                  detail: { tab: "sync" },
                })
              )
            }
          >
            <CalendarSync className="size-4 text-sky-600" />
            Đồng bộ Lịch
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("tingvi:open-onboarding"))
            }
          >
            <RotateCcw className="size-4" />
            Hướng dẫn người mới
          </Button>
        </CardContent>
      </Card>

      {/* 6. Lối vào Trang Quản trị — CHỈ hiển thị cho Admin */}
      {isAdmin && (
        <Card className="border-pink-200 bg-gradient-to-r from-pink-50/70 via-white to-emerald-50/40 dark:border-pink-900/60 dark:from-pink-950/25 dark:via-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4.5 text-pink-500" />
              <span>Trang Quản trị (Admin)</span>
            </CardTitle>
            <CardDescription>
              Xem thống kê người dùng toàn hệ thống, trạng thái Cron nhắc hạn và nhật ký gửi thông báo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/admin"
              className={buttonVariants({ variant: "accent" })}
            >
              <ShieldCheck className="size-4" />
              Mở Trang Quản trị (Admin)
            </Link>
          </CardContent>
        </Card>
      )}

      {/* 7. Thông tin pháp lý & Chính sách */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4 text-primary" />
            <span>Chính sách &amp; Điều khoản</span>
          </CardTitle>
          <CardDescription>
            Tìm hiểu cách TingVí bảo vệ dữ liệu riêng tư và phạm vi hỗ trợ nhắc hạn của ứng dụng.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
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
            <FileText className="size-4 text-pink-600 dark:text-pink-400" />
            Điều khoản sử dụng
          </Link>
        </CardContent>
      </Card>

      {/* 8. Vùng nguy hiểm — Xóa tài khoản & toàn bộ dữ liệu */}
      <Card className="border-rose-300 bg-rose-50/60 dark:border-rose-900/80 dark:bg-rose-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base text-rose-700 dark:text-rose-400">
            <AlertTriangle className="size-4.5 shrink-0" />
            <span>Vùng nguy hiểm</span>
          </CardTitle>
          <CardDescription className="text-rose-900/80 dark:text-rose-200/80">
            Xóa vĩnh viễn tài khoản và toàn bộ hóa đơn, lịch sử thanh toán, cấu hình VietQR và thông báo của bạn. Thao tác này không thể hoàn tác.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setDeleteConfirmText("");
              setDeleteError(null);
              setDeleteDialogOpen(true);
            }}
          >
            <Trash2 className="size-4" />
            Xóa tài khoản vĩnh viễn
          </Button>
        </CardContent>
      </Card>

      {/* Hộp thoại / Bottom Sheet xác nhận xóa tài khoản */}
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
              <span>Xác nhận xóa tài khoản vĩnh viễn</span>
            </DialogTitle>
            <DialogDescription>
              Hành động này không thể khôi phục. Hãy cân nhắc xuất file sao lưu CSV/JSON trước khi tiếp tục.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto overscroll-y-contain py-2">
            <Alert
              variant="destructive"
              className="rounded-2xl border-2 bg-rose-50/80 dark:bg-rose-950/40"
            >
              <AlertCircle className="size-4" />
              <AlertTitle className="font-extrabold">
                Toàn bộ dữ liệu sau sẽ bị xóa vĩnh viễn:
              </AlertTitle>
              <AlertDescription className="text-xs leading-relaxed">
                Tất cả khoản chi định kỳ &amp; gói dùng thử, lịch sử thanh toán, thông tin ngân hàng VietQR, thiết bị Web Push, nhật ký thông báo và tài khoản đăng nhập của bạn.
              </AlertDescription>
            </Alert>

            {deleteError && (
              <Alert variant="destructive" className="rounded-xl">
                <AlertCircle className="size-4" />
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
                Nhập chính xác chữ{" "}
                <span className="rounded-md bg-rose-100 px-1.5 py-0.5 font-mono text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  XOA
                </span>{" "}
                để mở khóa nút xóa:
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
              Hủy bỏ
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                deletingAccount || deleteConfirmText.trim() !== "XOA"
              }
              onClick={() => void handleDeleteAccount()}
            >
              {deletingAccount ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              Xác nhận xóa vĩnh viễn
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Hộp thoại Hướng dẫn đồng bộ Lịch iPhone / Android */}
      <CalendarSyncGuideDialog
        open={syncGuideOpen}
        onOpenChange={setSyncGuideOpen}
      />
    </div>
  );
}
