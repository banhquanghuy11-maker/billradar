import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  normalizeVoucherCode,
  normalizeVoucherDiscountType,
} from "@/src/lib/pro-voucher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền truy cập mục Quản trị." },
      { status: auth.status }
    );
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("pro_vouchers")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { error: `Chưa tải được danh sách mã ưu đãi: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ vouchers: data ?? [] });
  } catch (err) {
    console.error("[GET /api/admin/vouchers] Error:", err);
    return NextResponse.json(
      { error: "Lỗi tải danh sách mã ưu đãi." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền tạo mã ưu đãi." },
      { status: auth.status }
    );
  }

  try {
    let body: {
      code?: unknown;
      discount_type?: unknown;
      discount_value?: unknown;
      max_uses?: unknown;
      expires_at?: unknown;
    } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const code = normalizeVoucherCode(
      typeof body.code === "string" ? body.code : ""
    );
    if (!code || code.length < 3) {
      return NextResponse.json(
        { error: "Tên mã ưu đãi cần 3–32 ký tự chữ/số không dấu (VD: TINGVI50)." },
        { status: 400 }
      );
    }

    const discountType = normalizeVoucherDiscountType(
      typeof body.discount_type === "string" ? body.discount_type : ""
    );
    if (!discountType) {
      return NextResponse.json(
        { error: "Loại mã phải là Giảm %, Giảm tiền, hoặc Tặng ngày Pro." },
        { status: 400 }
      );
    }

    const discountValue = Math.round(Number(body.discount_value));
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json(
        { error: "Giá trị ưu đãi phải lớn hơn 0." },
        { status: 400 }
      );
    }

    if (discountType === "percent" && discountValue > 100) {
      return NextResponse.json(
        { error: "Giảm theo % chỉ được từ 1 đến 100." },
        { status: 400 }
      );
    }

    let maxUses: number | null = null;
    if (
      body.max_uses !== null &&
      body.max_uses !== undefined &&
      String(body.max_uses).trim() !== ""
    ) {
      const parsedMax = Math.trunc(Number(body.max_uses));
      if (!Number.isFinite(parsedMax) || parsedMax <= 0) {
        return NextResponse.json(
          { error: "Số lượt tối đa phải lớn hơn 0." },
          { status: 400 }
        );
      }
      maxUses = parsedMax;
    }

    let expiresAt: string | null = null;
    if (
      typeof body.expires_at === "string" &&
      body.expires_at.trim().length > 0
    ) {
      const ms = Date.parse(body.expires_at.trim());
      if (!Number.isFinite(ms)) {
        return NextResponse.json(
          { error: "Ngày hết hạn không hợp lệ." },
          { status: 400 }
        );
      }
      expiresAt = new Date(ms).toISOString();
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("pro_vouchers")
      .select("id")
      .eq("code", code)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: `Mã ưu đãi "${code}" đã tồn tại rồi.` },
        { status: 409 }
      );
    }

    const { data: created, error: insertErr } = await admin
      .from("pro_vouchers")
      .insert({
        code,
        discount_type: discountType,
        discount_value: discountValue,
        max_uses: maxUses,
        used_count: 0,
        is_active: true,
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (insertErr || !created) {
      return NextResponse.json(
        {
          error: insertErr?.message
            ? `Không thể tạo mã: ${insertErr.message}`
            : "Không thể tạo mã ưu đãi.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, voucher: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/vouchers] Error:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tạo mã ưu đãi." },
      { status: 500 }
    );
  }
}
