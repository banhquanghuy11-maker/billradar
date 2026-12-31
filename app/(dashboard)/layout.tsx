import * as React from "react";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { computeGamification } from "@/src/lib/gamification";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let fullName: string | null =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name
        : null;

  const googleAvatarUrl: string | null =
    typeof user.user_metadata?.avatar_url === "string" &&
    user.user_metadata.avatar_url.trim().length > 0
      ? user.user_metadata.avatar_url.trim()
      : typeof user.user_metadata?.picture === "string" &&
          user.user_metadata.picture.trim().length > 0
        ? user.user_metadata.picture.trim()
        : null;

  let avatarUrl: string | null = googleAvatarUrl;
  let streakCount = 0;

  try {
    const [profileRes, paymentsRes, itemsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, full_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("payment_logs")
        .select("paid_at, due_date_snapshot")
        .eq("user_id", user.id),
      supabase
        .from("recurring_items")
        .select("item_type, status, next_due_date")
        .eq("user_id", user.id),
    ]);

    const profile = profileRes.data;
    if (profile?.display_name?.trim()) {
      fullName = profile.display_name.trim();
    } else if (profile?.full_name?.trim()) {
      fullName = profile.full_name.trim();
    }

    if (profile?.avatar_url?.trim()) {
      avatarUrl = profile.avatar_url.trim();
    }

    streakCount = computeGamification({
      payments: paymentsRes.data ?? [],
      items: itemsRes.data ?? [],
      groupsCount: 0,
      hasBankConfig: false,
    }).currentStreak;
  } catch {
    // Dự phòng nếu chưa có bảng/cột
  }

  const isAdmin = isAdminEmail(user.email);

  return (
    <AppShell
      user={{
        id: user.id,
        email: user.email ?? "",
        fullName,
        avatarUrl,
        googleAvatarUrl,
        streakCount,
        isAdmin,
      }}
    >
      {children}
    </AppShell>
  );
}
