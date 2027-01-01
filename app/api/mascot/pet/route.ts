import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkUserAndIpRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const limitCheck = checkUserAndIpRateLimit({
      namespace: "mascot-pet",
      userId: user.id,
      request,
      limit: 40,
      windowMs: 60_000,
    });
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: "Bé Ví đang hơi nhột, chờ xíu rồi xoa tiếp nha! 💛" },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("mascot_affection")
      .eq("id", user.id)
      .maybeSingle();

    const currentAffection = Math.max(0, Number(profile?.mascot_affection ?? 10));
    const nextAffection = currentAffection + 1;
    const nowIso = new Date().toISOString();

    await admin
      .from("profiles")
      .update({
        mascot_affection: nextAffection,
        last_petted_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", user.id);

    return NextResponse.json({
      ok: true,
      mascot_affection: nextAffection,
      last_petted_at: nowIso,
    });
  } catch (err) {
    console.error("[POST /api/mascot/pet] Error:", err);
    return NextResponse.json(
      { error: "Không thể cập nhật điểm thân thiết." },
      { status: 500 }
    );
  }
}
