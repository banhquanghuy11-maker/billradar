import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { ProPageView } from "@/components/pro/pro-page-view";

export const metadata: Metadata = {
  title: "TingVí Pro",
  description:
    "Mở khóa toàn bộ sức mạnh nuôi Bé Ví & quản lý tiền nhàn tênh với TingVí Pro.",
};

export default async function ProPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let displayName: string | null =
    typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user?.user_metadata?.name === "string"
        ? user.user_metadata.name
        : null;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, full_name")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.display_name?.trim()) {
      displayName = profile.display_name.trim();
    } else if (profile?.full_name?.trim()) {
      displayName = profile.full_name.trim();
    }
  }

  return <ProPageView initialDisplayName={displayName} />;
}
