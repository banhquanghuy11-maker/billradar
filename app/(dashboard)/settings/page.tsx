import type { Metadata } from "next";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";

export const metadata: Metadata = {
  title: "Cài đặt",
  description:
    "Hạn mức tháng, tài khoản VietQR, thông báo, cài app và góp ý TingVí.",
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAdmin = isAdminEmail(user?.email);

  return (
    <div className="space-y-5 max-w-2xl">
      <h1 className="text-xl sm:text-2xl font-black tracking-tight">Cài đặt</h1>
      <ProfileSettingsForm isAdmin={isAdmin} />
    </div>
  );
}
