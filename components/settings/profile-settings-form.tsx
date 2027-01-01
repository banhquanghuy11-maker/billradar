"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, ChevronRight, Crown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_REMINDER_HOUR } from "@/src/lib/billing-date";
import { getLowestProPriceShortLabel } from "@/src/lib/pro-plans";
import { triggerSparkleBurst } from "@/components/brand/sparkle-burst";
import { CalendarSyncSheet } from "@/components/calendar/calendar-sync-sheet";
import type { RecurringItemDTO } from "@/components/items/types";
import { useMascot } from "@/components/mascot/mascot-context";
import { PinSetupDialog } from "@/components/privacy/pin-setup-dialog";
import { usePrivacy } from "@/components/privacy/privacy-context";
import { usePro } from "@/components/pro/pro-context";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { ReferralCard } from "@/components/referral/referral-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsAccountCard } from "./settings-account-card";
import { SettingsAppearanceCard } from "./settings-appearance-card";
import { SettingsPersonaCard } from "./settings-persona-card";
import { SettingsProfileBudgetCard } from "./settings-profile-budget-card";
import { SettingsRemindersCard } from "./settings-reminders-card";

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
  const {
    soundEnabled,
    toggleSound,
    excelExportCredits,
    syncRewardBalances,
    openRewardShop,
  } = useMascot();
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

  // Hồ sơ, Ngân sách & VietQR
  const [fullName, setFullName] = React.useState("");
  const [monthlyBudget, setMonthlyBudget] = React.useState("5000000");
  const [bankBin, setBankBin] = React.useState("");
  const [bankAccountNo, setBankAccountNo] = React.useState("");
  const [bankAccountName, setBankAccountName] = React.useState("");

  // Nhắc nhở (Giờ nhắc, Email, Chuông thiết bị)
  const [emailNotifications, setEmailNotifications] = React.useState(true);
  const [savingEmailNotif, setSavingEmailNotif] = React.useState(false);
  const [reminderHour, setReminderHour] = React.useState<number>(
    DEFAULT_REMINDER_HOUR
  );
  const [savingHour, setSavingHour] = React.useState(false);
  const [hourNotice, setHourNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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

  // Lịch & Sao lưu
  const [exporting, setExporting] = React.useState<"csv" | "json" | null>(null);
  const [calendarSheetOpen, setCalendarSheetOpen] = React.useState(false);
  const [activeItems, setActiveItems] = React.useState<RecurringItemDTO[]>([]);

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
            String(profileData.profile.monthly_budget_limit ?? 5_000_000)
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
      setHourNotice({ type: "error", text: "Lỗi kết nối khi lưu giờ nhắc." });
    } finally {
      setSavingHour(false);
    }
  }

  async function handleToggleEmailNotifications(nextChecked: boolean) {
    setPushNotice(null);
    const prev = emailNotifications;
    setEmailNotifications(nextChecked);
    setSavingEmailNotif(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email_notifications: nextChecked }),
      });
      if (!res.ok) {
        setEmailNotifications(prev);
        setPushNotice({
          type: "error",
          text: "Chưa đổi được cài đặt nhắc hạn qua Email.",
        });
        return;
      }
      setPushNotice({
        type: "success",
        text: nextChecked
          ? "Đã bật nhắc hạn qua Email!"
          : "Đã tắt nhắc hạn qua Email.",
      });
    } catch {
      setEmailNotifications(prev);
      setPushNotice({
        type: "error",
        text: "Lỗi kết nối khi lưu cài đặt Email.",
      });
    } finally {
      setSavingEmailNotif(false);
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
            keys: { p256dh: subJson.keys.p256dh, auth: subJson.keys.auth },
            userAgent: navigator.userAgent,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Không thể bật thông báo.");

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
      setPushNotice({ type: "error", text: "Lỗi kết nối khi thử reo chuông." });
    } finally {
      setTestingPush(false);
    }
  }

  async function handleExport(format: "csv" | "json") {
    if (format === "csv" && !isPro && excelExportCredits <= 0) {
      setErrorMessage(
        "Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k để xuất bảng Excel!"
      );
      openRewardShop();
      return;
    }
    setExporting(format);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/export?format=${format}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 403 && data.code === "PRO_REQUIRED") {
          setErrorMessage(
            data.error ||
              "Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k!"
          );
          openUpgradeModal("recap_csv");
          return;
        }
        setErrorMessage(data.error || "Không thể tải tệp sao lưu.");
        return;
      }

      const remainingHeader = res.headers.get(
        "X-TingVi-Excel-Credits-Remaining"
      );
      if (remainingHeader !== null) {
        const nextCredits = Number(remainingHeader);
        if (Number.isFinite(nextCredits)) {
          syncRewardBalances({ excelExportCredits: nextCredits });
        }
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

  async function handleDeleteAccount(
    confirmText: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: data.error || "Không thể xóa tài khoản lúc này.",
        };
      }
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Bỏ qua nếu server đã hủy phiên
      }
      router.replace("/login?account_deleted=1");
      router.refresh();
      return { ok: true };
    } catch {
      return { ok: false, error: "Lỗi kết nối máy chủ khi xóa tài khoản." };
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-3xl" />
        <Skeleton className="h-52 w-full rounded-3xl" />
        <Skeleton className="h-52 w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 0. THẺ LỐI TẮT TINGVÍ PRO */}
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
                : `Ưu đãi ra mắt chỉ từ ${getLowestProPriceShortLabel()} · x2 Điểm Ting & không giới hạn Ví`}
            </p>
          </div>
        </div>
        <ChevronRight className="size-5 shrink-0 text-amber-700 transition-transform group-hover:translate-x-0.5 dark:text-amber-300" />
      </Link>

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

      {/* 1. GIAO DIỆN & RIÊNG TƯ */}
      <SettingsAppearanceCard
        soundEnabled={soundEnabled}
        onToggleSound={(checked) => void toggleSound(checked)}
        hideAmounts={hideAmounts}
        onToggleHideAmounts={setHideAmounts}
        pinEnabled={pinEnabled}
        onTogglePin={(checked) => {
          setPinDialogMode(checked ? "setup" : "disable");
          setPinDialogOpen(true);
        }}
      />

      {/* 1B. PHONG CÁCH DÙNG, MỤC TIÊU, CHẾ ĐỘ NGÂN SÁCH & CHU KỲ */}
      <SettingsPersonaCard
        onSavedToast={(msg) => {
          setErrorMessage(null);
          setSuccessMessage(msg);
        }}
        onErrorToast={(msg) => {
          setSuccessMessage(null);
          setErrorMessage(msg);
        }}
      />

      {/* 2. TÊN, NGÂN SÁCH & TÀI KHOẢN VIETQR (THU GỌN) */}
      <SettingsProfileBudgetCard
        fullName={fullName}
        onFullNameChange={setFullName}
        monthlyBudget={monthlyBudget}
        onMonthlyBudgetChange={setMonthlyBudget}
        bankBin={bankBin}
        onBankBinChange={setBankBin}
        bankAccountNo={bankAccountNo}
        onBankAccountNoChange={setBankAccountNo}
        bankAccountName={bankAccountName}
        onBankAccountNameChange={setBankAccountName}
        saving={saving}
        onSubmit={handleSaveProfile}
      />

      {/* 3. GIỜ NHẮC NHỞ (CHUNG EMAIL + CHUÔNG THIẾT BỊ) */}
      <SettingsRemindersCard
        reminderHour={reminderHour}
        savingHour={savingHour}
        hourNotice={hourNotice}
        onSelectHour={(hour) => void handleSelectReminderHour(hour)}
        emailNotifications={emailNotifications}
        savingEmailNotif={savingEmailNotif}
        onToggleEmailNotifications={(checked) =>
          void handleToggleEmailNotifications(checked)
        }
        pushSupported={pushSupported}
        pushEnabled={pushEnabled}
        subscribedCount={subscribedCount}
        togglingPush={togglingPush}
        testingPush={testingPush}
        pushNotice={pushNotice}
        onTogglePush={(checked) => void handleToggleDeviceNotification(checked)}
        onTestPush={() => void handleTestPush()}
      />

      {/* 4. CÀI ĐẶT TINGVÍ RA MÀN HÌNH CHÍNH */}
      <InstallAppCard variant="card" />

      {/* 5. MỜI BẠN BÈ CÙNG NUÔI BÉ VÍ */}
      <ReferralCard />

      {/* 6. LỊCH, SAO LƯU, HỖ TRỢ, QUẢN TRỊ & TÀI KHOẢN */}
      <SettingsAccountCard
        isPro={isPro}
        isAdmin={isAdmin}
        exporting={exporting}
        onOpenCalendarSync={() => {
          if (isPro) setCalendarSheetOpen(true);
          else openUpgradeModal("calendar_sync");
        }}
        onExport={(format) => void handleExport(format)}
        onDeleteAccount={handleDeleteAccount}
      />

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
    </div>
  );
}
