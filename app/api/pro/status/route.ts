import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerUserProStatus } from "@/lib/pro/server";
import {
  buildProPaymentVietQRUrl,
  getProPaymentConfig,
} from "@/src/lib/payment-config";
import {
  getProPlan,
  normalizeProOrderStatus,
  type ProOrderDTO,
} from "@/src/lib/subscription";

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
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const proStatus = await getServerUserProStatus(admin, user.id, user.email);
    const paymentConfig = getProPaymentConfig();
    let orders: ProOrderDTO[] = [];

    try {
      const { data: orderRows, error: ordersError } = await admin
        .from("pro_orders")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (ordersError) {
        console.error("[GET /api/pro/status] pro_orders query error:", ordersError);
      } else {
        orders = (orderRows ?? []).map((row) => {
          const plan = getProPlan(row.plan_code);
          const amount = Number(row.amount);
          return {
            id: row.id,
            user_id: row.user_id,
            plan_code: plan?.code ?? "pro_year",
            plan_name: plan?.name ?? row.plan_code,
            amount,
            transfer_code: row.transfer_code,
            status: normalizeProOrderStatus(row.status),
            user_note: row.user_note,
            admin_note: row.admin_note,
            approved_at: row.approved_at,
            created_at: row.created_at,
            updated_at: row.updated_at,
            qr_url: buildProPaymentVietQRUrl({
              amount,
              transferCode: row.transfer_code,
              config: paymentConfig,
            }),
          };
        });
      }
    } catch (ordersError) {
      console.error("[GET /api/pro/status] pro_orders query failed:", ordersError);
    }

    return NextResponse.json({
      isPro: proStatus.isPro,
      isAdmin: proStatus.isAdmin,
      plan: proStatus.plan,
      proExpiresAt: proStatus.proExpiresAt,
      orders,
      paymentAccount: {
        bankId: paymentConfig.BANK_ID,
        bankName: paymentConfig.BANK_NAME,
        accountNo: paymentConfig.ACCOUNT_NO,
        accountName: paymentConfig.ACCOUNT_NAME,
      },
    });
  } catch (err) {
    console.error("[GET /api/pro/status] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể kiểm tra trạng thái TingVí Pro.",
      },
      { status: 500 }
    );
  }
}
