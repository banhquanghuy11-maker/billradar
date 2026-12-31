import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildProRequiredResponse,
  getServerUserProStatus,
} from "@/lib/pro/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import {
  buildPaymentHistoryCsv,
  filterHistoryByRange,
  type HistoryExportRange,
  type PaymentHistoryRecord,
} from "@/src/lib/spending-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseRange(raw: string | null): HistoryExportRange {
  if (raw === "this_month") return "this_month";
  if (raw === "6_months") return "6_months";
  return "all";
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const proStatus = await getServerUserProStatus(admin, user.id, user.email);
    if (!proStatus.isPro) {
      return buildProRequiredResponse(
        "Xuất báo cáo CSV lịch sử chi tiêu là đặc quyền của TingVí Pro (chỉ từ 5.000đ).",
        "recap_csv"
      );
    }

    const { searchParams } = new URL(request.url);
    const range = parseRange(searchParams.get("range"));
    const today = getTodayInHoChiMinh();

    const [logsRes, itemsRes] = await Promise.all([
      admin
        .from("payment_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("paid_at", { ascending: false }),
      admin
        .from("recurring_items")
        .select("id, name, category, item_type, split_count, is_variable_amount")
        .eq("user_id", user.id),
    ]);

    if (logsRes.error || itemsRes.error) {
      return NextResponse.json(
        { error: "Không thể xuất file CSV lịch sử chi tiêu lúc này." },
        { status: 500 }
      );
    }

    const itemMap = new Map(
      (itemsRes.data ?? []).map((item) => [item.id, item])
    );

    const allRecords: PaymentHistoryRecord[] = (logsRes.data ?? []).map(
      (log) => {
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
      }
    );

    const scopedRecords = filterHistoryByRange(allRecords, range);
    const csvContent = buildPaymentHistoryCsv(scopedRecords);

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tingvi-lich-su-chi-tieu-${today}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[GET /api/export/history] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi xuất CSV.",
      },
      { status: 500 }
    );
  }
}
