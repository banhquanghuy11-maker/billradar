import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getServerUserProStatus } from "@/lib/pro/server";
import { ensureDefaultWallets } from "@/lib/wallets/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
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
    let remainingCredits: number | null = null;

    if (!proStatus.isPro) {
      const { data: creditRow } = await admin
        .from("profiles")
        .select("excel_export_credits")
        .eq("id", user.id)
        .maybeSingle();

      const currentCredits = Math.max(
        0,
        Number(creditRow?.excel_export_credits ?? 0)
      );

      if (currentCredits <= 0) {
        return NextResponse.json(
          {
            ...buildProLimitReachedBody("excel_export"),
            error:
              "Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k để xuất bảng tính Excel!",
            can_redeem_points: true,
            points_cost: 100,
          },
          { status: 403 }
        );
      }

      const { data: deducted } = await admin
        .from("profiles")
        .update({
          excel_export_credits: currentCredits - 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id)
        .eq("excel_export_credits", currentCredits)
        .gt("excel_export_credits", 0)
        .select("excel_export_credits")
        .maybeSingle();

      if (!deducted) {
        return NextResponse.json(
          {
            error:
              "Lượt Xuất Excel vừa được sử dụng, bạn kiểm tra lại số lượt nhé!",
          },
          { status: 409 }
        );
      }
      remainingCredits = Math.max(0, Number(deducted.excel_export_credits ?? 0));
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
      console.error("[GET /api/transactions/export] query error:", txRes.error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            txRes.error,
            "Chưa xuất được báo cáo lúc này, bạn thử lại nhé."
          ),
        },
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
        ...(remainingCredits !== null
          ? { "X-TingVi-Excel-Credits-Remaining": String(remainingCredits) }
          : {}),
      },
    });
  } catch (err) {
    console.error("[GET /api/transactions/export] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xuất được bảng chi tiêu Excel lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
