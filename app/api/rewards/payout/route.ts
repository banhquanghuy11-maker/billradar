import { NextResponse } from "next/server";
import { z } from "zod";
import { countUserActiveTxDays } from "@/lib/mascot/xp-server";
import { scheduleAdminEssential } from "@/lib/notifications/admin-alerts";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getBankShortName } from "@/src/lib/presets";
import {
  CASH_PRIZE_VALUE_VND,
  mapRewardApiErrorMessage,
} from "@/src/lib/reward-store";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const submitPayoutSchema = z.object({
  spin_id: uuidSchema.optional().nullable(),
  redemption_id: uuidSchema.optional().nullable(),
  bank_code: z.string().trim().min(2).max(20).optional().nullable(),
  bank_bin: z.string().trim().min(2).max(20).optional().nullable(),
  bank_account: z.string().trim().min(4).max(40).optional().nullable(),
  bank_account_no: z.string().trim().min(4).max(40).optional().nullable(),
  bank_account_name: z.string().trim().min(2).max(100),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { code: "UNAUTHORIZED", error: mapRewardApiErrorMessage("UNAUTHORIZED") },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("reward_payout_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25);

    if (error) {
      console.error("[rewards/payout] GET error:", error);
      return NextResponse.json(
        { code: "PAYOUT_LOAD_ERROR", error: "Chưa tải được danh sách đơn nhận Lì xì." },
        { status: 500 }
      );
    }

    return NextResponse.json({ payout_requests: data ?? [] });
  } catch (err) {
    console.error("[rewards/payout] GET unexpected error:", err);
    return NextResponse.json(
      { code: "SERVER_ERROR", error: mapRewardApiErrorMessage("SERVER_ERROR") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, code: "UNAUTHORIZED", error: mapRewardApiErrorMessage("UNAUTHORIZED") },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = submitPayoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_INPUT",
          error: "Vui lòng chọn ngân hàng và nhập đầy đủ số tài khoản, tên chủ TK.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const bankCode = (input.bank_code || input.bank_bin || "").trim();
    const bankAccount = (input.bank_account || input.bank_account_no || "").replace(/\s+/g, "");
    const bankAccountName = input.bank_account_name.trim().toUpperCase();

    if (!bankCode || bankAccount.length < 4 || bankAccountName.length < 2) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_BANK_INFO",
          error: "Vui lòng chọn ngân hàng và nhập đầy đủ số tài khoản, tên chủ TK.",
        },
        { status: 400 }
      );
    }

    if (!input.spin_id && !input.redemption_id) {
      return NextResponse.json(
        {
          ok: false,
          code: "MISSING_SOURCE",
          error: "Thiếu mã lượt trúng thưởng hoặc đơn đổi quà.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    let spinId: string | null = null;
    let redemptionId: string | null = null;
    let prizeCode = "cash_20k";
    let prizeLabel = "Lì xì 20.000đ";
    let amountVnd = CASH_PRIZE_VALUE_VND;

    if (input.spin_id) {
      const { data: spin, error: spinErr } = await admin
        .from("wheel_spins")
        .select("id, user_id, prize_code, prize_label")
        .eq("id", input.spin_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (spinErr) {
        console.error("[rewards/payout] spin lookup error:", spinErr);
        return NextResponse.json(
          { ok: false, code: "DB_ERROR", error: mapRewardApiErrorMessage("DB_ERROR") },
          { status: 500 }
        );
      }

      if (
        !spin ||
        (spin.prize_code !== "cash_20k" &&
          spin.prize_code !== "coffee_20k" &&
          spin.prize_code !== "card_10k")
      ) {
        return NextResponse.json(
          {
            ok: false,
            code: "SPIN_NOT_FOUND",
            error: "Không tìm thấy lượt trúng Lì xì hợp lệ.",
          },
          { status: 404 }
        );
      }

      const { data: existing } = await admin
        .from("reward_payout_requests")
        .select("id")
        .eq("spin_id", spin.id)
        .maybeSingle();

      if (existing) {
        return NextResponse.json(
          {
            ok: false,
            code: "ALREADY_SUBMITTED",
            error: "Bạn đã gửi yêu cầu nhận Lì xì cho lượt quay này rồi.",
          },
          { status: 409 }
        );
      }

      spinId = spin.id;
      prizeCode = spin.prize_code;
      prizeLabel = spin.prize_label || "Lì xì 20.000đ";
      amountVnd = spin.prize_code === "card_10k" ? 10_000 : CASH_PRIZE_VALUE_VND;
    } else if (input.redemption_id) {
      const { data: red, error: redErr } = await admin
        .from("reward_redemptions")
        .select("id, user_id, reward_code, reward_label")
        .eq("id", input.redemption_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (redErr) {
        console.error("[rewards/payout] redemption lookup error:", redErr);
        return NextResponse.json(
          { ok: false, code: "DB_ERROR", error: mapRewardApiErrorMessage("DB_ERROR") },
          { status: 500 }
        );
      }

      if (!red || red.reward_code !== "cash_20k") {
        return NextResponse.json(
          {
            ok: false,
            code: "REDEMPTION_NOT_FOUND",
            error: "Không tìm thấy đơn đổi Lì xì 20.000đ hợp lệ.",
          },
          { status: 404 }
        );
      }

      const { data: existing } = await admin
        .from("reward_payout_requests")
        .select("id")
        .eq("redemption_id", red.id)
        .maybeSingle();

      if (existing) {
        return NextResponse.json(
          {
            ok: false,
            code: "ALREADY_SUBMITTED",
            error: "Bạn đã gửi thông tin ngân hàng cho đơn đổi Lì xì này rồi.",
          },
          { status: 409 }
        );
      }

      redemptionId = red.id;
      prizeCode = "cash_20k";
      prizeLabel = red.reward_label || "Lì xì 20.000đ";
      amountVnd = CASH_PRIZE_VALUE_VND;
    }

    // Ghi đúng tên cột thực tế trên Supabase Singapore (`reward_payout_requests`)
    const { data: created, error: insertErr } = await admin
      .from("reward_payout_requests")
      .insert({
        user_id: user.id,
        spin_id: spinId,
        redemption_id: redemptionId,
        prize_code: prizeCode,
        prize_label: prizeLabel,
        amount_vnd: amountVnd,
        payout_method: "bank",
        bank_code: bankCode,
        bank_account: bankAccount,
        bank_account_name: bankAccountName,
        status: "pending",
      })
      .select("*")
      .single();

    if (insertErr || !created) {
      console.error("[rewards/payout] insert error:", {
        code: insertErr?.code,
        message: insertErr?.message,
        details: insertErr?.details,
        userId: user.id,
        spinId,
        redemptionId,
      });
      return NextResponse.json(
        {
          ok: false,
          code: "PAYOUT_INSERT_ERROR",
          error: mapRewardApiErrorMessage("PAYOUT_INSERT_ERROR", {
            fallback: "Chưa gửi được yêu cầu chuyển khoản (Mã: PAYOUT_INSERT_ERROR).",
          }),
        },
        { status: 500 }
      );
    }

    scheduleAdminEssential(async () => {
      const activity = await countUserActiveTxDays(admin, user.id, {
        windowDays: 30,
      });
      return {
        event: "payout_requested",
        title: `🎁 Đơn nhận ${prizeLabel} mới`,
        body: `Email: ${user.email ?? "Không rõ"}\nNgân hàng: ${getBankShortName(bankCode)} · ${bankAccount} · ${bankAccountName}\nNgày hoạt động thật (30 ngày): ${activity.activeDays}`,
        adminPath: "/admin",
      };
    });

    return NextResponse.json(
      {
        ok: true,
        payout_request: {
          id: created.id,
          user_id: created.user_id,
          spin_id: created.spin_id ?? null,
          redemption_id: created.redemption_id ?? null,
          prize_code: created.prize_code,
          prize_label: created.prize_label,
          amount_vnd: Number(created.amount_vnd ?? amountVnd),
          payout_method: created.payout_method ?? "bank",
          bank_code: created.bank_code ?? bankCode,
          bank_account: created.bank_account ?? bankAccount,
          bank_account_name: created.bank_account_name ?? bankAccountName,
          status: created.status ?? "pending",
          admin_note: created.admin_note ?? null,
          processed_at: created.processed_at ?? null,
          created_at: created.created_at,
        },
        message:
          "Đã gửi thông tin ngân hàng! TingVí sẽ kiểm tra và chuyển khoản VietQR sớm cho bạn.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[rewards/payout] POST unexpected error:", err);
    return NextResponse.json(
      {
        ok: false,
        code: "SERVER_ERROR",
        error: mapRewardApiErrorMessage("SERVER_ERROR"),
      },
      { status: 500 }
    );
  }
}
