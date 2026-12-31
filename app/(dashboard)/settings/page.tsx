import type { Metadata } from "next";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";

export const metadata: Metadata = {
  title: "Cài đặt",
  description:
    "Cấu hình hạn mức ví tháng, tài khoản ngân hàng VietQR, Web Push và xuất dữ liệu.",
};

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cài đặt</h1>
        <p className="text-sm text-muted-foreground">
          Thiết lập hạn mức ví tháng, tài khoản VietQR, thông báo đẩy Web Push và sao lưu dữ liệu.
        </p>
      </div>

      <ProfileSettingsForm />
    </div>
  );
}
