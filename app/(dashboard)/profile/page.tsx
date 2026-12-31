import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";

export const metadata: Metadata = {
  title: "Trang cá nhân",
  description:
    "Hồ sơ TingVí, ảnh đại diện, chuỗi lửa đóng đúng hạn, tủ huy hiệu thành tích và nhóm chung của bạn.",
};

export default function ProfilePage() {
  return <ProfileView />;
}
