"use client";

import * as React from "react";
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Landmark,
  Loader2,
  Mail,
  Send,
  Smartphone,
  User,
  Wallet,
} from "lucide-react";
import { formatVND } from "@/src/lib/billing-date";
import { getBankShortName, VIETNAM_BANKS } from "@/src/lib/presets";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

export function ProfileSettingsForm() {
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
  const [exporting, setExporting] = React.useState<"csv" | "json" | null>(null);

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

  async function handleToggleWebPush(nextChecked: boolean) {
    setPushNotice(null);

    if (!pushSupported) {
      setPushNotice({
        type: "error",
        text: "Trình duyệt hiện tại chưa hỗ trợ Web Push. Nếu dùng iPhone/iPad, hãy thêm BillRadar ra Màn hình chính trước.",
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

  async function handleExport(format: "csv" | "json") {
    setExporting(format);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/export?format=${format}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || "Không thể xuất dữ liệu.");
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const fileNameMatch = /filename="([^"]+)"/.exec(disposition);
      const fileName =
        fileNameMatch?.[1] || `billradar-export.${format}`;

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
              Hạn mức tháng được dùng để tính thanh &ldquo;An toàn ví&rdquo; (Survival Meter) trên trang Radar.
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

      {/* 3. Thông báo đẩy Web Push + Nút gửi thử + Lưu ý iOS */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="size-4 text-primary" />
              <span>Thông báo đẩy (Web Push)</span>
            </CardTitle>
            {subscribedCount > 0 && (
              <Badge variant="secondary" className="text-[11px]">
                {subscribedCount} thiết bị đã bật
              </Badge>
            )}
          </div>
          <CardDescription>
            Nhận thông báo trực tiếp trên điện thoại hoặc máy tính trước hạn đóng tiền và gói Trial sắp trừ phí.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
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
              Trên iOS (16.4+), Safari chỉ cho phép nhận thông báo Web Push sau khi bạn cài ứng dụng ra màn hình chính: mở BillRadar bằng <strong>Safari</strong> → chạm nút <strong>Chia sẻ (Share)</strong> → chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong>, sau đó mở BillRadar từ biểu tượng ngoài màn hình chính và bật lại công tắc trên.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* 4. Xuất dữ liệu CSV / JSON */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Download className="size-4 text-primary" />
            <span>Xuất dữ liệu cá nhân</span>
          </CardTitle>
          <CardDescription>
            Tải về toàn bộ danh sách khoản chi định kỳ và lịch sử thanh toán để sao lưu hoặc mở bằng Excel / Google Sheets.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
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
        </CardContent>
      </Card>
    </div>
  );
}
