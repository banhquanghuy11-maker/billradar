import type { Metadata } from "next";
import { ItemsManager } from "@/components/items/items-manager";

export const metadata: Metadata = {
  title: "Khoản chi",
  description: "Quản lý hóa đơn cố định, gói đăng ký chung và gói dùng thử.",
};

export default function ItemsPage() {
  return <ItemsManager />;
}
