import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  buildSixMonthSeries,
  type PaymentHistoryRecord,
} from "@/src/lib/spending-history";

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
        { error: "Vui lòng đăng nhập để xem thống kê lịch sử." },
        { status: 401 }
      );
    }

    const [logsRes, itemsRes] = await Promise.all([
      supabase
        .from("payment_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("paid_at", { ascending: false }),
      supabase
        .from("recurring_items")
        .select("id, name, category, item_type, split_count, is_variable_amount")
        .eq("user_id", user.id),
    ]);

    if (logsRes.error || itemsRes.error) {
      return NextResponse.json(
        {
          error:
            logsRes.error?.message ||
            itemsRes.error?.message ||
            "Không thể tải dữ liệu lịch sử thanh toán.",
        },
        { status: 500 }
      );
    }

    const itemMap = new Map(
      (itemsRes.data ?? []).map((item) => [item.id, item])
    );

    const records: PaymentHistoryRecord[] = (logsRes.data ?? []).map((log) => {
      const item = itemMap.get(log.item_id);
      return {
        id: log.id,
        item_id: log.item_id,
        paid_at: log.paid_at,
        due_date_snapshot: log.due_date_snapshot,
        paid_amount: Number(log.paid_amount),
        my_share_amount: Number(log.my_share_amount),
        currency: log.currency,
        note: log.note,
        item_name: item?.name ?? "Khoản chi đã xóa",
        item_category: item?.category ?? "Khác",
        item_type: item?.item_type ?? "fixed_bill",
        split_count: item?.split_count ?? 1,
        is_variable_amount: Boolean(item?.is_variable_amount),
      };
    });

    const allSeries = buildSixMonthSeries(records, { onlyVariable: false });
    const variableSeries = buildSixMonthSeries(records, { onlyVariable: true });

    return NextResponse.json({
      all_series: allSeries,
      variable_series: variableSeries,
      total_logs_count: records.length,
      recent_payments: records.slice(0, 15),
    });
  } catch (err) {
    console.error("[GET /api/analytics/history] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải lịch sử chi tiêu.",
      },
      { status: 500 }
    );
  }
}
