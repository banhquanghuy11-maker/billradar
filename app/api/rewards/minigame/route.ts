import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { getChibiCatchGameReward } from "@/src/lib/chibi-catch-game";
import { normalizeChibiAvatarConfig } from "@/src/lib/chibi-avatar-config";
import { isUserPro } from "@/src/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const gameResultSchema = z.object({
  score: z.number().finite().int().min(0).max(10_000_000),
  caughtCoins: z.number().int().min(0).max(10_000),
  dodgedTraps: z.number().int().min(0).max(10_000),
});

function getTodayUtcRange(today: string) {
  const start = new Date(`${today}T00:00:00+07:00`);
  const next = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: next.toISOString() };
}

async function hasLoggedToday(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  today: string
): Promise<boolean> {
  const { start, end } = getTodayUtcRange(today);
  const { count, error } = await admin
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("type", ["income", "expense"])
    .neq("category", "balance_adjustment")
    .gte("occurred_at", start)
    .lt("occurred_at", end);

  if (error) {
    throw new Error(`Không kiểm tra được giao dịch hôm nay: ${error.message}`);
  }
  return Number(count ?? 0) > 0;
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
    const today = getTodayInHoChiMinh();
    const [loggedToday, profileRes] = await Promise.all([
      hasLoggedToday(admin, user.id, today),
      admin
        .from("profiles")
        .select("avatar_config, minigame_last_played_date")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (profileRes.error) {
      throw new Error(`Không tải được hồ sơ: ${profileRes.error.message}`);
    }
    if (!profileRes.data) {
      return NextResponse.json({ error: "Không tìm thấy hồ sơ." }, { status: 404 });
    }

    const alreadyPlayedToday =
      profileRes.data.minigame_last_played_date === today;
    return NextResponse.json({
      canPlay: loggedToday && !alreadyPlayedToday,
      hasLoggedToday: loggedToday,
      alreadyPlayedToday,
      avatarConfig: normalizeChibiAvatarConfig(profileRes.data.avatar_config),
    });
  } catch (error) {
    console.error("[GET /api/rewards/minigame] Error:", error);
    return NextResponse.json(
      { error: "Chưa tải được trạng thái trò chơi. Bạn thử lại nhé." },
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
    const parsed = gameResultSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Kết quả trò chơi không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const today = getTodayInHoChiMinh();
    const [loggedToday, profileRes] = await Promise.all([
      hasLoggedToday(admin, user.id, today),
      admin
        .from("profiles")
        .select(
          "ting_coins, minigame_last_played_date, plan, pro_expires_at"
        )
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (profileRes.error) {
      throw new Error(`Không tải được hồ sơ: ${profileRes.error.message}`);
    }
    const profile = profileRes.data;
    if (!profile) {
      return NextResponse.json({ error: "Không tìm thấy hồ sơ." }, { status: 404 });
    }
    if (profile.minigame_last_played_date === today) {
      return NextResponse.json(
        { error: "Hôm nay bạn đã nhận thưởng rồi. Hẹn ngày mai chơi tiếp nhé!" },
        { status: 409 }
      );
    }
    if (!loggedToday) {
      return NextResponse.json(
        { error: "Ghi một khoản thu hoặc chi hôm nay để mở vé nhận thưởng nhé." },
        { status: 403 }
      );
    }

    const reward = getChibiCatchGameReward(parsed.data.score);
    const currentCoins = Math.max(0, Number(profile.ting_coins ?? 0));
    const nextCoins = currentCoins + reward;
    let update = admin
      .from("profiles")
      .update({
        ting_coins: nextCoins,
        minigame_last_played_date: today,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id)
      .eq("ting_coins", profile.ting_coins);
    if (profile.minigame_last_played_date) {
      update = update.eq(
        "minigame_last_played_date",
        profile.minigame_last_played_date
      );
    } else {
      update = update.is("minigame_last_played_date", null);
    }
    const { data: updated, error: updateError } = await update
      .select("ting_coins, minigame_last_played_date")
      .maybeSingle();

    if (updateError) {
      throw new Error(`Không cộng được Điểm Ting: ${updateError.message}`);
    }
    if (!updated) {
      const { data: latest } = await admin
        .from("profiles")
        .select("minigame_last_played_date")
        .eq("id", user.id)
        .maybeSingle();
      if (latest?.minigame_last_played_date === today) {
        return NextResponse.json(
          { error: "Hôm nay bạn đã nhận thưởng rồi. Hẹn ngày mai chơi tiếp nhé!" },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Số dư vừa thay đổi. Vui lòng tải lại rồi thử lại nhé." },
        { status: 409 }
      );
    }

    const isPro = isUserPro(
      { plan: profile.plan, pro_expires_at: profile.pro_expires_at },
      user.email
    );
    return NextResponse.json({
      ok: true,
      reward,
      ting_coins: Number(updated.ting_coins),
      is_pro: isPro,
      message: `Bạn nhận được ${reward} Điểm Ting từ Chibi Hứng Xu!`,
    });
  } catch (error) {
    console.error("[POST /api/rewards/minigame] Error:", error);
    return NextResponse.json(
      { error: "Chưa lưu được phần thưởng. Bạn thử lại nhé." },
      { status: 500 }
    );
  }
}
