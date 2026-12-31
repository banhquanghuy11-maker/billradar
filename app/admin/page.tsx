import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { AdminDashboard } from "@/components/admin/admin-dashboard";

export const metadata: Metadata = {
  title: "Quản trị hệ thống",
  description: "Trang quản trị vận hành và giám sát hệ thống TingVí.",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const auth = await requireAdmin();

  if (!auth.ok) {
    if (auth.status === 401) {
      redirect("/login?next=/admin");
    }
    redirect("/");
  }

  return <AdminDashboard adminEmail={auth.user.email ?? ""} />;
}
