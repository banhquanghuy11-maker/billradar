import type { Metadata } from "next";
import { CalendarView } from "@/components/calendar/calendar-view";

export const metadata: Metadata = {
  title: "Lịch & Thống kê",
  description:
    "Lịch đến hạn từng tháng, cơ cấu danh mục, biểu đồ lịch sử chi tiêu 6 tháng và xuất file CSV.",
};

export default function CalendarPage() {
  return <CalendarView />;
}
