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
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import {
  calculateExpenseSplits,
  normalizeParticipantId,
  parseParticipantId,
  toGuestParticipantId,
  toUserParticipantId,
} from "@/src/lib/group-split-engine";
import { formatShortCompactVnd } from "@/src/lib/piggy";
import { isoDateSchema, uuidSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const participantIdSchema = z
  .string()
  .trim()
  .refine((val) => {
    const parsed = parseParticipantId(val);
    return Boolean(parsed && uuidSchema.safeParse(parsed.rawId).success);
  }, "Mã thành viên không hợp lệ.");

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
  paid_by: participantIdSchema.optional(),
  split_method: z.enum(["equal", "custom"]).optional().default("equal"),
  participant_user_ids: z.array(participantIdSchema).optional(),
  custom_shares: z
    .array(
      z.object({
        user_id: participantIdSchema,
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
          error: toFriendlyErrorMessage(
            parsed.error.issues[0]?.message,
            "Thông tin khoản chi nhóm chưa hợp lệ."
          ),
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const totalAmount = Math.round(input.total_amount);
    const admin = createAdminClient();

    const [groupRes, membersRes, guestsRes] = await Promise.all([
      admin.from("groups").select("*").eq("id", groupId).maybeSingle(),
      admin
        .from("group_members")
        .select("user_id, role")
        .eq("group_id", groupId),
      admin
        .from("group_guests")
        .select("id, display_name")
        .eq("group_id", groupId),
    ]);

    const group = groupRes.data;
    const realMembers = membersRes.data ?? [];
    const guests = guestsRes.error ? [] : (guestsRes.data ?? []);
    const realMemberIds = realMembers.map((m) => m.user_id);

    if (!group || !realMemberIds.includes(user.id)) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm hoặc bạn không thuộc nhóm này." },
        { status: 404 }
      );
    }

    const allParticipantIds = [
      ...realMemberIds.map(toUserParticipantId),
      ...guests.map((g) => toGuestParticipantId(g.id)),
    ];
    const validParticipantSet = new Set(allParticipantIds);
    const guestNameMap = new Map(
      guests.map((g) => [toGuestParticipantId(g.id), g.display_name])
    );

    const myParticipantId = toUserParticipantId(user.id);
    const requestedPaidBy = input.paid_by
      ? normalizeParticipantId(input.paid_by)
      : myParticipantId;
    const paidByParticipantId = validParticipantSet.has(requestedPaidBy)
      ? requestedPaidBy
      : myParticipantId;
    const parsedPaidBy = parseParticipantId(paidByParticipantId)!;

    const expenseDate = input.expense_date ?? getTodayInHoChiMinh();
    const nowIso = new Date().toISOString();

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
    // CHẾ ĐỘ 1: CHIA TIỀN (`split_bill`) — hỗ trợ cả thành viên thật (`u:`) và ảo (`g:`)
    // =========================================================================
    if (input.entry_type === "split_bill") {
      const normalizedParticipants =
        input.participant_user_ids && input.participant_user_ids.length > 0
          ? input.participant_user_ids
              .map(normalizeParticipantId)
              .filter((pid) => validParticipantSet.has(pid))
          : allParticipantIds;

      const normalizedCustomShares = (input.custom_shares ?? [])
        .map((s) => ({
          user_id: normalizeParticipantId(s.user_id),
          amount: s.amount,
        }))
        .filter((s) => validParticipantSet.has(s.user_id));

      const splitResult = calculateExpenseSplits({
        totalAmount,
        splitMethod: input.split_method,
        participantUserIds: normalizedParticipants,
        customShares: normalizedCustomShares,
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
          paid_by: parsedPaidBy.kind === "user" ? parsedPaidBy.rawId : null,
          paid_by_guest_id:
            parsedPaidBy.kind === "guest" ? parsedPaidBy.rawId : null,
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
        console.error("[POST /api/groups/[id]/expenses] insert split_bill error:", expErr);
        return NextResponse.json(
          {
            error: toFriendlyErrorMessage(
              expErr,
              "Chưa lưu được hóa đơn nhóm, bạn thử lại nhé."
            ),
          },
          { status: 500 }
        );
      }

      const splitRows: Database["public"]["Tables"]["group_expense_splits"]["Insert"][] =
        splitResult.splits.map((s) => {
          const p = parseParticipantId(s.user_id)!;
          const isPayer = s.user_id === paidByParticipantId;
          return {
            expense_id: createdExpense.id,
            group_id: groupId,
            user_id: p.kind === "user" ? p.rawId : null,
            guest_id: p.kind === "guest" ? p.rawId : null,
            share_amount: s.share_amount,
            is_settled: isPayer,
            settled_at: isPayer ? nowIso : null,
            created_at: nowIso,
          };
        });

      // CHỈ đồng bộ vào sổ chi tiêu cá nhân (`transactions`) cho thành viên thật (`user_id != null`), bỏ qua thành viên ảo
      const personalTxRows: Database["public"]["Tables"]["transactions"]["Insert"][] =
        splitResult.splits
          .map((s) => ({ parsed: parseParticipantId(s.user_id), share: s.share_amount }))
          .filter(
            (row): row is { parsed: NonNullable<typeof row.parsed>; share: number } =>
              Boolean(row.parsed && row.parsed.kind === "user" && row.share > 0)
          )
          .map(({ parsed: p, share }) => ({
            user_id: p.rawId,
            wallet_id:
              p.rawId === user.id &&
              input.deduct_personal_wallet &&
              validWalletId
                ? validWalletId
                : null,
            type: "expense",
            amount: share,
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
        input.deduct_personal_wallet &&
        validWalletId &&
        paidByParticipantId === myParticipantId
          ? adjustWalletBalance(admin, user.id, validWalletId, -totalAmount)
          : Promise.resolve(null),
      ]);

      // Đẩy Web Push chạy ngầm tới các thành viên thật khác (bỏ qua thành viên ảo)
      after(async () => {
        const bgAdmin = createAdminClient();
        let payerName = "Thành viên";
        if (parsedPaidBy.kind === "guest") {
          payerName = guestNameMap.get(paidByParticipantId) ?? "Khách";
        } else {
          const profiles = await resolvePublicMemberProfiles(bgAdmin, [
            parsedPaidBy.rawId,
          ]);
          payerName = profiles.get(parsedPaidBy.rawId)?.full_name ?? "Thành viên";
        }

        const targets: GroupPushTarget[] = splitResult.splits
          .map((s) => ({ parsed: parseParticipantId(s.user_id), share: s.share_amount }))
          .filter(
            (row): row is { parsed: NonNullable<typeof row.parsed>; share: number } =>
              Boolean(
                row.parsed &&
                  row.parsed.kind === "user" &&
                  row.parsed.rawId !== user.id &&
                  row.share > 0
              )
          )
          .map(({ parsed: p, share }) => ({
            userId: p.rawId,
            title: `[${group.name}] Hóa đơn mới`,
            body: `${payerName} vừa thêm ${input.title} ${formatShortCompactVnd(totalAmount)} · Phần của bạn: ${formatShortCompactVnd(share)}`,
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
        paid_by: parsedPaidBy.kind === "user" ? parsedPaidBy.rawId : null,
        paid_by_guest_id:
          parsedPaidBy.kind === "guest" ? parsedPaidBy.rawId : null,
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
      console.error("[POST /api/groups/[id]/expenses] insert fund error:", expErr);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            expErr,
            "Chưa ghi nhận được giao dịch quỹ, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    const fundTasks: Array<PromiseLike<unknown>> = [
      admin
        .from("groups")
        .update({ fund_balance: nextFund, updated_at: nowIso })
        .eq("id", groupId),
    ];

    // Góp quỹ -> chỉ đồng bộ sổ cá nhân nếu người góp là thành viên thật
    if (input.entry_type === "fund_deposit" && parsedPaidBy.kind === "user") {
      fundTasks.push(
        admin.from("transactions").insert({
          user_id: parsedPaidBy.rawId,
          wallet_id: parsedPaidBy.rawId === user.id ? validWalletId : null,
          type: "expense",
          amount: totalAmount,
          category: "home",
          note: `Góp quỹ [${group.name}]: ${input.title}`.slice(0, 200),
          occurred_at: nowIso,
          group_expense_id: createdExpense.id,
          created_at: nowIso,
        })
      );
      if (parsedPaidBy.rawId === user.id && validWalletId) {
        fundTasks.push(
          adjustWalletBalance(admin, user.id, validWalletId, -totalAmount)
        );
      }
    }

    await Promise.all(fundTasks);

    after(async () => {
      const bgAdmin = createAdminClient();
      let actorName = "Thành viên";
      if (parsedPaidBy.kind === "guest") {
        actorName = guestNameMap.get(paidByParticipantId) ?? "Khách";
      } else {
        const profiles = await resolvePublicMemberProfiles(bgAdmin, [
          parsedPaidBy.rawId,
        ]);
        actorName = profiles.get(parsedPaidBy.rawId)?.full_name ?? "Thành viên";
      }
      const isLow =
        input.entry_type === "fund_spend" && nextFund <= lowThreshold;
      const bodyText =
        input.entry_type === "fund_deposit"
          ? `${actorName} vừa góp +${formatShortCompactVnd(totalAmount)} vào Quỹ chung · Còn lại: ${formatShortCompactVnd(nextFund)}`
          : `${actorName} vừa chi ${formatShortCompactVnd(totalAmount)} ${input.title} từ Quỹ chung · Còn lại: ${formatShortCompactVnd(nextFund)}${isLow ? " · Quỹ sắp cạn!" : ""}`;

      const targets: GroupPushTarget[] = realMemberIds
        .filter((uid) => uid !== user.id)
        .map((uid) => ({
          userId: uid,
          title: `[${group.name}] ${input.entry_type === "fund_deposit" ? "Góp quỹ mới" : "Chi từ Quỹ chung"}`,
          body: bodyText,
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
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa lưu được khoản chi nhóm, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
