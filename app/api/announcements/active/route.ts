import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("app_announcements")
      .select("id, title, message, cta_label, cta_href, tone, updated_at")
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(3);

    if (error) {
      return NextResponse.json({ announcements: [] });
    }

    return NextResponse.json({ announcements: data ?? [] });
  } catch {
    return NextResponse.json({ announcements: [] });
  }
}
