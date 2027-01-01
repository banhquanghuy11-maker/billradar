import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  adjustWalletBalance,
  ensureDefaultWallets,
} from "@/lib/wallets/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const transferSchema = z.object({
  from_wallet_id: z.string().uuid("Ví nguồn không hợp lệ."),
  to_wallet_id: z.string().uuid("Ví nhận không hợp lệ."),
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền chuyển phải lớn hơn 0.")
    .max(1_000_000_000_000, "Số tiền chuyển quá lớn."),
});

export async function POST(request: Request) {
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

    const body = await request.json().catch(() => null);
    const parsed = transferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin chuyển tiền chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const { from_wallet_id, to_wallet_id } = parsed.data;
    const amount = Math.round(parsed.data.amount);

    if (from_wallet_id === to_wallet_id) {
      return NextResponse.json(
        { error: "Vui lòng chọn 2 ví khác nhau để chuyển tiền." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const existingWallets = await ensureDefaultWallets(admin, user.id);
    const fromExists = existingWallets.find((w) => w.id === from_wallet_id);
    const toExists = existingWallets.find((w) => w.id === to_wallet_id);

    if (!fromExists || !toExists) {
      return NextResponse.json(
        { error: "Không tìm thấy ví nguồn hoặc ví đích." },
        { status: 404 }
      );
    }

    const fromUpdated = await adjustWalletBalance(
      admin,
      user.id,
      from_wallet_id,
      -amount
    );
    const toUpdated = await adjustWalletBalance(
      admin,
      user.id,
      to_wallet_id,
      amount
    );

    const wallets = await ensureDefaultWallets(admin, user.id);
    const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

    return NextResponse.json({
      ok: true,
      from_wallet: fromUpdated,
      to_wallet: toUpdated,
      wallets,
      total_balance: totalBalance,
      message: `Đã chuyển ${amount.toLocaleString("vi-VN")}đ từ ${fromExists.name} sang ${toExists.name}!`,
    });
  } catch (err) {
    console.error("[POST /api/wallets/transfer] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa chuyển được tiền giữa ví, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
