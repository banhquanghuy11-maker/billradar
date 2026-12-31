import type { Metadata } from "next";
import { CalendarView } from "@/components/calendar/calendar-view";

export const metadata: Metadata = {
  title: "Lịch & Thống kê",
  description:
    "Lịch đến hạn từng tháng, cơ cấu danh mục, biểu đồ chi tiêu 6 tháng và tải bảng Excel.",
};

export default function CalendarPage() {
  return <CalendarView />;
}
