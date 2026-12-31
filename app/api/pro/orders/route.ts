import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import {
  buildProPaymentVietQRUrl,
  generateProTransferCode,
  getProPaymentConfig,
} from "@/src/lib/payment-config";
import {
  getProPlan,
  isValidProPlanCode,
  normalizeProOrderStatus,
  type ProOrderDTO,
} from "@/src/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CREATE_ORDER_LIMIT = 8;
const CREATE_ORDER_WINDOW_MS = 15 * 60 * 1000; // 15 phút
const REUSE_PENDING_WINDOW_MS = 30 * 60 * 1000; // 30 phút

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để nâng cấp TingVí Pro." },
        { status: 401 }
      );
    }

    const rate = checkUserAndIpRateLimit({
      namespace: "pro_order_create",
      userId: user.id,
      request,
      limit: CREATE_ORDER_LIMIT,
      windowMs: CREATE_ORDER_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: RATE_LIMIT_MESSAGE_VI,
          retry_after_seconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    let rawBody: { planCode?: unknown };
    try {
      rawBody = (await request.json()) as { planCode?: unknown };
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu yêu cầu không hợp lệ." },
        { status: 400 }
      );
    }

    if (!isValidProPlanCode(rawBody.planCode)) {
      return NextResponse.json(
        { error: "Gói nâng cấp không hợp lệ. Chỉ hỗ trợ pro_month hoặc pro_year." },
        { status: 400 }
      );
    }

    const plan = getProPlan(rawBody.planCode)!;
    const admin = createAdminClient();
    const paymentConfig = getProPaymentConfig();
    const cutoffIso = new Date(
      Date.now() - REUSE_PENDING_WINDOW_MS
    ).toISOString();

    // Tái sử dụng đơn pending cùng gói trong 30 phút gần nhất để tránh tạo rác
    const { data: existingPending } = await admin
      .from("pro_orders")
      .select("*")
      .eq("user_id", user.id)
      .eq("plan_code", plan.code)
      .eq("status", "pending")
      .gte("created_at", cutoffIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingPending) {
      const amount = Number(existingPending.amount);
      const orderDto: ProOrderDTO = {
        id: existingPending.id,
        user_id: existingPending.user_id,
        plan_code: plan.code,
        plan_name: plan.name,
        amount,
        transfer_code: existingPending.transfer_code,
        status: normalizeProOrderStatus(existingPending.status),
        user_note: existingPending.user_note,
        admin_note: existingPending.admin_note,
        approved_at: existingPending.approved_at,
        created_at: existingPending.created_at,
        updated_at: existingPending.updated_at,
        qr_url: buildProPaymentVietQRUrl({
          amount,
          transferCode: existingPending.transfer_code,
          config: paymentConfig,
        }),
      };

      return NextResponse.json({
        reused: true,
        order: orderDto,
        paymentAccount: {
          bankId: paymentConfig.BANK_ID,
          bankName: paymentConfig.BANK_NAME,
          accountNo: paymentConfig.ACCOUNT_NO,
          accountName: paymentConfig.ACCOUNT_NAME,
        },
      });
    }

    // Sinh mã nội dung chuyển khoản duy nhất: "TINGVI PRO XXXXXX"
    let transferCode = generateProTransferCode();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const { data: conflict } = await admin
        .from("pro_orders")
        .select("id")
        .eq("transfer_code", transferCode)
        .maybeSingle();

      if (!conflict) break;
      transferCode = generateProTransferCode();
    }

    const { data: created, error: insertError } = await admin
      .from("pro_orders")
      .insert({
        user_id: user.id,
        plan_code: plan.code,
        amount: plan.price,
        transfer_code: transferCode,
        status: "pending",
      })
      .select("*")
      .single();

    if (insertError || !created) {
      console.error("[POST /api/pro/orders] Insert error:", insertError);
      return NextResponse.json(
        {
          error: insertError?.message
            ? `Không thể tạo đơn thanh toán: ${insertError.message}`
            : "Không thể tạo đơn thanh toán TingVí Pro.",
        },
        { status: 500 }
      );
    }

    const orderDto: ProOrderDTO = {
      id: created.id,
      user_id: created.user_id,
      plan_code: plan.code,
      plan_name: plan.name,
      amount: Number(created.amount),
      transfer_code: created.transfer_code,
      status: normalizeProOrderStatus(created.status),
      user_note: created.user_note,
      admin_note: created.admin_note,
      approved_at: created.approved_at,
      created_at: created.created_at,
      updated_at: created.updated_at,
      qr_url: buildProPaymentVietQRUrl({
        amount: Number(created.amount),
        transferCode: created.transfer_code,
        config: paymentConfig,
      }),
    };

    return NextResponse.json(
      {
        reused: false,
        order: orderDto,
        paymentAccount: {
          bankId: paymentConfig.BANK_ID,
          bankName: paymentConfig.BANK_NAME,
          accountNo: paymentConfig.ACCOUNT_NO,
          accountName: paymentConfig.ACCOUNT_NAME,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/pro/orders] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tạo đơn thanh toán TingVí Pro.",
      },
      { status: 500 }
    );
  }
}
