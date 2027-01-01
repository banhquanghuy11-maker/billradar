import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserMascotState } from "@/lib/coins/server";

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
    const state = await getUserMascotState(admin, user.id, user.email);
    return NextResponse.json(state);
  } catch (err) {
    console.error("[GET /api/mascot] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tải tủ đồ Bé Ví." },
      { status: 500 }
    );
  }
}
