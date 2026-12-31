import type { Metadata } from "next";
import { JoinGroupCard } from "@/components/groups/join-group-card";

export const metadata: Metadata = {
  title: "Tham gia nhóm chung",
  description: "Bấm tham gia nhóm chia sẻ chi tiêu trên TingVí.",
};

export default async function JoinGroupPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <JoinGroupCard rawCode={decodeURIComponent(code)} />;
}
