import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loadGroupDetailPayload } from "@/lib/groups/server";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import { uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; expenseId: string }> }
) {
  try {
    const { id: groupId, expenseId } = await context.params;
    if (
      !uuidSchema.safeParse(groupId).success ||
      !uuidSchema.safeParse(expenseId).success
    ) {
      return NextResponse.json({ error: "Mã không hợp lệ." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const [memberRes, expenseRes, groupRes] = await Promise.all([
      admin
        .from("group_members")
        .select("role")
        .eq("group_id", groupId)
        .eq("user_id", user.id)
        .maybeSingle(),
      admin
        .from("group_expenses")
        .select("*")
        .eq("id", expenseId)
        .eq("group_id", groupId)
        .maybeSingle(),
      admin
        .from("groups")
        .select("fund_balance")
        .eq("id", groupId)
        .maybeSingle(),
    ]);

    if (!memberRes.data) {
      return NextResponse.json(
        { error: "Bạn không thuộc nhóm này." },
        { status: 403 }
      );
    }

    const expense = expenseRes.data;
    if (!expense) {
      return NextResponse.json(
        { error: "Không tìm thấy khoản chi cần xóa." },
        { status: 404 }
      );
    }

    const isOwner = memberRes.data.role === "owner";
    if (expense.paid_by !== user.id && !isOwner) {
      return NextResponse.json(
        { error: "Chỉ người tạo hoặc trưởng nhóm mới được xóa khoản này." },
        { status: 403 }
      );
    }

    const tasks: Array<PromiseLike<unknown>> = [
      admin.from("transactions").delete().eq("group_expense_id", expenseId),
      admin.from("group_expense_splits").delete().eq("expense_id", expenseId),
      admin.from("group_expenses").delete().eq("id", expenseId),
    ];

    // Hoàn tác số dư quỹ chung nếu xóa giao dịch góp/chi quỹ
    if (
      expense.entry_type === "fund_deposit" ||
      expense.entry_type === "fund_spend"
    ) {
      const currentFund = Math.round(Number(groupRes.data?.fund_balance ?? 0));
      const amt = Math.round(Number(expense.total_amount ?? 0));
      const restoredFund =
        expense.entry_type === "fund_deposit"
          ? currentFund - amt
          : currentFund + amt;
      tasks.push(
        admin
          .from("groups")
          .update({
            fund_balance: restoredFund,
            updated_at: new Date().toISOString(),
          })
          .eq("id", groupId)
      );
    }

    await Promise.all(tasks);

    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    return NextResponse.json({ ok: true, detail });
  } catch (err) {
    console.error("[DELETE /api/groups/[id]/expenses/[expenseId]] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa xóa được khoản chi lúc này, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
