import { after, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { grantCoinsToUser } from "@/lib/coins/server";
import { grantMascotXp } from "@/lib/mascot/xp-server";
import { MASCOT_XP_REWARDS } from "@/src/lib/mascot-evolution";
import { canUserAccessItem, enrichRecurringItems } from "@/lib/groups/server";
import { adjustWalletBalance } from "@/lib/wallets/server";
import { calculateMyShare, calculateNextDueDate } from "@/src/lib/billing-date";
import type { Database } from "@/types/database";
import {
  formatZodError,
  payRecurringItemSchema,
  uuidSchema,
} from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function mapRecurringCategoryToTxCategory(category: string): string {
  const lower = category.toLowerCase();
  if (
    lower.includes("nhà") ||
    lower.includes("trọ") ||
    lower.includes("điện") ||
    lower.includes("nước") ||
    lower.includes("mạng") ||
    lower.includes("wifi") ||
    lower.includes("4g")
  ) {
    return "home";
  }
  if (
    lower.includes("xe") ||
    lower.includes("xăng") ||
    lower.includes("di chuyển")
  ) {
    return "transport";
  }
  if (lower.includes("ăn")) return "food";
  if (
    lower.includes("giải trí") ||
    lower.includes("phim") ||
    lower.includes("nhạc") ||
    lower.includes("netflix") ||
    lower.includes("spotify")
  ) {
    return "entertainment";
  }
  if (lower.includes("sức khỏe") || lower.includes("gym")) return "health";
  if (lower.includes("mua")) return "shopping";
  return "other";
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "ID khoản chi không hợp lệ." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    let rawBody: unknown = {};
    const contentLength = request.headers.get("content-length");
    if (contentLength !== "0") {
      try {
        const text = await request.text();
        if (text.trim().length > 0) {
          rawBody = JSON.parse(text);
        }
      } catch {
        return NextResponse.json(
          { error: "Nội dung JSON không hợp lệ." },
          { status: 400 }
        );
      }
    }

    const parsed = payRecurringItemSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(formatZodError(parsed.error), { status: 400 });
    }

    const admin = createAdminClient();
    const { data: item, error: fetchError } = await admin
      .from("recurring_items")
      .select("*")
      .eq("id", parsedId.data)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể tải khoản chi.", details: fetchError.message },
        { status: 500 }
      );
    }

    if (!item || !(await canUserAccessItem(admin, item, user.id))) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi." },
        { status: 404 }
      );
    }

    const previousEstimate = Number(item.amount);
    const previousLastPaid =
      item.last_paid_amount !== null && item.last_paid_amount !== undefined
        ? Number(item.last_paid_amount)
        : null;

    const paidAmount = Math.round(parsed.data.paid_amount ?? previousEstimate);
    const myShareAmount = calculateMyShare(paidAmount, item.split_count);
    const dueDateSnapshot = item.next_due_date;
    const paidAtIso = parsed.data.paid_at ?? new Date().toISOString();
    const nextDueDate = calculateNextDueDate(
      item.next_due_date,
      item.billing_cycle,
      item.anchor_day,
      item.custom_interval_days
    );

    const selectedWalletId =
      parsed.data.wallet_id !== undefined
        ? parsed.data.wallet_id
        : item.default_wallet_id ?? null;

    const itemUpdate: Database["public"]["Tables"]["recurring_items"]["Update"] =
      {
        next_due_date: nextDueDate,
        sinking_saved_amount: 0,
        last_paid_amount: paidAmount,
      };
    if (item.is_variable_amount && paidAmount > 0) {
      itemUpdate.amount = paidAmount;
    }
    if (parsed.data.wallet_id !== undefined) {
      itemUpdate.default_wallet_id = parsed.data.wallet_id;
    }

    // Chạy song song: lưu lịch sử thanh toán + cập nhật khoản định kỳ + kiểm tra ví hợp lệ
    const [logRes, updateRes, walletCheckRes] = await Promise.all([
      admin
        .from("payment_logs")
        .insert({
          item_id: item.id,
          user_id: user.id,
          paid_amount: paidAmount,
          my_share_amount: myShareAmount,
          currency: item.currency,
          due_date_snapshot: dueDateSnapshot,
          paid_at: paidAtIso,
          note: parsed.data.note ?? null,
        })
        .select("*")
        .single(),
      admin
        .from("recurring_items")
        .update(itemUpdate)
        .eq("id", item.id)
        .select("*")
        .single(),
      parsed.data.record_transaction && myShareAmount > 0 && selectedWalletId
        ? admin
            .from("wallets")
            .select("id")
            .eq("id", selectedWalletId)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (logRes.error || !logRes.data) {
      return NextResponse.json(
        {
          error: "Không thể ghi nhận lịch sử thanh toán.",
          details: logRes.error?.message,
        },
        { status: 500 }
      );
    }

    if (updateRes.error || !updateRes.data) {
      await admin.from("payment_logs").delete().eq("id", logRes.data.id);
      return NextResponse.json(
        {
          error: "Không thể tịnh tiến ngày đến hạn sang kỳ mới.",
          details: updateRes.error?.message,
        },
        { status: 500 }
      );
    }

    const paymentLog = logRes.data;
    const updatedItem = updateRes.data;

    let createdTx: {
      id: string;
      amount: number;
      wallet_id: string | null;
    } | null = null;
    let updatedWallet = null;

    const validWalletId = walletCheckRes.data?.id ?? null;

    const [enrichedList, txInsertRes, walletAdjustRes] = await Promise.all([
      enrichRecurringItems(admin, [updatedItem], user.id),
      parsed.data.record_transaction && myShareAmount > 0
        ? admin
            .from("transactions")
            .insert({
              user_id: user.id,
              wallet_id: validWalletId,
              type: "expense",
              amount: Math.round(myShareAmount),
              category: mapRecurringCategoryToTxCategory(item.category || ""),
              note: (parsed.data.note
                ? `${item.name} · ${parsed.data.note}`
                : `Đóng định kỳ: ${item.name}`
              ).slice(0, 200),
              occurred_at: paidAtIso,
            })
            .select("id, amount, wallet_id")
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      parsed.data.record_transaction && myShareAmount > 0 && validWalletId
        ? adjustWalletBalance(
            admin,
            user.id,
            validWalletId,
            -Math.round(myShareAmount)
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (txInsertRes.data) {
      createdTx = {
        id: txInsertRes.data.id,
        amount: Number(txInsertRes.data.amount),
        wallet_id: txInsertRes.data.wallet_id,
      };
    }
    updatedWallet = walletAdjustRes;

    // Đẩy tác vụ phụ (cộng điểm Ting & +20 XP Bé Ví) ra chạy ngầm sau khi trả phản hồi
    after(async () => {
      try {
        const bgAdmin = createAdminClient();
        await Promise.allSettled([
          grantCoinsToUser(bgAdmin, user.id, "pay_bill", user.email),
          grantMascotXp(bgAdmin, user.id, MASCOT_XP_REWARDS.pay_bill),
        ]);
      } catch (bgErr) {
        console.warn("[POST /api/items/[id]/pay] background reward:", bgErr);
      }
    });

    const diffVsPrevious =
      previousLastPaid !== null ? paidAmount - previousLastPaid : null;
    const diffVsEstimate = paidAmount - previousEstimate;

    return NextResponse.json({
      item: enrichedList[0],
      payment_log: {
        ...paymentLog,
        paid_amount: Number(paymentLog.paid_amount),
        my_share_amount: Number(paymentLog.my_share_amount),
      },
      transaction: createdTx,
      wallet: updatedWallet,
      previous_due_date: dueDateSnapshot,
      next_due_date: nextDueDate,
      previous_last_paid_amount: previousLastPaid,
      diff_vs_previous: diffVsPrevious,
      diff_vs_estimate: diffVsEstimate,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi xác nhận thanh toán.",
      },
      { status: 500 }
    );
  }
}
