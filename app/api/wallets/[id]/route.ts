import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatWalletRow } from "@/lib/wallets/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateWalletSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên ví.")
    .max(40, "Tên ví tối đa 40 ký tự.")
    .optional(),
  type: z.enum(["cash", "bank", "ewallet", "other"]).optional(),
  balance: z.coerce
    .number()
    .refine((v) => Number.isFinite(v), "Số dư không hợp lệ.")
    .min(-1_000_000_000_000)
    .max(1_000_000_000_000)
    .optional(),
  icon: z.string().trim().max(32).optional(),
  color: z
    .enum(["emerald", "sky", "pink", "amber", "violet", "rose"])
    .optional(),
  is_default: z.boolean().optional(),
});

export async function PATCH(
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
      return NextResponse.json(
        { error: "Vui lòng đăng nhập." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Mã ví không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateWalletSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Dữ liệu cập nhật chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();
    const input = parsed.data;

    if (input.is_default) {
      await admin
        .from("wallets")
        .update({ is_default: false, updated_at: nowIso })
        .eq("user_id", user.id)
        .neq("id", parsedId.data);
    }

    const updatePayload: Database["public"]["Tables"]["wallets"]["Update"] = {
      updated_at: nowIso,
    };
    if (input.name !== undefined) updatePayload.name = input.name;
    if (input.type !== undefined) updatePayload.type = input.type;
    if (input.balance !== undefined) {
      updatePayload.balance = Math.round(input.balance);
    }
    if (input.icon !== undefined) updatePayload.icon = input.icon;
    if (input.color !== undefined) updatePayload.color = input.color;
    if (input.is_default !== undefined) updatePayload.is_default = input.is_default;

    const { data, error } = await admin
      .from("wallets")
      .update(updatePayload)
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();

    if (error) {
      console.error("[PATCH /api/wallets/[id]] update error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa cập nhật được ví, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }
    if (!data) {
      return NextResponse.json(
        { error: "Không tìm thấy ví." },
        { status: 404 }
      );
    }

    return NextResponse.json({ wallet: formatWalletRow(data) });
  } catch (err) {
    console.error("[PATCH /api/wallets/[id]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa cập nhật được ví, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Mã ví không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: userWallets, error: listErr } = await admin
      .from("wallets")
      .select("id, is_default")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (listErr) {
      return NextResponse.json(
        { error: "Không thể kiểm tra danh sách ví." },
        { status: 500 }
      );
    }

    const target = (userWallets ?? []).find((w) => w.id === parsedId.data);
    if (!target) {
      return NextResponse.json(
        { error: "Không tìm thấy ví cần xóa." },
        { status: 404 }
      );
    }

    if ((userWallets ?? []).length <= 1) {
      return NextResponse.json(
        { error: "Bạn cần giữ lại ít nhất 1 ví để ghi chi tiêu nhé!" },
        { status: 400 }
      );
    }

    // Gỡ liên kết giao dịch cũ trước khi xóa ví
    await admin
      .from("transactions")
      .update({ wallet_id: null })
      .eq("wallet_id", parsedId.data)
      .eq("user_id", user.id);

    const { error: deleteErr } = await admin
      .from("wallets")
      .delete()
      .eq("id", parsedId.data)
      .eq("user_id", user.id);

    if (deleteErr) {
      console.error("[DELETE /api/wallets/[id]] delete error:", deleteErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            deleteErr,
            "Chưa xóa được ví, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    if (target.is_default) {
      const nextDefault = (userWallets ?? []).find(
        (w) => w.id !== parsedId.data
      );
      if (nextDefault) {
        await admin
          .from("wallets")
          .update({ is_default: true, updated_at: new Date().toISOString() })
          .eq("id", nextDefault.id)
          .eq("user_id", user.id);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/wallets/[id]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xóa được ví, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
