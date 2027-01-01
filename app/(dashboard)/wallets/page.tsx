import type { Metadata } from "next";
import { WalletsDashboard } from "@/components/wallets/wallets-dashboard";

export const metadata: Metadata = {
  title: "Ví & Thống kê",
  description:
    "Quản lý số dư các ví tiền, chuyển tiền nhanh và xem biểu đồ chi tiêu từng tháng trên TingVí.",
};

export default function WalletsPage() {
  return <WalletsDashboard />;
}
