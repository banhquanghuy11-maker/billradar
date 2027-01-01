import { after, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  sendGroupPushTargets,
  type GroupPushTarget,
} from "@/lib/groups/notify";
import {
  loadGroupDetailPayload,
  resolvePublicMemberProfiles,
} from "@/lib/groups/server";
import { adjustWalletBalance } from "@/lib/wallets/server";
import { getTodayInHoChiMinh } from "@/src/lib/billing-date";
import { calculateExpenseSplits } from "@/src/lib/group-split-engine";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { isoDateSchema, uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createExpenseSchema = z.object({
  entry_type: z
    .enum(["split_bill", "fund_deposit", "fund_spend"])
    .default("split_bill"),
  title: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên khoản chi.")
    .max(80, "Tên khoản tối đa 80 ký tự."),
  category: z.string().trim().min(1).max(40).default("food"),
  total_amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v > 0, "Số tiền phải lớn hơn 0.")
    .max(1_000_000_000_000, "Số tiền quá lớn."),
  paid_by: uuidSchema.optional(),
  split_method: z.enum(["equal", "custom"]).optional().default("equal"),
  participant_user_ids: z.array(uuidSchema).optional(),
  custom_shares: z
    .array(
      z.object({
        user_id: uuidSchema,
        amount: z.coerce.number().min(0),
      })
    )
    .optional(),
  wallet_id: uuidSchema.nullable().optional(),
  deduct_personal_wallet: z.boolean().optional().default(false),
  note: z.string().trim().max(200).nullable().optional(),
  expense_date: isoDateSchema.optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: groupId } = await context.params;
    if (!uuidSchema.safeParse(groupId).success) {
      return NextResponse.json(
        { error: "ID nhóm không hợp lệ." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Thông tin khoản chi nhóm chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const totalAmount = Math.round(input.total_amount);
    const admin = createAdminClient();

    const [groupRes, membersRes] = await Promise.all([
      admin.from("groups").select("*").eq("id", groupId).maybeSingle(),
      admin
        .from("group_members")
        .select("user_id, role")
        .eq("group_id", groupId),
    ]);

    const group = groupRes.data;
    const members = membersRes.data ?? [];
    const memberIds = members.map((m) => m.user_id);
    const memberIdSet = new Set(memberIds);

    if (!group || !memberIdSet.has(user.id)) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm hoặc bạn không thuộc nhóm này." },
        { status: 404 }
      );
    }

    const paidBy =
      input.paid_by && memberIdSet.has(input.paid_by)
        ? input.paid_by
        : user.id;
    const expenseDate = input.expense_date ?? getTodayInHoChiMinh();
    const nowIso = new Date().toISOString();

    // Kiểm tra ví cá nhân nếu người tạo chọn trừ ví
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

    // =========================================================================
    // CHẾ ĐỘ 1: CHIA TIỀN (`split_bill`)
    // =========================================================================
    if (input.entry_type === "split_bill") {
      const splitResult = calculateExpenseSplits({
        totalAmount,
        splitMethod: input.split_method,
        participantUserIds:
          input.participant_user_ids && input.participant_user_ids.length > 0
            ? input.participant_user_ids.filter((uid) => memberIdSet.has(uid))
            : memberIds,
        customShares: (input.custom_shares ?? []).filter((s) =>
          memberIdSet.has(s.user_id)
        ),
      });

      if (!splitResult.ok) {
        return NextResponse.json(
          { error: splitResult.error },
          { status: 400 }
        );
      }

      const { data: createdExpense, error: expErr } = await admin
        .from("group_expenses")
        .insert({
          group_id: groupId,
          paid_by: paidBy,
          entry_type: "split_bill",
          title: input.title,
          category: input.category,
          total_amount: totalAmount,
          split_method: input.split_method,
          note: input.note?.trim() || null,
          expense_date: expenseDate,
          created_at: nowIso,
        })
        .select("*")
        .single();

      if (expErr || !createdExpense) {
        return NextResponse.json(
          { error: expErr?.message || "Không thể lưu hóa đơn nhóm." },
          { status: 500 }
        );
      }

      const splitRows: Database["public"]["Tables"]["group_expense_splits"]["Insert"][] =
        splitResult.splits.map((s) => ({
          expense_id: createdExpense.id,
          group_id: groupId,
          user_id: s.user_id,
          share_amount: s.share_amount,
          is_settled: s.user_id === paidBy,
          settled_at: s.user_id === paidBy ? nowIso : null,
          created_at: nowIso,
        }));

      // Đồng bộ thông minh sang sổ chi tiêu cá nhân: mỗi người CHỈ ghi đúng phần của mình (share_amount)
      const personalTxRows: Database["public"]["Tables"]["transactions"]["Insert"][] =
        splitResult.splits
          .filter((s) => s.share_amount > 0)
          .map((s) => ({
            user_id: s.user_id,
            wallet_id:
              s.user_id === user.id &&
              input.deduct_personal_wallet &&
              validWalletId
                ? validWalletId
                : null,
            type: "expense",
            amount: s.share_amount,
            category: input.category,
            note: `[${group.name}] ${input.title}`.slice(0, 200),
            occurred_at: nowIso,
            group_expense_id: createdExpense.id,
            created_at: nowIso,
          }));

      await Promise.all([
        admin.from("group_expense_splits").insert(splitRows),
        personalTxRows.length > 0
          ? admin.from("transactions").insert(personalTxRows)
          : Promise.resolve(null),
        // Nếu người tạo là người đứng ra trả và bật trừ ví cá nhân -> trừ đúng số tiền thực chi khỏi ví
        input.deduct_personal_wallet && validWalletId && paidBy === user.id
          ? adjustWalletBalance(admin, user.id, validWalletId, -totalAmount)
          : Promise.resolve(null),
      ]);

      // Đẩy Web Push chạy ngầm tới các thành viên khác
      after(async () => {
        const bgAdmin = createAdminClient();
        const profiles = await resolvePublicMemberProfiles(bgAdmin, [paidBy]);
        const payerName = profiles.get(paidBy)?.full_name ?? "Thành viên";
        const targets: GroupPushTarget[] = splitResult.splits
          .filter((s) => s.user_id !== user.id && s.share_amount > 0)
          .map((s) => ({
            userId: s.user_id,
            title: `[${group.name}] Hóa đơn mới`,
            body: `${payerName} vừa thêm ${input.title} ${formatShortCompactVnd(totalAmount)} · Phần của bạn: ${formatShortCompactVnd(s.share_amount)}`,
            url: `/groups?open=${groupId}`,
            tag: `group-exp-${createdExpense.id}`,
          }));
        await sendGroupPushTargets(targets);
      });

      const detail = await loadGroupDetailPayload(admin, groupId, user.id);
      return NextResponse.json(
        { ok: true, expense_id: createdExpense.id, detail },
        { status: 201 }
      );
    }

    // =========================================================================
    // CHẾ ĐỘ 2: QUỸ CHUNG (`fund_deposit` / `fund_spend`)
    // =========================================================================
    const currentFund = Math.round(Number(group.fund_balance ?? 0));
    const lowThreshold = Math.round(Number(group.low_fund_threshold ?? 500_000));
    const nextFund =
      input.entry_type === "fund_deposit"
        ? currentFund + totalAmount
        : currentFund - totalAmount;

    const { data: createdExpense, error: expErr } = await admin
      .from("group_expenses")
      .insert({
        group_id: groupId,
        paid_by: paidBy,
        entry_type: input.entry_type,
        title: input.title,
        category: input.category,
        total_amount: totalAmount,
        split_method: "equal",
        note: input.note?.trim() || null,
        expense_date: expenseDate,
        created_at: nowIso,
      })
      .select("*")
      .single();

    if (expErr || !createdExpense) {
      return NextResponse.json(
        { error: expErr?.message || "Không thể ghi nhận giao dịch quỹ." },
        { status: 500 }
      );
    }

    const fundTasks: Array<PromiseLike<unknown>> = [
      admin
        .from("groups")
        .update({ fund_balance: nextFund, updated_at: nowIso })
        .eq("id", groupId),
    ];

    // Góp quỹ -> ghi giao dịch chi cá nhân cho người góp & trừ ví nếu họ chọn
    if (input.entry_type === "fund_deposit") {
      fundTasks.push(
        admin.from("transactions").insert({
          user_id: paidBy,
          wallet_id: paidBy === user.id ? validWalletId : null,
          type: "expense",
          amount: totalAmount,
          category: "home",
          note: `Góp quỹ [${group.name}]: ${input.title}`.slice(0, 200),
          occurred_at: nowIso,
          group_expense_id: createdExpense.id,
          created_at: nowIso,
        })
      );
      if (paidBy === user.id && validWalletId) {
        fundTasks.push(
          adjustWalletBalance(admin, user.id, validWalletId, -totalAmount)
        );
      }
    }

    await Promise.all(fundTasks);

    // Đẩy Web Push minh bạch cho cả nhóm chạy ngầm
    after(async () => {
      const bgAdmin = createAdminClient();
      const profiles = await resolvePublicMemberProfiles(bgAdmin, [paidBy]);
      const actorName = profiles.get(paidBy)?.full_name ?? "Thành viên";
      const isLow =
        input.entry_type === "fund_spend" && nextFund <= lowThreshold;
      const body =
        input.entry_type === "fund_deposit"
          ? `${actorName} vừa góp +${formatShortCompactVnd(totalAmount)} vào Quỹ chung · Còn lại: ${formatShortCompactVnd(nextFund)}`
          : `${actorName} vừa chi ${formatShortCompactVnd(totalAmount)} ${input.title} từ Quỹ chung · Còn lại: ${formatShortCompactVnd(nextFund)}${isLow ? " · ⚠️ Quỹ sắp cạn!" : ""}`;

      const targets: GroupPushTarget[] = memberIds
        .filter((uid) => uid !== user.id)
        .map((uid) => ({
          userId: uid,
          title: `[${group.name}] ${input.entry_type === "fund_deposit" ? "Góp quỹ mới" : "Chi từ Quỹ chung"}`,
          body,
          url: `/groups?open=${groupId}`,
          tag: `group-fund-${createdExpense.id}`,
        }));
      await sendGroupPushTargets(targets);
    });

    const detail = await loadGroupDetailPayload(admin, groupId, user.id);
    return NextResponse.json(
      { ok: true, expense_id: createdExpense.id, detail },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/groups/[id]/expenses] Error:", err);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi lưu khoản chi nhóm." },
      { status: 500 }
    );
  }
}
