import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { grantCoinsToUser } from "@/lib/coins/server";
import { adjustWalletBalance } from "@/lib/wallets/server";
import { uuidSchema } from "@/src/lib/validators";
import { normalizeWalletColor } from "@/src/lib/wallets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const depositSchema = z.object({
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v !== 0, "Số tiền phải khác 0.")
    .refine(
      (v) => Math.abs(v) <= 1_000_000_000_000,
      "Số tiền quá lớn."
    ),
  wallet_id: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(150).optional().default(""),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Mã ống heo không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = depositSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Số tiền chưa hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: piggy, error: readErr } = await admin
      .from("piggy_banks")
      .select("*")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (readErr || !piggy) {
      return NextResponse.json(
        { error: "Không tìm thấy ống heo." },
        { status: 404 }
      );
    }

    const delta = Math.round(parsed.data.amount);
    const prevAmount = Number(piggy.current_amount ?? 0);
    const targetAmount = Number(piggy.target_amount ?? 1);
    const nextAmount = prevAmount + delta;

    if (nextAmount < 0) {
      return NextResponse.json(
        { error: "Số tiền rút vượt quá số đang có trong ống heo." },
        { status: 400 }
      );
    }

    const wasCompleted = Boolean(piggy.is_completed) || prevAmount >= targetAmount;
    const nowCompleted = nextAmount >= targetAmount;
    const justCompleted = !wasCompleted && nowCompleted && delta > 0;
    const nowIso = new Date().toISOString();

    const { data: updatedPiggy, error: updateErr } = await admin
      .from("piggy_banks")
      .update({
        current_amount: nextAmount,
        is_completed: nowCompleted,
        updated_at: nowIso,
      })
      .eq("id", piggy.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateErr || !updatedPiggy) {
      return NextResponse.json(
        { error: updateErr?.message || "Không thể cập nhật ống heo." },
        { status: 500 }
      );
    }

    const walletId = parsed.data.wallet_id ?? null;
    const [logRes, updatedWallet, coinReward] = await Promise.all([
      admin
        .from("piggy_logs")
        .insert({
          piggy_bank_id: piggy.id,
          user_id: user.id,
          wallet_id: walletId,
          amount: delta,
          note:
            parsed.data.note ||
            (delta > 0 ? "Đút heo tiết kiệm" : "Rút bớt từ ống heo"),
          created_at: nowIso,
        })
        .select("*")
        .single(),
      walletId
        ? adjustWalletBalance(admin, user.id, walletId, -delta)
        : Promise.resolve(null),
      delta > 0
        ? grantCoinsToUser(admin, user.id, "piggy_deposit", user.email).catch(
            () => null
          )
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      piggy: {
        ...updatedPiggy,
        target_amount: Number(updatedPiggy.target_amount ?? 0),
        current_amount: Number(updatedPiggy.current_amount ?? 0),
        color: normalizeWalletColor(updatedPiggy.color),
      },
      log: logRes.data
        ? {
            ...logRes.data,
            amount: Number(logRes.data.amount ?? 0),
            wallet_name: updatedWallet?.name ?? null,
          }
        : null,
      wallet: updatedWallet,
      just_completed: justCompleted,
      coin_reward: coinReward,
    });
  } catch (err) {
    console.error("[POST /api/piggy/[id]/deposit] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi đút xu vào ống heo." },
      { status: 500 }
    );
  }
}
