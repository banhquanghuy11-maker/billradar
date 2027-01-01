import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  lookupAndValidateVoucherForUser,
  recordVoucherRedemption,
} from "@/lib/pro/voucher-server";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import {
  calculateStackedProExpiry,
  DEFAULT_PRO_PLAN_TYPE,
  getProPlanByType,
  PRO_VIP_PLANS,
} from "@/src/lib/pro-plans";
import { formatProExpiryDateVn } from "@/src/lib/subscription";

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
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để kích hoạt ưu đãi." },
        { status: 401 }
      );
    }

    const rate = checkUserAndIpRateLimit({
      namespace: "pro_voucher_redeem_free",
      userId: user.id,
      request,
      limit: 6,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: RATE_LIMIT_MESSAGE_VI },
        { status: 429 }
      );
    }

    let body: { code?: unknown; plan_type?: unknown } = {};
    try {
      body = (await request.json()) as { code?: unknown; plan_type?: unknown };
    } catch {
      return NextResponse.json(
        { error: "Thiếu mã ưu đãi." },
        { status: 400 }
      );
    }

    const rawCode = typeof body.code === "string" ? body.code : "";
    const plan =
      getProPlanByType(body.plan_type) ?? PRO_VIP_PLANS[DEFAULT_PRO_PLAN_TYPE];

    const admin = createAdminClient();
    const check = await lookupAndValidateVoucherForUser(
      admin,
      user.id,
      rawCode,
      plan.price
    );

    if (!check.valid || !check.voucher || !check.pricing) {
      return NextResponse.json({ error: check.message }, { status: 400 });
    }

    if (!check.pricing.isFreeActivation) {
      return NextResponse.json(
        {
          error:
            "Mã này là mã giảm giá, vui lòng bấm Nâng cấp ngay để thanh toán số tiền còn lại nhé!",
        },
        { status: 400 }
      );
    }

    // Ghi nhận lượt sử dụng trước để chặn gọi song song ăn 2 lần
    const redemption = await recordVoucherRedemption(admin, {
      voucherCode: check.voucher.code,
      userId: user.id,
      orderId: null,
    });

    if (!redemption.recorded) {
      return NextResponse.json(
        { error: "Bạn đã sử dụng mã ưu đãi này rồi!" },
        { status: 409 }
      );
    }

    const addedDays =
      check.pricing.discountType === "free_days"
        ? check.pricing.freeDays
        : plan.durationDays;

    const { data: profile } = await admin
      .from("profiles")
      .select("pro_expires_at")
      .eq("id", user.id)
      .maybeSingle();

    const nowIso = new Date().toISOString();
    const nextExpiryIso = calculateStackedProExpiry(
      profile?.pro_expires_at,
      addedDays
    );

    const { error: updateErr } = await admin.from("profiles").upsert(
      {
        id: user.id,
        plan: "pro",
        pro_expires_at: nextExpiryIso,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    );

    if (updateErr) {
      console.error("[POST /api/pro/voucher/redeem-free] update profile:", updateErr);
      return NextResponse.json(
        { error: "Chưa kích hoạt được gói Pro lúc này. Bạn thử lại nhé!" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      isPro: true,
      added_days: addedDays,
      pro_expires_at: nextExpiryIso,
      expires_label: formatProExpiryDateVn(nextExpiryIso),
      voucher_code: check.voucher.code,
      message: `Kích hoạt thành công +${addedDays} ngày TingVí Pro miễn phí!`,
    });
  } catch (err) {
    console.error("[POST /api/pro/voucher/redeem-free] Error:", err);
    return NextResponse.json(
      { error: "Không thể kích hoạt mã ưu đãi lúc này." },
      { status: 500 }
    );
  }
}
