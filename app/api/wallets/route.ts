import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerUserProStatus } from "@/lib/pro/server";
import { ensureDefaultWallets, formatWalletRow } from "@/lib/wallets/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  buildProLimitReachedBody,
  canCreateLimitedResource,
} from "@/src/lib/pro-entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createWalletSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên ví.")
    .max(40, "Tên ví tối đa 40 ký tự."),
  type: z.enum(["cash", "bank", "ewallet", "other"]).default("other"),
  balance: z.coerce
    .number()
    .refine((v) => Number.isFinite(v), "Số dư không hợp lệ.")
    .min(-1_000_000_000_000)
    .max(1_000_000_000_000)
    .default(0),
  icon: z.string().trim().max(32).default("wallet"),
  color: z
    .enum(["emerald", "sky", "pink", "amber", "violet", "rose"])
    .default("emerald"),
  is_default: z.boolean().optional(),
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
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const wallets = await ensureDefaultWallets(admin, user.id);
    const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

    return NextResponse.json({
      wallets,
      total_balance: totalBalance,
    });
  } catch (err) {
    console.error("[GET /api/wallets] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được danh sách ví, bạn thử lại nhé."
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
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createWalletSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin ví chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const [existing, proStatus] = await Promise.all([
      ensureDefaultWallets(admin, user.id),
      getServerUserProStatus(admin, user.id, user.email),
    ]);

    const check = canCreateLimitedResource(
      "wallets",
      existing.length,
      proStatus.isPro
    );
    if (!check.allowed) {
      return NextResponse.json(buildProLimitReachedBody("wallets"), {
        status: 403,
      });
    }

    if (existing.length >= 25) {
      return NextResponse.json(
        { error: "Bạn đã tạo tối đa 25 ví." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const nowIso = new Date().toISOString();

    if (input.is_default) {
      await admin
        .from("wallets")
        .update({ is_default: false, updated_at: nowIso })
        .eq("user_id", user.id);
    }

    const { data, error } = await admin
      .from("wallets")
      .insert({
        user_id: user.id,
        name: input.name,
        type: input.type,
        balance: Math.round(input.balance),
        icon: input.icon || input.type,
        color: input.color,
        is_default: Boolean(input.is_default),
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select("*")
      .single();

    if (error || !data) {
      console.error("[POST /api/wallets] insert error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa tạo được ví mới, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { wallet: formatWalletRow(data) },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/wallets] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tạo được ví mới, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
