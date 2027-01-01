import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerUserProStatus } from "@/lib/pro/server";
import { formatProOrderRow } from "@/lib/pro/voucher-server";
import { getProPaymentConfig } from "@/src/lib/payment-config";
import type { ProOrderDTO } from "@/src/lib/subscription";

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
        orders = (orderRows ?? []).map((row) =>
          formatProOrderRow(row, paymentConfig)
        );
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
