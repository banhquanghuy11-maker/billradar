import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getServerUserProStatus } from "@/lib/pro/server";
import { ensureDefaultWallets } from "@/lib/wallets/server";
import { buildProLimitReachedBody } from "@/src/lib/pro-entitlements";
import {
  buildTransactionsExcelCsv,
  type TxExcelExportRow,
} from "@/src/lib/tx-csv-export";
import {
  getTxCategoryMeta,
  getVnMonthKey,
} from "@/src/lib/wallets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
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
    if (!proStatus.isPro) {
      return NextResponse.json(buildProLimitReachedBody("excel_export"), {
        status: 403,
      });
    }

    const { searchParams } = new URL(request.url);
    const rawMonth = searchParams.get("month")?.trim() ?? "";
    const monthKey = /^\d{4}-\d{2}$/.test(rawMonth)
      ? rawMonth
      : getVnMonthKey();

    const [yStr, mStr] = monthKey.split("-");
    const year = Number(yStr);
    const month = Number(mStr);
    // Mở rộng +/- 1 ngày để không sót giao dịch lệch múi giờ UTC+7, sau đó lọc chính xác theo VN month
    const startUtc = new Date(
      Date.UTC(year, month - 1, 1, -12, 0, 0)
    ).toISOString();
    const endUtc = new Date(
      Date.UTC(year, month, 1, 12, 0, 0)
    ).toISOString();

    const [txRes, wallets] = await Promise.all([
      admin
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .gte("occurred_at", startUtc)
        .lt("occurred_at", endUtc)
        .order("occurred_at", { ascending: false }),
      ensureDefaultWallets(admin, user.id),
    ]);

    if (txRes.error) {
      return NextResponse.json(
        { error: `Không thể xuất báo cáo: ${txRes.error.message}` },
        { status: 500 }
      );
    }

    const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
    const rows: TxExcelExportRow[] = (txRes.data ?? [])
      .filter((row) => getVnMonthKey(row.occurred_at) === monthKey)
      .map((row) => {
        const txType: "income" | "expense" =
          row.type === "income" ? "income" : "expense";
        const catMeta = getTxCategoryMeta(row.category, txType);
        return {
          occurredAt: row.occurred_at,
          type: txType,
          categoryLabel: catMeta.label,
          amount: Number(row.amount ?? 0),
          walletName: row.wallet_id
            ? walletMap.get(row.wallet_id) ?? "Khác"
            : "Khác",
          note: row.note ?? "",
        };
      });

    const csvContent = buildTransactionsExcelCsv(rows);
    const filename = `tingvi-chi-tieu-${monthKey}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[GET /api/transactions/export] Error:", err);
    return NextResponse.json(
      { error: "Không thể xuất bảng chi tiêu Excel lúc này." },
      { status: 500 }
    );
  }
}
