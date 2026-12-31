import type { Metadata } from "next";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { TingViMascot } from "@/components/brand/tingvi-mascot";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";

export const metadata: Metadata = {
  title: "Cài đặt",
  description: "Màu nền, ngân sách, giờ nhắc nhở, lịch và tài khoản TingVí.",
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAdmin = isAdminEmail(user?.email);

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center gap-2.5">
        <TingViMascot variant="happy" animated className="size-12 shrink-0" />
        <h1 className="text-xl sm:text-2xl font-black tracking-tight">
          Cài đặt
        </h1>
      </div>
      <ProfileSettingsForm isAdmin={isAdmin} />
    </div>
  );
}
