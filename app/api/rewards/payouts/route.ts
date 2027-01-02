import { NextResponse } from "next/server";
import { z } from "zod";
import { scheduleAdminEssential } from "@/lib/notifications/admin-alerts";
import { countUserActiveTxDays } from "@/lib/mascot/xp-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getPayoutTypeForReward, TELCO_OPTIONS } from "@/src/lib/lucky-wheel";
import { getBankShortName } from "@/src/lib/presets";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const claimPayoutSchema = z.object({
  spin_id: uuidSchema,
  bank_bin: z.string().trim().max(20).optional().nullable(),
  bank_name: z.string().trim().max(80).optional().nullable(),
  bank_account_no: z.string().trim().max(40).optional().nullable(),
  bank_account_name: z.string().trim().max(100).optional().nullable(),
  phone_number: z.string().trim().max(20).optional().nullable(),
  telco: z.enum(TELCO_OPTIONS).optional().nullable(),
});

function schedulePayoutAdminAlert(params: {
  admin: ReturnType<typeof createAdminClient>;
  userId: string;
  userEmail: string | null | undefined;
  prizeName: string;
  payoutType: "bank" | "phone_card";
}) {
  scheduleAdminEssential(async () => {
    const activity = await countUserActiveTxDays(params.admin, params.userId, {
      windowDays: 30,
    });
    return {
      event: "payout_requested",
      title: `🎁 Đơn nhận quà thật mới (${params.prizeName})`,
      body: `Email: ${params.userEmail ?? "Không có email"}\nPhương thức nhận: ${
        params.payoutType === "bank" ? "Chuyển khoản ngân hàng" : "Nhận thưởng qua SĐT"
      }\nSố ngày hoạt động thật (30 ngày): ${activity.activeDays}`,
      adminPath: "/admin",
    };
  });
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("reward_payout_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      console.error("[GET /api/rewards/payouts] query error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa tải được lịch sử nhận thưởng, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ payout_requests: data ?? [] });
  } catch (err) {
    console.error("[GET /api/rewards/payouts] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được danh sách yêu cầu nhận thưởng, bạn thử lại nhé."
        ),
      },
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
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = claimPayoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin nhận thưởng chưa hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const input = parsed.data;

    // 1. Xác minh lượt quay thuộc về user và là giải thưởng thật
    const { data: spin } = await admin
      .from("wheel_spins")
      .select("*")
      .eq("id", input.spin_id)
      .eq("user_id", user.id)
      .maybeSingle();

    const rawSpin = spin as unknown as Record<string, unknown> | null;
    const spinRequiresPayout = rawSpin
      ? typeof rawSpin.requires_payout === "boolean"
        ? rawSpin.requires_payout
        : rawSpin.prize_code === "cash_20k" ||
          rawSpin.prize_code === "coffee_20k" ||
          rawSpin.prize_code === "card_10k"
      : false;

    if (!spin || !rawSpin || !spinRequiresPayout) {
      return NextResponse.json(
        { error: "Không tìm thấy lượt trúng quà thật hợp lệ." },
        { status: 404 }
      );
    }

    const spinPrizeCode = String(rawSpin.prize_code ?? "");
    const spinPrizeName = String(
      rawSpin.prize_name ?? rawSpin.prize_label ?? spinPrizeCode
    );
    const spinRewardType = String(
      rawSpin.reward_type ??
        (spinPrizeCode === "card_10k" ? "phone_card" : "cash_bank")
    );
    const spinRewardValue = Number(
      rawSpin.reward_value ??
        rawSpin.value_amount ??
        (spinPrizeCode === "card_10k" ? 10_000 : 20_000)
    );

    const payoutType = getPayoutTypeForReward(spinRewardType);
    if (!payoutType) {
      return NextResponse.json(
        { error: "Giải thưởng này không cần gửi yêu cầu trả thưởng." },
        { status: 400 }
      );
    }

    // 2. Chống gửi trùng cho cùng 1 lượt quay
    const { data: existing } = await admin
      .from("reward_payout_requests")
      .select("id")
      .eq("spin_id", spin.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "Bạn đã gửi yêu cầu nhận quà cho lượt quay này rồi." },
        { status: 409 }
      );
    }

    // 3. Validate thông tin theo loại quà
    if (payoutType === "bank") {
      const bin = (input.bank_bin || "").trim();
      const accNo = (input.bank_account_no || "").replace(/\s+/g, "");
      const accName = (input.bank_account_name || "").trim().toUpperCase();
      if (!bin || accNo.length < 4 || accName.length < 2) {
        return NextResponse.json(
          { error: "Vui lòng chọn ngân hàng và nhập đủ số tài khoản, tên chủ TK." },
          { status: 400 }
        );
      }

      const resolvedBankName = input.bank_name?.trim() || getBankShortName(bin);
      const { data: created, error: insertErr } = await admin
        .from("reward_payout_requests")
        .insert({
          user_id: user.id,
          spin_id: spin.id,
          prize_code: spinPrizeCode,
          prize_name: spinPrizeName,
          payout_type: "bank",
          amount: Math.max(1000, Number(spinRewardValue || 20_000)),
          bank_bin: bin,
          bank_name: resolvedBankName,
          bank_account_no: accNo,
          bank_account_name: accName,
          status: "pending",
        })
        .select("*")
        .single();

      if (insertErr || !created) {
        return NextResponse.json(
          { error: "Không thể gửi yêu cầu nhận thưởng. Bạn thử lại nhé!" },
          { status: 500 }
        );
      }

      schedulePayoutAdminAlert({
        admin,
        userId: user.id,
        userEmail: user.email,
        prizeName: created.prize_name,
        payoutType: "bank",
      });

      return NextResponse.json(
        {
          ok: true,
          payout_request: created,
          message:
            "Đã gửi yêu cầu nhận thưởng! Admin đang kiểm tra và sẽ chuyển khoản sớm cho bạn.",
        },
        { status: 201 }
      );
    }

    // Loại phone_card
    const phone = (input.phone_number || "").replace(/[^\d+]/g, "");
    const telco = input.telco ?? null;
    if (phone.length < 9 || phone.length > 13 || !telco) {
      return NextResponse.json(
        { error: "Vui lòng nhập số điện thoại hợp lệ và chọn đúng nhà mạng." },
        { status: 400 }
      );
    }

    const { data: created, error: insertErr } = await admin
      .from("reward_payout_requests")
      .insert({
        user_id: user.id,
        spin_id: spin.id,
        prize_code: spinPrizeCode,
        prize_name: spinPrizeName,
        payout_type: "phone_card",
        amount: Math.max(1000, Number(spinRewardValue || 10_000)),
        phone_number: phone,
        telco,
        status: "pending",
      })
      .select("*")
      .single();

    if (insertErr || !created) {
      return NextResponse.json(
        { error: "Không thể gửi yêu cầu nhận thưởng. Bạn thử lại nhé!" },
        { status: 500 }
      );
    }

    schedulePayoutAdminAlert({
      admin,
      userId: user.id,
      userEmail: user.email,
      prizeName: created.prize_name,
      payoutType: "phone_card",
    });

    return NextResponse.json(
      {
        ok: true,
        payout_request: created,
        message:
          "Đã gửi yêu cầu nhận thưởng! Admin đang kiểm tra và sẽ xử lý sớm cho bạn.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/rewards/payouts] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa gửi được yêu cầu nhận thưởng, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
