import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerUserProStatus } from "@/lib/pro/server";
import { ensureDefaultWallets } from "@/lib/wallets/server";
import { type PiggyBankDTO, type PiggyLogDTO } from "@/src/lib/piggy";
import {
  buildProLimitReachedBody,
  canCreateLimitedResource,
} from "@/src/lib/pro-entitlements";
import { isoDateSchema, uuidSchema } from "@/src/lib/validators";
import { normalizeWalletColor } from "@/src/lib/wallets";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PiggyRow = Database["public"]["Tables"]["piggy_banks"]["Row"];

function formatPiggyRow(row: PiggyRow): PiggyBankDTO {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    target_amount: Number(row.target_amount ?? 0),
    current_amount: Number(row.current_amount ?? 0),
    icon: row.icon || "🐷",
    color: normalizeWalletColor(row.color),
    cover_url: row.cover_url ?? null,
    deadline_date: row.deadline_date ?? null,
    is_completed: Boolean(row.is_completed),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const optionalDeadlineSchema = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  isoDateSchema.nullable().optional()
);

const createPiggySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên mục tiêu.")
    .max(50, "Tên mục tiêu tối đa 50 ký tự."),
  target_amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền mục tiêu phải lớn hơn 0.")
    .max(1_000_000_000_000),
  current_amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v >= 0, "Số tiền hiện có không hợp lệ.")
    .max(1_000_000_000_000)
    .optional()
    .default(0),
  icon: z.string().trim().max(16).optional().default("🐷"),
  color: z
    .enum(["emerald", "sky", "pink", "amber", "violet", "rose"])
    .optional()
    .default("pink"),
  deadline_date: optionalDeadlineSchema,
});

const updatePiggySchema = z.object({
  id: uuidSchema,
  name: z.string().trim().min(1).max(50).optional(),
  target_amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Mục tiêu phải lớn hơn 0.")
    .max(1_000_000_000_000)
    .optional(),
  icon: z.string().trim().max(16).optional(),
  color: z
    .enum(["emerald", "sky", "pink", "amber", "violet", "rose"])
    .optional(),
  deadline_date: optionalDeadlineSchema,
});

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
    const [piggiesRes, logsRes, wallets] = await Promise.all([
      admin
        .from("piggy_banks")
        .select("*")
        .eq("user_id", user.id)
        .order("is_completed", { ascending: true })
        .order("created_at", { ascending: false }),
      admin
        .from("piggy_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      ensureDefaultWallets(admin, user.id),
    ]);

    if (piggiesRes.error) {
      return NextResponse.json(
        { error: `Không thể tải ống heo: ${piggiesRes.error.message}` },
        { status: 500 }
      );
    }

    const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
    const piggyBanks = (piggiesRes.data ?? []).map(formatPiggyRow);
    const logsByPiggy: Record<string, PiggyLogDTO[]> = {};

    for (const row of logsRes.data ?? []) {
      const list = logsByPiggy[row.piggy_bank_id] ?? [];
      list.push({
        id: row.id,
        piggy_bank_id: row.piggy_bank_id,
        user_id: row.user_id,
        wallet_id: row.wallet_id,
        wallet_name: row.wallet_id ? walletMap.get(row.wallet_id) ?? null : null,
        amount: Number(row.amount ?? 0),
        note: row.note ?? "",
        created_at: row.created_at,
      });
      logsByPiggy[row.piggy_bank_id] = list;
    }

    const totalSaved = piggyBanks.reduce((sum, p) => sum + p.current_amount, 0);

    return NextResponse.json({
      piggy_banks: piggyBanks,
      logs_by_piggy: logsByPiggy,
      wallets,
      total_saved: totalSaved,
    });
  } catch (err) {
    console.error("[GET /api/piggy] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi tải ống heo." },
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
    const parsed = createPiggySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Thông tin ống heo chưa hợp lệ." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const targetAmount = Math.round(input.target_amount);
    const currentAmount = Math.round(input.current_amount);
    const nowIso = new Date().toISOString();

    const admin = createAdminClient();

    // Kiểm tra giới hạn bản Miễn phí (tối đa 3 ống heo đang mở — không tính ống đã hoàn thành)
    const [openPiggyCountRes, proStatus] = await Promise.all([
      admin
        .from("piggy_banks")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_completed", false),
      getServerUserProStatus(admin, user.id, user.email),
    ]);

    const openPiggyCount = Number(openPiggyCountRes.count ?? 0);
    const check = canCreateLimitedResource(
      "piggy",
      openPiggyCount,
      proStatus.isPro
    );
    if (!check.allowed) {
      return NextResponse.json(buildProLimitReachedBody("piggy"), {
        status: 403,
      });
    }

    const { data, error } = await admin
      .from("piggy_banks")
      .insert({
        user_id: user.id,
        name: input.name,
        target_amount: targetAmount,
        current_amount: currentAmount,
        icon: input.icon || "🐷",
        color: input.color,
        deadline_date: input.deadline_date ?? null,
        is_completed: currentAmount >= targetAmount,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Không thể tạo ống heo mới." },
        { status: 500 }
      );
    }

    return NextResponse.json({ piggy: formatPiggyRow(data) }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/piggy] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi tạo ống heo." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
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
    const parsed = updatePiggySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Thông tin cập nhật chưa hợp lệ." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("piggy_banks")
      .select("*")
      .eq("id", input.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy ống heo." },
        { status: 404 }
      );
    }

    const nextTarget =
      input.target_amount !== undefined
        ? Math.round(input.target_amount)
        : Number(existing.target_amount);
    const currentAmt = Number(existing.current_amount ?? 0);

    const updatePayload: Database["public"]["Tables"]["piggy_banks"]["Update"] =
      {
        updated_at: new Date().toISOString(),
        is_completed: currentAmt >= nextTarget,
      };
    if (input.name !== undefined) updatePayload.name = input.name;
    if (input.target_amount !== undefined) {
      updatePayload.target_amount = nextTarget;
    }
    if (input.icon !== undefined) updatePayload.icon = input.icon;
    if (input.color !== undefined) updatePayload.color = input.color;
    if (input.deadline_date !== undefined) {
      updatePayload.deadline_date = input.deadline_date;
    }

    const { data, error } = await admin
      .from("piggy_banks")
      .update(updatePayload)
      .eq("id", input.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Không thể sửa ống heo." },
        { status: 500 }
      );
    }

    return NextResponse.json({ piggy: formatPiggyRow(data) });
  } catch (err) {
    console.error("[PATCH /api/piggy] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi cập nhật ống heo." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    let rawId = searchParams.get("id");
    if (!rawId) {
      const body = (await request.json().catch(() => null)) as {
        id?: string;
      } | null;
      rawId = body?.id ?? null;
    }

    const parsedId = uuidSchema.safeParse(rawId);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Mã ống heo không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    await admin
      .from("piggy_logs")
      .delete()
      .eq("piggy_bank_id", parsedId.data)
      .eq("user_id", user.id);

    const { error } = await admin
      .from("piggy_banks")
      .delete()
      .eq("id", parsedId.data)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: `Không thể xóa ống heo: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/piggy] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi xóa ống heo." },
      { status: 500 }
    );
  }
}
