import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createInAppNotification } from "@/lib/notifications/in-app";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const adjustPointsSchema = z.object({
  identifier: z.string().trim().min(2, "Nhập email hoặc ID người dùng.").max(160),
  delta_points: z.coerce
    .number()
    .int()
    .min(-100_000)
    .max(100_000)
    .refine((v) => v !== 0, "Số điểm cộng/trừ phải khác 0."),
  reason: z.string().trim().min(2, "Vui lòng nhập lý do rõ ràng.").max(240),
});

async function resolveTargetUser(
  admin: ReturnType<typeof createAdminClient>,
  identifier: string
): Promise<{ id: string; email: string } | null> {
  if (uuidSchema.safeParse(identifier).success) {
    const { data } = await admin.auth.admin.getUserById(identifier);
    if (data.user) {
      return { id: data.user.id, email: data.user.email ?? "" };
    }
    return null;
  }

  const targetEmail = identifier.trim().toLowerCase();
  let page = 1;
  while (page <= 15) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) break;
    const users = data.users ?? [];
    const matched = users.find(
      (u) => (u.email ?? "").trim().toLowerCase() === targetEmail
    );
    if (matched) {
      return { id: matched.id, email: matched.email ?? targetEmail };
    }
    if (users.length < 1000) break;
    page += 1;
  }
  return null;
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền điều chỉnh Điểm Ting." },
      { status: auth.status }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = adjustPointsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminClient();
    const target = await resolveTargetUser(admin, parsed.data.identifier);
    if (!target) {
      return NextResponse.json(
        { error: "Không tìm thấy người dùng với email/ID này." },
        { status: 404 }
      );
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("ting_coins, display_name, full_name")
      .eq("id", target.id)
      .maybeSingle();

    const balanceBefore = Math.max(0, Number(profile?.ting_coins ?? 50));
    const balanceAfter = Math.max(0, balanceBefore + parsed.data.delta_points);
    const nowIso = new Date().toISOString();

    const { error: updateErr } = await admin.from("profiles").upsert(
      {
        id: target.id,
        ting_coins: balanceAfter,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    );

    if (updateErr) {
      return NextResponse.json(
        { error: `Không thể cập nhật Điểm Ting: ${updateErr.message}` },
        { status: 500 }
      );
    }

    const { data: logRow } = await admin
      .from("admin_point_adjustments")
      .insert({
        target_user_id: target.id,
        admin_email: auth.user.email ?? "admin",
        delta_points: parsed.data.delta_points,
        balance_before: balanceBefore,
        balance_after: balanceAfter,
        reason: parsed.data.reason,
      })
      .select("*")
      .maybeSingle();

    const isPositive = parsed.data.delta_points > 0;
    const absPts = Math.abs(parsed.data.delta_points);

    await createInAppNotification(admin, {
      userId: target.id,
      type: "general",
      title: isPositive
        ? `🎁 Admin vừa tặng bạn +${absPts} Điểm Ting!`
        : `📌 Điều chỉnh Điểm Ting (-${absPts} điểm)`,
      body: `Lý do: ${parsed.data.reason} · Số dư mới: ${balanceAfter} điểm.`,
      actionUrl: "/?open=wheel",
      metadata: {
        delta_points: parsed.data.delta_points,
        balance_after: balanceAfter,
      },
      sendPush: true,
      pushTag: `tingvi-admin-pts-${logRow?.id ?? Date.now()}`,
    });

    const userName =
      profile?.display_name?.trim() ||
      profile?.full_name?.trim() ||
      target.email.split("@")[0] ||
      "Người dùng";

    return NextResponse.json({
      ok: true,
      adjustment: logRow
        ? {
            ...logRow,
            user_id: target.id,
            target_user_id: target.id,
            user_email: target.email,
            user_name: userName,
          }
        : null,
      balance_before: balanceBefore,
      balance_after: balanceAfter,
      message: isPositive
        ? `Đã tặng +${absPts} Điểm Ting cho ${target.email} (số dư: ${balanceAfter})!`
        : `Đã trừ -${absPts} Điểm Ting của ${target.email} (còn: ${balanceAfter}).`,
    });
  } catch (err) {
    console.error("[POST /api/admin/points-adjust] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi điều chỉnh Điểm Ting." },
      { status: 500 }
    );
  }
}
