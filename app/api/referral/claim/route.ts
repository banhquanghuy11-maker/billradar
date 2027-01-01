import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { claimReferralForUser } from "@/lib/referral/server";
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
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const rl = checkUserAndIpRateLimit({
      namespace: "referral-claim",
      userId: user.id,
      request,
      limit: 6,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Bạn thử quá nhanh, vui lòng chờ ít phút nhé!" },
        { status: 429 }
      );
    }

    let body: { code?: unknown } = {};
    try {
      body = (await request.json()) as { code?: unknown };
    } catch {
      return NextResponse.json(
        { error: "Thiếu mã giới thiệu." },
        { status: 400 }
      );
    }

    const code = typeof body.code === "string" ? body.code : "";
    const admin = createAdminClient();
    const result = await claimReferralForUser(admin, user.id, code);

    if (!result.claimed) {
      const status =
        result.reason === "self_referral" || result.reason === "invalid_code"
          ? 400
          : 200;
      return NextResponse.json(
        {
          claimed: false,
          reason: result.reason,
          message: result.message,
        },
        { status }
      );
    }

    return NextResponse.json({
      claimed: true,
      message: result.message,
      reward_coins: result.rewardCoins,
      ting_coins: result.newTingCoins,
    });
  } catch (err) {
    console.error("[POST /api/referral/claim] unexpected error:", err);
    return NextResponse.json(
      { error: "Không thể xác nhận mã giới thiệu lúc này." },
      { status: 500 }
    );
  }
}
