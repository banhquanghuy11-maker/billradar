import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  formatProOrderRow,
  lookupAndValidateVoucherForUser,
} from "@/lib/pro/voucher-server";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import {
  generateProTransferCode,
  getProPaymentConfig,
} from "@/src/lib/payment-config";
import { getProPlanByType } from "@/src/lib/pro-plans";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CREATE_ORDER_LIMIT = 10;
const CREATE_ORDER_WINDOW_MS = 15 * 60 * 1000;
const REUSE_PENDING_WINDOW_MS = 15 * 60 * 1000;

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

    let rawBody: {
      plan_type?: unknown;
      planCode?: unknown;
      voucher_code?: unknown;
    } = {};
    try {
      rawBody = (await request.json()) as typeof rawBody;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu yêu cầu không hợp lệ." },
        { status: 400 }
      );
    }

    // Chấp nhận cả plan_type mới (monthly/yearly/lifetime) lẫn planCode cũ (pro_month/pro_year)
    const plan =
      getProPlanByType(rawBody.plan_type) ?? getProPlanByType(rawBody.planCode);

    if (!plan) {
      return NextResponse.json(
        { error: "Gói nâng cấp không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const paymentConfig = getProPaymentConfig();

    let originalAmount = plan.price;
    let discountAmount = 0;
    let finalAmount = plan.price;
    let appliedVoucherCode: string | null = null;

    if (
      typeof rawBody.voucher_code === "string" &&
      rawBody.voucher_code.trim().length > 0
    ) {
      const check = await lookupAndValidateVoucherForUser(
        admin,
        user.id,
        rawBody.voucher_code,
        plan.price
      );

      if (!check.valid || !check.voucher || !check.pricing) {
        return NextResponse.json({ error: check.message }, { status: 400 });
      }

      if (check.pricing.isFreeActivation) {
        return NextResponse.json(
          {
            code: "FREE_ACTIVATION_AVAILABLE",
            error:
              "Mã ưu đãi này miễn phí 100%! Hãy bấm nút Kích hoạt miễn phí ngay nhé.",
          },
          { status: 400 }
        );
      }

      originalAmount = check.pricing.originalAmount;
      discountAmount = check.pricing.discountAmount;
      finalAmount = check.pricing.finalAmount;
      appliedVoucherCode = check.voucher.code;
    }

    const cutoffIso = new Date(
      Date.now() - REUSE_PENDING_WINDOW_MS
    ).toISOString();

    // Tái sử dụng đơn pending khớp đúng gói, số tiền và mã ưu đãi trong 15 phút gần nhất
    const { data: recentPendings } = await admin
      .from("pro_orders")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .eq("amount", finalAmount)
      .gte("created_at", cutoffIso)
      .order("created_at", { ascending: false })
      .limit(5);

    const existingPending = (recentPendings ?? []).find((row) => {
      const rowType = row.plan_type ?? row.plan_code;
      const matchesPlan =
        rowType === plan.type || rowType === plan.legacyCode;
      const matchesVoucher =
        (row.voucher_code ?? null) === appliedVoucherCode;
      return matchesPlan && matchesVoucher;
    });

    if (existingPending) {
      return NextResponse.json({
        reused: true,
        order: formatProOrderRow(existingPending, paymentConfig),
        paymentAccount: {
          bankId: paymentConfig.BANK_ID,
          bankName: paymentConfig.BANK_NAME,
          accountNo: paymentConfig.ACCOUNT_NO,
          accountName: paymentConfig.ACCOUNT_NAME,
        },
      });
    }

    // Sinh mã nội dung chuyển khoản chuẩn webhook VCB: "TINGVI PRO XXXXXX"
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

    const insertPayload: Database["public"]["Tables"]["pro_orders"]["Insert"] =
      {
        user_id: user.id,
        plan_code: plan.legacyCode,
        plan_type: plan.type,
        original_amount: originalAmount,
        discount_amount: discountAmount,
        voucher_code: appliedVoucherCode,
        amount: finalAmount,
        transfer_code: transferCode,
        status: "pending",
      };

    let { data: created, error: insertError } = await admin
      .from("pro_orders")
      .insert(insertPayload)
      .select("*")
      .single();

    // Dự phòng an toàn nếu cột plan_code cũ có ràng buộc CHECK chỉ cho pro_month/pro_year
    if (
      insertError &&
      plan.type === "lifetime" &&
      /check constraint|plan_code/i.test(insertError.message)
    ) {
      const retry = await admin
        .from("pro_orders")
        .insert({
          ...insertPayload,
          plan_code: "pro_year",
        })
        .select("*")
        .single();
      created = retry.data;
      insertError = retry.error;
    }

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

    return NextResponse.json(
      {
        reused: false,
        order: formatProOrderRow(created, paymentConfig),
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
