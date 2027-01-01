import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { lookupAndValidateVoucherForUser } from "@/lib/pro/voucher-server";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import {
  DEFAULT_PRO_PLAN_TYPE,
  getProPlanByType,
  PRO_VIP_PLANS,
} from "@/src/lib/pro-plans";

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
        { error: "Vui lòng đăng nhập để kiểm tra mã ưu đãi." },
        { status: 401 }
      );
    }

    const rate = checkUserAndIpRateLimit({
      namespace: "pro_voucher_validate",
      userId: user.id,
      request,
      limit: 20,
      windowMs: 10 * 60 * 1000,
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
        { error: "Vui lòng nhập mã ưu đãi." },
        { status: 400 }
      );
    }

    const rawCode = typeof body.code === "string" ? body.code : "";
    const plan =
      getProPlanByType(body.plan_type) ?? PRO_VIP_PLANS[DEFAULT_PRO_PLAN_TYPE];

    const admin = createAdminClient();
    const result = await lookupAndValidateVoucherForUser(
      admin,
      user.id,
      rawCode,
      plan.price
    );

    if (!result.valid || !result.voucher || !result.pricing) {
      return NextResponse.json(
        { valid: false, error: result.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      message: result.message,
      voucher: {
        id: result.voucher.id,
        code: result.voucher.code,
        discount_type: result.voucher.discount_type,
        discount_value: result.voucher.discount_value,
      },
      pricing: {
        plan_type: plan.type,
        original_amount: result.pricing.originalAmount,
        discount_amount: result.pricing.discountAmount,
        final_amount: result.pricing.finalAmount,
        is_free_activation: result.pricing.isFreeActivation,
        free_days: result.pricing.freeDays,
        min_floor_applied: result.pricing.minFloorApplied,
        floor_note: result.pricing.floorNote,
        badge_text: result.pricing.badgeText,
      },
    });
  } catch (err) {
    console.error("[POST /api/pro/voucher/validate] Error:", err);
    return NextResponse.json(
      { error: "Không thể kiểm tra mã ưu đãi lúc này." },
      { status: 500 }
    );
  }
}
