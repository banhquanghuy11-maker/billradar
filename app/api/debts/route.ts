import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { adjustWalletBalance, ensureDefaultWallets } from "@/lib/wallets/server";
import {
  computeDebtSummary,
  normalizeDebtDirection,
  type PersonalDebtDTO,
} from "@/src/lib/debts";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { isoDateSchema, uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createDebtSchema = z.object({
  direction: z.enum(["lent", "borrowed"]).default("lent"),
  person_name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên người liên quan.")
    .max(80, "Tên tối đa 80 ký tự."),
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền phải lớn hơn 0.")
    .max(1_000_000_000_000, "Số tiền quá lớn."),
  note: z.string().trim().max(240).optional().default(""),
  creditor_bank_bin: z.string().trim().max(20).nullable().optional(),
  creditor_bank_account_no: z.string().trim().max(40).nullable().optional(),
  creditor_bank_account_name: z.string().trim().max(100).nullable().optional(),
  due_date: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      isoDateSchema.nullable().optional()
    ),
  wallet_id: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      uuidSchema.nullable().optional()
    ),
  apply_to_wallet: z.boolean().optional().default(false),
});

const patchDebtSchema = z.object({
  id: uuidSchema,
  is_settled: z.boolean().optional(),
  person_name: z.string().trim().min(1).max(80).optional(),
  direction: z.enum(["lent", "borrowed"]).optional(),
  amount: z.coerce.number().positive().max(1_000_000_000_000).optional(),
  note: z.string().trim().max(240).optional(),
  creditor_bank_bin: z.string().trim().max(20).nullable().optional(),
  creditor_bank_account_no: z.string().trim().max(40).nullable().optional(),
  creditor_bank_account_name: z.string().trim().max(100).nullable().optional(),
  due_date: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      isoDateSchema.nullable().optional()
    ),
  wallet_id: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      uuidSchema.nullable().optional()
    ),
  apply_to_wallet: z.boolean().optional().default(false),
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
    const [wallets, debtsRes] = await Promise.all([
      ensureDefaultWallets(admin, user.id),
      admin
        .from("personal_debts")
        .select("*")
        .eq("user_id", user.id)
        .order("is_settled", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    if (debtsRes.error) {
      console.error("[GET /api/debts] personal_debts query:", debtsRes.error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            debtsRes.error,
            "Chưa tải được sổ Vay & Nợ, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const debtIds = (debtsRes.data ?? []).map((row) => row.id);
    const paymentsRes = debtIds.length
      ? await admin
          .from("debt_payments")
          .select("*")
          .eq("user_id", user.id)
          .in("debt_id", debtIds)
          .order("paid_at", { ascending: false })
      : { data: [], error: null };
    if (paymentsRes.error) {
      console.error("[GET /api/debts] debt_payments query:", paymentsRes.error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            paymentsRes.error,
            "Chưa tải được lịch sử thu/trả nợ, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const paymentsByDebt = new Map<string, typeof paymentsRes.data>();
    for (const payment of paymentsRes.data ?? []) {
      const current = paymentsByDebt.get(payment.debt_id) ?? [];
      current.push(payment);
      paymentsByDebt.set(payment.debt_id, current);
    }
    const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
    const debts: PersonalDebtDTO[] = (debtsRes.data ?? []).map((row) => ({
      id: row.id,
      user_id: row.user_id,
      direction: normalizeDebtDirection(row.direction),
      person_name: row.person_name,
      amount: Number(row.amount ?? 0),
      paid_amount: Number(row.paid_amount ?? 0),
      remaining_amount: Math.max(
        0,
        Number(row.amount ?? 0) - Number(row.paid_amount ?? 0)
      ),
      note: row.note ?? "",
      creditor_bank_bin: row.creditor_bank_bin ?? null,
      creditor_bank_account_no: row.creditor_bank_account_no ?? null,
      creditor_bank_account_name: row.creditor_bank_account_name ?? null,
      due_date: row.due_date ?? null,
      wallet_id: row.wallet_id ?? null,
      wallet_name: row.wallet_id ? (walletMap.get(row.wallet_id) ?? null) : null,
      is_settled: Boolean(row.is_settled),
      settled_at: row.settled_at ?? null,
      created_at: row.created_at,
      payments: (paymentsByDebt.get(row.id) ?? []).map((payment) => ({
        ...payment,
        amount: Number(payment.amount),
      })),
    }));

    return NextResponse.json({
      debts,
      summary: computeDebtSummary(debts),
      wallets,
    });
  } catch (err) {
    console.error("[GET /api/debts] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa tải được sổ Vay & Nợ, bạn thử lại nhé."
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
    const parsed = createDebtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const input = parsed.data;
    const amount = Math.round(input.amount);

    let validWalletId: string | null = null;
    if (input.wallet_id) {
      const { data: w } = await admin
        .from("wallets")
        .select("id")
        .eq("id", input.wallet_id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (w) validWalletId = w.id;
    }

    const { data: created, error } = await admin
      .from("personal_debts")
      .insert({
        user_id: user.id,
        direction: input.direction,
        person_name: input.person_name,
        amount,
        paid_amount: 0,
        creditor_bank_bin: input.creditor_bank_bin ?? null,
        creditor_bank_account_no: input.creditor_bank_account_no ?? null,
        creditor_bank_account_name: input.creditor_bank_account_name ?? null,
        note: input.note ?? "",
        due_date: input.due_date ?? null,
        wallet_id: validWalletId,
        is_settled: false,
      })
      .select("*")
      .single();

    if (error || !created) {
      console.error("[POST /api/debts] insert error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa lưu được khoản vay/nợ, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    // Nếu người dùng chọn cập nhật Ví ngay khi ghi nhận:
    // Cho mượn (lent) => tiền ra khỏi ví (-amount); Mình mượn (borrowed) => tiền vào ví (+amount)
    let updatedWallet = null;
    if (input.apply_to_wallet && validWalletId) {
      const delta = input.direction === "lent" ? -amount : amount;
      updatedWallet = await adjustWalletBalance(
        admin,
        user.id,
        validWalletId,
        delta
      ).catch(() => null);
    }

    const dto: PersonalDebtDTO = {
      id: created.id,
      user_id: created.user_id,
      direction: normalizeDebtDirection(created.direction),
      person_name: created.person_name,
      amount: Number(created.amount ?? 0),
      paid_amount: Number(created.paid_amount ?? 0),
      remaining_amount: Math.max(
        0,
        Number(created.amount ?? 0) - Number(created.paid_amount ?? 0)
      ),
      note: created.note ?? "",
      creditor_bank_bin: created.creditor_bank_bin ?? null,
      creditor_bank_account_no: created.creditor_bank_account_no ?? null,
      creditor_bank_account_name: created.creditor_bank_account_name ?? null,
      due_date: created.due_date ?? null,
      wallet_id: created.wallet_id ?? null,
      wallet_name: updatedWallet?.name ?? null,
      is_settled: Boolean(created.is_settled),
      settled_at: created.settled_at ?? null,
      created_at: created.created_at,
      payments: [],
    };

    return NextResponse.json(
      { debt: dto, wallet: updatedWallet },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/debts] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa lưu được khoản vay/nợ, bạn thử lại nhé."
        ),
      },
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
    const parsed = patchDebtSchema.safeParse(body);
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
    const input = parsed.data;

    const { data: existing } = await admin
      .from("personal_debts")
      .select("*")
      .eq("id", input.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản vay/nợ này." },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();
    const update: Database["public"]["Tables"]["personal_debts"]["Update"] = {};
    if (input.person_name !== undefined) update.person_name = input.person_name;
    if (input.direction !== undefined) update.direction = input.direction;
    if (input.amount !== undefined) {
      const amount = Math.round(input.amount);
      if (amount < Number(existing.paid_amount ?? 0)) {
        return NextResponse.json(
          { error: "Tổng khoản nợ không thể thấp hơn số đã thanh toán." },
          { status: 400 }
        );
      }
      update.amount = amount;
    }
    if (input.note !== undefined) update.note = input.note;
    if (input.creditor_bank_bin !== undefined) {
      update.creditor_bank_bin = input.creditor_bank_bin;
    }
    if (input.creditor_bank_account_no !== undefined) {
      update.creditor_bank_account_no = input.creditor_bank_account_no;
    }
    if (input.creditor_bank_account_name !== undefined) {
      update.creditor_bank_account_name = input.creditor_bank_account_name;
    }
    if (input.due_date !== undefined) update.due_date = input.due_date;
    if (input.wallet_id !== undefined) update.wallet_id = input.wallet_id;

    const becomingSettled =
      input.is_settled === true && !existing.is_settled;
    if (input.is_settled !== undefined) {
      update.is_settled = input.is_settled;
      update.settled_at = input.is_settled ? nowIso : null;
      if (input.is_settled) {
        update.paid_amount = Math.round(input.amount ?? Number(existing.amount));
      }
    }

    const { data: updated, error } = await admin
      .from("personal_debts")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !updated) {
      console.error("[PATCH /api/debts] update error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa cập nhật được khoản này, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    // Khi chốt Đã xong và có chọn cập nhật Ví:
    // Người khác trả mình (lent) => +amount vào ví; Mình trả người khác (borrowed) => -amount khỏi ví
    let updatedWallet = null;
    const settleWalletId = input.wallet_id ?? updated.wallet_id ?? null;
    if (becomingSettled && input.apply_to_wallet && settleWalletId) {
      const amt = Math.max(
        0,
        Number(updated.amount ?? 0) - Number(existing.paid_amount ?? 0)
      );
      const delta = updated.direction === "borrowed" ? -amt : amt;
      updatedWallet = await adjustWalletBalance(
        admin,
        user.id,
        settleWalletId,
        delta
      ).catch(() => null);
    }

    return NextResponse.json({
      debt: {
        ...updated,
        direction: normalizeDebtDirection(updated.direction),
        amount: Number(updated.amount ?? 0),
        paid_amount: Number(updated.paid_amount ?? 0),
        remaining_amount: Math.max(
          0,
          Number(updated.amount ?? 0) - Number(updated.paid_amount ?? 0)
        ),
        note: updated.note ?? "",
        payments: [],
      },
      wallet: updatedWallet,
    });
  } catch (err) {
    console.error("[PATCH /api/debts] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa cập nhật được khoản vay/nợ, bạn thử lại nhé."
        ),
      },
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
    const id = searchParams.get("id") || "";
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Mã khoản không hợp lệ." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("personal_debts")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("[DELETE /api/debts] delete error:", error);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            error,
            "Chưa xóa được khoản này, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/debts] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xóa được khoản vay/nợ, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
