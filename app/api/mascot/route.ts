import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserMascotState } from "@/lib/coins/server";
import { grantMonthlyProFreezesIfEligible } from "@/lib/pro/monthly-freezes";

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
    const monthlyFreezeGrant = await grantMonthlyProFreezesIfEligible(
      admin,
      user.id,
      user.email
    );
    const state = await getUserMascotState(admin, user.id, user.email);

    return NextResponse.json({
      ...state,
      just_granted_pro_freezes: monthlyFreezeGrant.justGrantedProFreezes,
      granted_freezes_amount: monthlyFreezeGrant.grantedAmount,
    });
  } catch (err) {
    console.error("[GET /api/mascot] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tải tủ đồ Bé Ví." },
      { status: 500 }
    );
  }
}
