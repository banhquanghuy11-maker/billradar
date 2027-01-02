import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadAndSyncWheelPrizes } from "@/lib/mascot/xp-server";
import { createInAppNotification } from "@/lib/notifications/in-app";
import { computeGamification } from "@/src/lib/gamification";
import {
  CANONICAL_WHEEL_PRIZE_CODES,
  WHEEL_SPIN_COST,
} from "@/src/lib/lucky-wheel";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const processPayoutSchema = z.object({
  mode: z.literal("process_payout"),
  id: uuidSchema,
  decision: z.enum(["completed", "rejected"]),
  admin_note: z.string().trim().max(300).optional().nullable(),
  refund_points: z.boolean().optional(),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const updatePrizeSchema = z.object({
  mode: z.literal("update_prize"),
  prize_id: z.string().trim().min(1).max(80),
  prize_code: z.string().trim().min(1).max(80).optional(),
  remaining_stock: z.coerce.number().int().min(0).max(1000).nullable().optional(),
  monthly_limit: z.coerce.number().int().min(0).max(1000).nullable().optional(),
  min_active_days: z.coerce.number().int().min(0).max(365).optional(),
  weight: z.coerce.number().int().min(0).max(500).optional(),
  is_active: z.boolean().optional(),
});

const patchSchema = z.discriminatedUnion("mode", [
  processPayoutSchema,
  updatePrizeSchema,
]);

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền truy cập khu vực Trả thưởng." },
      { status: auth.status }
    );
  }

  try {
    const admin = createAdminClient();
    const [payoutsRes, prizes] = await Promise.all([
      admin
        .from("reward_payout_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(120),
      loadAndSyncWheelPrizes(admin),
    ]);

    const rows = payoutsRes.data ?? [];
    const userIds = Array.from(new Set(rows.map((r) => r.user_id)));

    const userInfoMap = new Map<
      string,
      {
        email: string;
        display_name: string;
        active_days: number;
        total_transactions: number;
        current_streak: number;
      }
    >();

    if (userIds.length > 0) {
      const [profilesRes, txsRes, paymentsRes, authResults] = await Promise.all([
        admin
          .from("profiles")
          .select("id, display_name, full_name")
          .in("id", userIds),
        admin
          .from("transactions")
          .select("user_id, occurred_at")
          .in("user_id", userIds),
        admin
          .from("payment_logs")
          .select("user_id, paid_at, due_date_snapshot")
          .in("user_id", userIds),
        Promise.all(
          userIds.map((uid) =>
            admin.auth.admin
              .getUserById(uid)
              .then((res) => ({ uid, user: res.data.user }))
              .catch(() => ({ uid, user: null }))
          )
        ),
      ]);

      const profileByUid = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
      const authByUid = new Map(authResults.map((a) => [a.uid, a.user]));

      const vnFmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });

      const txDaysByUid = new Map<string, Set<string>>();
      const txCountByUid = new Map<string, number>();
      for (const tx of txsRes.data ?? []) {
        txCountByUid.set(tx.user_id, (txCountByUid.get(tx.user_id) ?? 0) + 1);
        const d = new Date(tx.occurred_at);
        if (!Number.isNaN(d.getTime())) {
          const set = txDaysByUid.get(tx.user_id) ?? new Set<string>();
          set.add(vnFmt.format(d));
          txDaysByUid.set(tx.user_id, set);
        }
      }

      const paymentsByUid = new Map<
        string,
        Array<{ paid_at: string; due_date_snapshot: string }>
      >();
      for (const p of paymentsRes.data ?? []) {
        const list = paymentsByUid.get(p.user_id) ?? [];
        list.push({
          paid_at: p.paid_at,
          due_date_snapshot: p.due_date_snapshot,
        });
        paymentsByUid.set(p.user_id, list);
      }

      for (const uid of userIds) {
        const prof = profileByUid.get(uid);
        const authUser = authByUid.get(uid);
        const email = authUser?.email ?? "Không rõ";
        const metaName =
          typeof authUser?.user_metadata?.full_name === "string"
            ? authUser.user_metadata.full_name
            : null;
        const displayName =
          prof?.display_name?.trim() ||
          prof?.full_name?.trim() ||
          metaName?.trim() ||
          email.split("@")[0] ||
          "Người dùng";

        const streak = computeGamification({
          payments: paymentsByUid.get(uid) ?? [],
          items: [],
          groupsCount: 0,
          hasBankConfig: false,
        }).currentStreak;

        userInfoMap.set(uid, {
          email,
          display_name: displayName,
          active_days: txDaysByUid.get(uid)?.size ?? 0,
          total_transactions: txCountByUid.get(uid) ?? 0,
          current_streak: streak,
        });
      }
    }

    const enrichedPayouts = rows.map((row) => {
      const r = row as unknown as Record<string, unknown>;
      const userId = String(r.user_id ?? "");
      const trust = userInfoMap.get(userId) ?? {
        email: "Không rõ",
        display_name: "Người dùng",
        active_days: 0,
        total_transactions: 0,
        current_streak: 0,
      };
      const rawMethod = String(r.payout_type ?? r.payout_method ?? "bank");
      return {
        ...row,
        prize_name: String(r.prize_name ?? r.prize_label ?? r.prize_code ?? ""),
        payout_type:
          rawMethod === "phone_card" || rawMethod === "card"
            ? "phone_card"
            : "bank",
        amount: Math.max(0, Number(r.amount ?? r.amount_vnd ?? 0) || 0),
        bank_bin: (r.bank_bin ?? r.bank_code ?? null) as string | null,
        bank_account_no: (r.bank_account_no ?? r.bank_account ?? null) as
          | string
          | null,
        telco: (r.telco ?? r.carrier ?? null) as string | null,
        points_refunded: Boolean(r.points_refunded),
        user_email: trust.email,
        user_name: trust.display_name,
        trust_active_days: trust.active_days,
        trust_total_transactions: trust.total_transactions,
        trust_current_streak: trust.current_streak,
      };
    });

    const pendingCount = enrichedPayouts.filter(
      (p) => p.status === "pending"
    ).length;

    const canonicalSet = new Set<string>(CANONICAL_WHEEL_PRIZE_CODES);
    const activeOrCanonicalPrizes = prizes.filter(
      (p) => canonicalSet.has(p.code) || p.is_active
    );

    return NextResponse.json({
      payout_requests: enrichedPayouts,
      pending_count: pendingCount,
      wheel_prizes: activeOrCanonicalPrizes,
    });
  } catch (err) {
    console.error("[GET /api/admin/payouts] Error:", err);
    return NextResponse.json(
      { error: "Không thể tải danh sách yêu cầu trả thưởng." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền xử lý trả thưởng." },
      { status: auth.status }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  try {
    if (parsed.data.mode === "update_prize") {
      const {
        prize_id,
        prize_code,
        remaining_stock,
        monthly_limit,
        min_active_days,
        weight,
        is_active,
      } = parsed.data;

      const patch: Database["public"]["Tables"]["wheel_prizes"]["Update"] = {
        updated_at: nowIso,
      };
      if (remaining_stock !== undefined) patch.remaining_stock = remaining_stock;
      if (monthly_limit !== undefined) patch.monthly_limit = monthly_limit;
      if (min_active_days !== undefined) patch.min_active_days = min_active_days;
      if (weight !== undefined) patch.weight = weight;
      if (is_active !== undefined) patch.is_active = is_active;

      const byId = UUID_REGEX.test(prize_id);
      const { data: updatedPrize, error: prizeErr } = await admin
        .from("wheel_prizes")
        .update(patch)
        .eq(byId ? "id" : "code", byId ? prize_id : (prize_code ?? prize_id))
        .select("*")
        .single();

      if (prizeErr || !updatedPrize) {
        console.error("[PATCH /api/admin/payouts] update_prize error:", prizeErr);
        return NextResponse.json(
          {
            error: toFriendlyErrorMessage(
              prizeErr,
              "Chưa cập nhật được giải thưởng, bạn thử lại nhé."
            ),
          },
          { status: 500 }
        );
      }

      const prizeRaw = updatedPrize as unknown as Record<string, unknown>;
      const prizeDisplayName = String(
        prizeRaw.name ?? prizeRaw.label ?? prizeRaw.code ?? ""
      );

      return NextResponse.json({
        ok: true,
        prize: updatedPrize,
        message: `Đã cập nhật ô "${prizeDisplayName}"!`,
      });
    }

    // Xử lý duyệt / từ chối 1 yêu cầu trả thưởng thật
    const { id, decision, admin_note, refund_points } = parsed.data;
    const trimmedNote = admin_note?.trim() || null;
    const shouldRefund = decision === "rejected" && Boolean(refund_points);

    const { data: updated, error: updateErr } = await admin
      .from("reward_payout_requests")
      .update({
        status: decision,
        admin_note: trimmedNote,
        points_refunded: shouldRefund,
        processed_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", id)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();

    if (updateErr) {
      console.error("[PATCH /api/admin/payouts] process_payout error:", updateErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            updateErr,
            "Chưa cập nhật được yêu cầu trả thưởng, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Yêu cầu này đã được xử lý trước đó rồi." },
        { status: 409 }
      );
    }

    const updatedRaw = updated as unknown as Record<string, unknown>;
    const resolvedPrizeName = String(
      updatedRaw.prize_name ?? updatedRaw.prize_label ?? updatedRaw.prize_code ?? "Phần thưởng"
    );

    if (shouldRefund) {
      const { data: prof } = await admin
        .from("profiles")
        .select("ting_coins")
        .eq("id", updated.user_id)
        .maybeSingle();
      const nextCoins = Math.max(0, Number(prof?.ting_coins ?? 0)) + WHEEL_SPIN_COST;
      await admin
        .from("profiles")
        .update({ ting_coins: nextCoins, updated_at: nowIso })
        .eq("id", updated.user_id);
    }

    // Tạo thông báo trong app + bắn Web Push ngay cho user
    if (decision === "completed") {
      await createInAppNotification(admin, {
        userId: updated.user_id,
        type: "payout_completed",
        title: `🎉 Đã trao thưởng: ${resolvedPrizeName}!`,
        body: trimmedNote
          ? `Phần thưởng ${resolvedPrizeName} đã hoàn tất · ${trimmedNote}`
          : `Phần thưởng ${resolvedPrizeName} của bạn đã được trao thành công! Chạm để xem chi tiết.`,
        actionUrl: "/?open=wheel",
        metadata: { payout_id: updated.id, prize_name: resolvedPrizeName },
        sendPush: true,
        pushTag: `tingvi-payout-done-${updated.id}`,
      });
    } else {
      await createInAppNotification(admin, {
        userId: updated.user_id,
        type: "payout_rejected",
        title: `Thông báo về quà ${resolvedPrizeName}`,
        body: `${trimmedNote || "Yêu cầu chưa đủ điều kiện trao thưởng."}${shouldRefund ? ` Đã hoàn lại +${WHEEL_SPIN_COST} Điểm Ting cho bạn.` : ""}`,
        actionUrl: "/?open=wheel",
        metadata: { payout_id: updated.id, refunded: shouldRefund },
        sendPush: true,
        pushTag: `tingvi-payout-rej-${updated.id}`,
      });
    }

    return NextResponse.json({
      ok: true,
      payout_request: updated,
      message:
        decision === "completed"
          ? `Đã hoàn tất trao thưởng "${resolvedPrizeName}" và gửi thông báo cho người dùng!`
          : `Đã từ chối yêu cầu${shouldRefund ? ` và hoàn +${WHEEL_SPIN_COST} Điểm Ting` : ""}.`,
    });
  } catch (err) {
    console.error("[PATCH /api/admin/payouts] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi xử lý yêu cầu trả thưởng." },
      { status: 500 }
    );
  }
}
