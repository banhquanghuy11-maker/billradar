import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildProRequiredResponse,
  getServerUserProStatus,
} from "@/lib/pro/server";
import {
  calculateAmountToCollect,
  calculateMyShare,
  getTodayInHoChiMinh,
} from "@/src/lib/billing-date";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvEscape(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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

    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "csv" ? "csv" : "json";
    const today = getTodayInHoChiMinh();

    let remainingCredits: number | null = null;

    if (format === "csv") {
      const admin = createAdminClient();
      const proStatus = await getServerUserProStatus(admin, user.id, user.email);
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
          return buildProRequiredResponse(
            "Đổi bằng 100 Điểm Ting miễn phí hoặc nâng cấp Pro từ 2k để xuất bảng tính Excel!",
            "recap_csv"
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
            { error: "Lượt Xuất Excel vừa thay đổi, bạn thử lại nhé!" },
            { status: 409 }
          );
        }
        remainingCredits = Math.max(
          0,
          Number(deducted.excel_export_credits ?? 0)
        );
      }
    }

    const [profileRes, itemsRes, logsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("recurring_items")
        .select("*")
        .eq("user_id", user.id)
        .order("next_due_date", { ascending: true }),
      supabase
        .from("payment_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("paid_at", { ascending: false }),
    ]);

    if (itemsRes.error || logsRes.error) {
      return NextResponse.json(
        { error: "Không thể xuất dữ liệu lúc này." },
        { status: 500 }
      );
    }

    const items = itemsRes.data ?? [];
    const logs = logsRes.data ?? [];

    if (format === "csv") {
      const headers = [
        "Tên khoản chi",
        "Danh mục",
        "Loại",
        "Trạng thái",
        "Tổng số tiền",
        "Số người chia",
        "Phần của bạn",
        "Cần thu lại",
        "Đơn vị",
        "Chu kỳ",
        "Ngày neo",
        "Ngày đến hạn",
        "Hóa đơn biến động",
        "Nguồn thanh toán",
        "Tự động gia hạn",
        "Link hủy",
        "Ghi chú",
      ];

      const lines = [headers.map(csvEscape).join(",")];

      for (const item of items) {
        const amount = Number(item.amount);
        const myShare = calculateMyShare(amount, item.split_count);
        const toCollect = calculateAmountToCollect(amount, item.split_count);

        lines.push(
          [
            item.name,
            item.category,
            item.item_type,
            item.status,
            amount,
            item.split_count,
            myShare,
            toCollect,
            item.currency,
            item.billing_cycle,
            item.anchor_day,
            item.next_due_date,
            item.is_variable_amount ? "Có" : "Không",
            item.payment_source ?? "",
            item.auto_renew ? "Có" : "Không",
            item.cancel_url ?? "",
            item.notes ?? "",
          ]
            .map(csvEscape)
            .join(",")
        );
      }

      // Thêm UTF-8 BOM để Excel hiển thị chuẩn tiếng Việt có dấu
      const csvBody = `\uFEFF${lines.join("\r\n")}`;

      return new NextResponse(csvBody, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="tingvi-${today}.csv"`,
          ...(remainingCredits !== null
            ? { "X-TingVi-Excel-Credits-Remaining": String(remainingCredits) }
            : {}),
        },
      });
    }

    const exportPayload = {
      exported_at: new Date().toISOString(),
      app: "TingVí",
      profile: profileRes.data ?? null,
      recurring_items: items,
      payment_logs: logs,
    };

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="tingvi-${today}.json"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi xuất dữ liệu.",
      },
      { status: 500 }
    );
  }
}
