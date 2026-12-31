import type { Metadata } from "next";
import { CalendarView } from "@/components/calendar/calendar-view";

export const metadata: Metadata = {
  title: "Lịch & Phân tích",
  description:
    "Lịch đến hạn từng tháng và biểu đồ Donut cơ cấu chi phí theo danh mục.",
};

export default function CalendarPage() {
  return <CalendarView />;
}
