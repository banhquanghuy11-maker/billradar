import type { Metadata } from "next";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";

export const metadata: Metadata = {
  title: "Cài đặt",
  description:
    "Cấu hình hạn mức ví tháng, tài khoản ngân hàng VietQR, Web Push và xuất dữ liệu.",
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAdmin = isAdminEmail(user?.email);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Cài đặt</h1>
        <p className="text-sm font-medium text-muted-foreground">
          Thiết lập hạn mức ví tháng, tài khoản VietQR, thông báo đẩy Web Push và sao lưu dữ liệu.
        </p>
      </div>

      <ProfileSettingsForm isAdmin={isAdmin} />
    </div>
  );
}
