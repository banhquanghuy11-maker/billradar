import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền cập nhật mã ưu đãi." },
      { status: auth.status }
    );
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "ID mã ưu đãi không hợp lệ." },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      is_active?: unknown;
      max_uses?: unknown;
    };

    const update: Database["public"]["Tables"]["pro_vouchers"]["Update"] = {};
    if (typeof body.is_active === "boolean") {
      update.is_active = body.is_active;
    }
    if (body.max_uses !== undefined) {
      if (body.max_uses === null || String(body.max_uses).trim() === "") {
        update.max_uses = 999999;
      } else {
        const parsed = Math.trunc(Number(body.max_uses));
        if (Number.isFinite(parsed) && parsed > 0) {
          update.max_uses = parsed;
        }
      }
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json(
        { error: "Không có thay đổi nào để lưu." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from("pro_vouchers")
      .update(update)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Không tìm thấy mã ưu đãi." },
        { status: error ? 500 : 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      voucher: {
        ...updated,
        discount_type: updated.type,
        discount_value: Number(updated.value ?? 0),
      },
    });
  } catch (err) {
    console.error("[PATCH /api/admin/vouchers/[id]] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi cập nhật mã ưu đãi." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền xóa mã ưu đãi." },
      { status: auth.status }
    );
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "ID mã ưu đãi không hợp lệ." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    await admin
      .from("pro_voucher_redemptions")
      .delete()
      .eq("voucher_id", id);

    const { error } = await admin
      .from("pro_vouchers")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: `Không thể xóa mã: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/vouchers/[id]] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi xóa mã ưu đãi." },
      { status: 500 }
    );
  }
}
