import type { Metadata } from "next";
import { RadarDashboard } from "@/components/radar/radar-dashboard";

export const metadata: Metadata = {
  title: "Radar",
  description:
    "Tổng quan An toàn ví, khoản sắp đến hạn 7 ngày và gói dùng thử đang đếm ngược.",
};

export default function RadarHomePage() {
  return <RadarDashboard />;
}
