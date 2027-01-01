import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { grantCoinsToUser } from "@/lib/coins/server";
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
    return "housing";
  }
  if (lower.includes("xe") || lower.includes("xăng") || lower.includes("di chuyển")) {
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

    const paidAmount = parsed.data.paid_amount ?? Number(item.amount);
    const myShareAmount = calculateMyShare(paidAmount, item.split_count);
    const dueDateSnapshot = item.next_due_date;
    const nextDueDate = calculateNextDueDate(
      item.next_due_date,
      item.billing_cycle,
      item.anchor_day,
      item.custom_interval_days
    );

    const { data: paymentLog, error: logError } = await admin
      .from("payment_logs")
      .insert({
        item_id: item.id,
        user_id: user.id,
        paid_amount: paidAmount,
        my_share_amount: myShareAmount,
        currency: item.currency,
        due_date_snapshot: dueDateSnapshot,
        paid_at: parsed.data.paid_at ?? new Date().toISOString(),
        note: parsed.data.note ?? null,
      })
      .select("*")
      .single();

    if (logError || !paymentLog) {
      return NextResponse.json(
        {
          error: "Không thể ghi nhận lịch sử thanh toán.",
          details: logError?.message,
        },
        { status: 500 }
      );
    }

    // Đẩy ngày đến hạn sang chu kỳ mới, reset Quỹ gom dài kỳ & nhớ default_wallet_id nếu có chọn ví
    const selectedWalletId =
      parsed.data.wallet_id !== undefined
        ? parsed.data.wallet_id
        : item.default_wallet_id ?? null;

    const itemUpdate: Database["public"]["Tables"]["recurring_items"]["Update"] = {
      next_due_date: nextDueDate,
      sinking_saved_amount: 0,
    };
    if (parsed.data.wallet_id !== undefined) {
      itemUpdate.default_wallet_id = parsed.data.wallet_id;
    }

    const { data: updatedItem, error: updateError } = await admin
      .from("recurring_items")
      .update(itemUpdate)
      .eq("id", item.id)
      .select("*")
      .single();

    if (updateError || !updatedItem) {
      await admin.from("payment_logs").delete().eq("id", paymentLog.id);

      return NextResponse.json(
        {
          error: "Không thể tịnh tiến ngày đến hạn sang kỳ mới.",
          details: updateError?.message,
        },
        { status: 500 }
      );
    }

    // Nếu bật liên kết Sổ chi tiêu và có số tiền > 0 -> trừ ví & tạo bản ghi transactions
    let createdTx: { id: string; amount: number; wallet_id: string | null } | null = null;
    let updatedWallet = null;

    if (parsed.data.record_transaction && myShareAmount > 0) {
      let validWalletId: string | null = null;
      if (selectedWalletId) {
        const { data: walletCheck } = await admin
          .from("wallets")
          .select("id")
          .eq("id", selectedWalletId)
          .eq("user_id", user.id)
          .maybeSingle();
        if (walletCheck) {
          validWalletId = walletCheck.id;
        }
      }

      const paidAtIso = parsed.data.paid_at ?? new Date().toISOString();
      const txCategory = mapRecurringCategoryToTxCategory(item.category || "");
      const txNote = parsed.data.note
        ? `${item.name} · ${parsed.data.note}`
        : `Đóng định kỳ: ${item.name}`;

      const [txInsertRes, walletAdjustRes] = await Promise.all([
        admin
          .from("transactions")
          .insert({
            user_id: user.id,
            wallet_id: validWalletId,
            type: "expense",
            amount: Math.round(myShareAmount),
            category: txCategory,
            note: txNote.slice(0, 200),
            occurred_at: paidAtIso,
          })
          .select("id, amount, wallet_id")
          .maybeSingle(),
        validWalletId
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
    }

    const [[enriched], coinReward] = await Promise.all([
      enrichRecurringItems(admin, [updatedItem], user.id),
      grantCoinsToUser(admin, user.id, "pay_bill", user.email).catch(
        () => null
      ),
    ]);

    return NextResponse.json({
      item: enriched,
      payment_log: {
        ...paymentLog,
        paid_amount: Number(paymentLog.paid_amount),
        my_share_amount: Number(paymentLog.my_share_amount),
      },
      transaction: createdTx,
      wallet: updatedWallet,
      previous_due_date: dueDateSnapshot,
      next_due_date: nextDueDate,
      coin_reward: coinReward,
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
