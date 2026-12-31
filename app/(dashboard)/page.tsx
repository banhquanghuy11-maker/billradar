import type { Metadata } from "next";
import { RadarDashboard } from "@/components/radar/radar-dashboard";

export const metadata: Metadata = {
  title: "Trang chủ",
  description:
    "Xem nhanh các khoản cần đóng tháng này, nhắc hạn hóa đơn và gói dùng thử.",
};

export default function HomePage() {
  return <RadarDashboard />;
}
