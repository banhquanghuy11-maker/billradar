import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadAndSyncWheelPrizes } from "@/lib/mascot/xp-server";
import {
  getMonthlyEconomyStats,
  getRewardEconomySettings,
} from "@/lib/rewards/economy-server";
import { CANONICAL_WHEEL_PRIZE_CODES } from "@/src/lib/lucky-wheel";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const prizePatchSchema = z.object({
  id: z.string().trim().min(1).max(80),
  code: z.string().trim().min(1).max(80).optional(),
  weight: z.coerce.number().int().min(0).max(500).optional(),
  remaining_stock: z.coerce.number().int().min(0).max(1000).nullable().optional(),
  monthly_limit: z.coerce.number().int().min(0).max(1000).nullable().optional(),
  min_active_days: z.coerce.number().int().min(0).max(365).optional(),
  is_active: z.boolean().optional(),
});

const patchEconomySchema = z.object({
  settings: z
    .object({
      monthly_budget_vnd: z.coerce.number().int().min(0).max(50_000).optional(),
      revenue_share_percent: z.coerce.number().int().min(0).max(100).optional(),
      seed_budget_vnd: z.coerce.number().int().min(0).max(50_000).optional(),
      weekly_cap_vnd: z.coerce.number().int().min(0).max(50_000).optional(),
      emergency_pause_cash_prizes: z.boolean().optional(),
      wheel_spin_cost: z.coerce.number().int().min(0).max(10_000).optional(),
      wheel_max_daily_spins: z.coerce.number().int().min(1).max(50).optional(),
      daily_checkin_points: z.coerce.number().int().min(0).max(1000).optional(),
      referral_signup_referrer_points: z.coerce.number().int().min(0).max(5000).optional(),
      referral_signup_referred_points: z.coerce.number().int().min(0).max(5000).optional(),
      referral_active_bonus_points: z.coerce.number().int().min(0).max(5000).optional(),
      weekly_share_points: z.coerce.number().int().min(0).max(1000).optional(),
    })
    .optional(),
  prizes: z.array(prizePatchSchema).max(20).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền truy cập Quỹ thưởng." },
      { status: auth.status }
    );
  }

  try {
    const admin = createAdminClient();
    const settings = await getRewardEconomySettings(admin);
    const [monthlyStats, prizes, adjustmentsRes] = await Promise.all([
      getMonthlyEconomyStats(admin, settings),
      loadAndSyncWheelPrizes(admin),
      admin
        .from("admin_point_adjustments")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const rawAdjustments = adjustmentsRes.error ? [] : (adjustmentsRes.data ?? []);
    const resolveAdjustmentUserId = (row: unknown): string => {
      const r = row as Record<string, unknown>;
      return String(r.target_user_id ?? r.user_id ?? "");
    };
    const userIds = Array.from(
      new Set(rawAdjustments.map(resolveAdjustmentUserId).filter(Boolean))
    );

    const userMap = new Map<string, { email: string; name: string }>();
    if (userIds.length > 0) {
      const [profilesRes, authList] = await Promise.all([
        admin
          .from("profiles")
          .select("id, display_name, full_name")
          .in("id", userIds),
        Promise.all(
          userIds.map((uid) =>
            admin.auth.admin
              .getUserById(uid)
              .then((res) => ({ uid, user: res.data.user }))
              .catch(() => ({ uid, user: null }))
          )
        ),
      ]);
      const profById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
      for (const item of authList) {
        const p = profById.get(item.uid);
        const email = item.user?.email ?? "Không rõ";
        const name =
          p?.display_name?.trim() ||
          p?.full_name?.trim() ||
          email.split("@")[0] ||
          "Người dùng";
        userMap.set(item.uid, { email, name });
      }
    }

    const recentAdjustments = rawAdjustments.map((r) => {
      const uid = resolveAdjustmentUserId(r);
      const target = userMap.get(uid);
      return {
        ...r,
        user_id: uid,
        target_user_id: uid,
        user_email: target?.email ?? "Không rõ",
        user_name: target?.name ?? "Người dùng",
      };
    });

    const canonicalSet = new Set<string>(CANONICAL_WHEEL_PRIZE_CODES);
    const activeOrCanonicalPrizes = prizes.filter(
      (p) => canonicalSet.has(p.code) || p.is_active
    );

    return NextResponse.json({
      settings,
      monthlyStats,
      prizes: activeOrCanonicalPrizes,
      recentAdjustments,
    });
  } catch (err) {
    console.error("[GET /api/admin/reward-economy] Error:", err);
    return NextResponse.json(
      { error: "Không thể tải dữ liệu Quỹ thưởng & Kinh tế Điểm." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền chỉnh sửa Quỹ thưởng." },
      { status: auth.status }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = patchEconomySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Cấu hình không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    if (parsed.data.settings) {
      const s = parsed.data.settings;
      // Ghi đúng tên cột thực tế trên Supabase Singapore (`spin_cost_points`, `daily_spin_limit`, `referral_signup_points`)
      const upsertRow: Database["public"]["Tables"]["reward_economy_settings"]["Insert"] =
        {
          id: 1,
          ...(s.monthly_budget_vnd !== undefined
            ? { monthly_budget_vnd: s.monthly_budget_vnd }
            : {}),
          ...(s.revenue_share_percent !== undefined
            ? { revenue_share_percent: s.revenue_share_percent }
            : {}),
          ...(s.seed_budget_vnd !== undefined
            ? { seed_budget_vnd: s.seed_budget_vnd }
            : {}),
          ...(s.weekly_cap_vnd !== undefined
            ? { weekly_cap_vnd: s.weekly_cap_vnd }
            : {}),
          ...(s.emergency_pause_cash_prizes !== undefined
            ? { emergency_pause_cash_prizes: s.emergency_pause_cash_prizes }
            : {}),
          ...(s.wheel_spin_cost !== undefined
            ? { spin_cost_points: s.wheel_spin_cost }
            : {}),
          ...(s.wheel_max_daily_spins !== undefined
            ? { daily_spin_limit: s.wheel_max_daily_spins }
            : {}),
          ...(s.daily_checkin_points !== undefined
            ? { daily_checkin_points: s.daily_checkin_points }
            : {}),
          ...(s.referral_signup_referrer_points !== undefined
            ? { referral_signup_points: s.referral_signup_referrer_points }
            : {}),
          ...(s.referral_active_bonus_points !== undefined
            ? { referral_active_bonus_points: s.referral_active_bonus_points }
            : {}),
          updated_at: nowIso,
        };
      const { error: settingsErr } = await admin
        .from("reward_economy_settings")
        .upsert(upsertRow, { onConflict: "id" });

      if (settingsErr) {
        console.error("[PATCH /api/admin/reward-economy] settings upsert error:", settingsErr);
        return NextResponse.json(
          {
            error: toFriendlyErrorMessage(
              settingsErr,
              "Không lưu được cấu hình Quỹ thưởng, bạn thử lại nhé."
            ),
          },
          { status: 500 }
        );
      }
    }

    if (parsed.data.prizes && parsed.data.prizes.length > 0) {
      await Promise.all(
        parsed.data.prizes.map((p) => {
          const patch: Database["public"]["Tables"]["wheel_prizes"]["Update"] = {};
          if (p.weight !== undefined) patch.weight = p.weight;
          if (p.remaining_stock !== undefined)
            patch.remaining_stock = p.remaining_stock;
          if (p.monthly_limit !== undefined) patch.monthly_limit = p.monthly_limit;
          if (p.min_active_days !== undefined)
            patch.min_active_days = p.min_active_days;
          if (p.is_active !== undefined) patch.is_active = p.is_active;

          if (Object.keys(patch).length === 0) return Promise.resolve();
          const targetCode = p.code ?? (!UUID_REGEX.test(p.id) ? p.id : null);
          if (targetCode) {
            return admin.from("wheel_prizes").update(patch).eq("code", targetCode);
          }
          return admin.from("wheel_prizes").update(patch).eq("id", p.id);
        })
      );
    }

    const nextSettings = await getRewardEconomySettings(admin);
    const [monthlyStats, rawPrizes] = await Promise.all([
      getMonthlyEconomyStats(admin, nextSettings),
      loadAndSyncWheelPrizes(admin),
    ]);
    const canonicalSet = new Set<string>(CANONICAL_WHEEL_PRIZE_CODES);
    const prizes = rawPrizes.filter(
      (p) => canonicalSet.has(p.code) || p.is_active
    );

    return NextResponse.json({
      ok: true,
      settings: nextSettings,
      monthlyStats,
      prizes,
      message: "Đã lưu cấu hình Quỹ thưởng & Kinh tế Điểm (áp dụng ngay lập tức)!",
    });
  } catch (err) {
    console.error("[PATCH /api/admin/reward-economy] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi lưu cấu hình Quỹ thưởng." },
      { status: 500 }
    );
  }
}
