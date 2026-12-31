import type { Metadata } from "next";
import { GroupsManager } from "@/components/groups/groups-manager";

export const metadata: Metadata = {
  title: "Nhóm chung",
  description:
    "Quản lý nhóm ở ghép, gia đình hoặc share gói dịch vụ và mời bạn bè tham gia TingVí bằng mã 6 ký tự.",
};

export default function GroupsPage() {
  return <GroupsManager />;
}
