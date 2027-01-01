import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isUserInGroup,
  resolvePublicMemberProfiles,
} from "@/lib/groups/server";
import { calculateMyShare } from "@/src/lib/billing-date";
import { toFriendlyErrorMessage } from "@/src/lib/friendly-error";
import type { GroupContributionDTO } from "@/src/lib/groups";
import { isoDateSchema, uuidSchema } from "@/src/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toggleContributionSchema = z.object({
  item_id: uuidSchema,
  due_date: isoDateSchema.optional(),
  amount: z.coerce
    .number()
    .refine((v) => Number.isFinite(v) && v >= 0, "Số tiền không hợp lệ")
    .optional(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để xác nhận đóng tiền." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = toggleContributionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Dữ liệu xác nhận không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: item, error: itemError } = await admin
      .from("recurring_items")
      .select("id, group_id, amount, split_count, next_due_date")
      .eq("id", parsed.data.item_id)
      .maybeSingle();

    if (itemError) {
      console.error("[POST /api/groups/contributions/toggle] item error:", itemError);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            itemError,
            "Chưa tra cứu được khoản chi, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    if (!item || !item.group_id) {
      return NextResponse.json(
        { error: "Khoản chi này không thuộc Nhóm chung nào." },
        { status: 404 }
      );
    }

    const memberOk = await isUserInGroup(admin, item.group_id, user.id);
    if (!memberOk) {
      return NextResponse.json(
        { error: "Bạn không phải thành viên của nhóm chứa khoản chi này." },
        { status: 403 }
      );
    }

    const targetDueDate = parsed.data.due_date ?? item.next_due_date;

    const { data: existing, error: existingError } = await admin
      .from("group_item_contributions")
      .select("id")
      .eq("item_id", item.id)
      .eq("user_id", user.id)
      .eq("due_date", targetDueDate)
      .maybeSingle();

    if (existingError) {
      console.error("[POST /api/groups/contributions/toggle] existing error:", existingError);
      return NextResponse.json(
        {
          error: toFriendlyErrorMessage(
            existingError,
            "Chưa kiểm tra được trạng thái đóng, bạn thử lại nhé."
          ),
        },
        { status: 500 }
      );
    }

    let contributed = false;

    if (existing) {
      const { error: delError } = await admin
        .from("group_item_contributions")
        .delete()
        .eq("id", existing.id);

      if (delError) {
        console.error("[POST /api/groups/contributions/toggle] delete error:", delError);
        return NextResponse.json(
          {
            error: toFriendlyErrorMessage(
              delError,
              "Chưa cập nhật được trạng thái đóng, bạn thử lại nhé."
            ),
          },
          { status: 500 }
        );
      }
      contributed = false;
    } else {
      const shareAmount =
        parsed.data.amount ??
        calculateMyShare(Number(item.amount), item.split_count);

      const { error: insError } = await admin
        .from("group_item_contributions")
        .insert({
          item_id: item.id,
          group_id: item.group_id,
          user_id: user.id,
          due_date: targetDueDate,
          amount: shareAmount,
        });

      if (insError && insError.code !== "23505") {
        console.error("[POST /api/groups/contributions/toggle] insert error:", insError);
        return NextResponse.json(
          {
            error: toFriendlyErrorMessage(
              insError,
              "Chưa xác nhận được trạng thái đóng, bạn thử lại nhé."
            ),
          },
          { status: 500 }
        );
      }
      contributed = true;
    }

    // Trả lại danh sách mới nhất những thành viên đã tích trong kỳ hiện tại
    const { data: updatedRows } = await admin
      .from("group_item_contributions")
      .select("user_id, amount, paid_at")
      .eq("item_id", item.id)
      .eq("due_date", targetDueDate)
      .order("paid_at", { ascending: true });

    const profileMap = await resolvePublicMemberProfiles(
      admin,
      (updatedRows ?? []).map((r) => r.user_id)
    );

    const contributions: GroupContributionDTO[] = (updatedRows ?? []).map(
      (r) => {
        const info = profileMap.get(r.user_id);
        return {
          user_id: r.user_id,
          full_name: info?.full_name ?? "Thành viên TingVí",
          avatar_url: info?.avatar_url ?? null,
          amount: Number(r.amount),
          paid_at: r.paid_at,
        };
      }
    );

    return NextResponse.json({
      ok: true,
      contributed,
      item_id: item.id,
      due_date: targetDueDate,
      contributions,
      message: contributed
        ? "Đã tích xác nhận bạn đã đóng phần của mình kỳ này!"
        : "Đã bỏ tích trạng thái đóng tiền kỳ này.",
    });
  } catch (err) {
    console.error("[POST /api/groups/contributions/toggle] Error:", err);
    return NextResponse.json(
      {
        error: toFriendlyErrorMessage(
          err,
          "Chưa cập nhật được trạng thái đóng tiền, bạn thử lại nhé."
        ),
      },
      { status: 500 }
    );
  }
}
