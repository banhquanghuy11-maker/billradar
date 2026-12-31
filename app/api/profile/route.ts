import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAccessibleRecurringItems, normalizeGroupRole } from "@/lib/groups/server";
import { computeGamification } from "@/src/lib/gamification";
import { isUserPro } from "@/src/lib/subscription";
import { formatZodError, updateProfileSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function extractGoogleAvatar(user: {
  user_metadata?: Record<string, unknown>;
}): string | null {
  const avatar =
    typeof user.user_metadata?.avatar_url === "string" &&
    user.user_metadata.avatar_url.trim().length > 0
      ? user.user_metadata.avatar_url.trim()
      : typeof user.user_metadata?.picture === "string" &&
          user.user_metadata.picture.trim().length > 0
        ? user.user_metadata.picture.trim()
        : null;
  return avatar;
}

function extractAuthName(user: {
  email?: string;
  user_metadata?: Record<string, unknown>;
}): string | null {
  if (
    typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim().length > 0
  ) {
    return user.user_metadata.full_name.trim();
  }
  if (
    typeof user.user_metadata?.name === "string" &&
    user.user_metadata.name.trim().length > 0
  ) {
    return user.user_metadata.name.trim();
  }
  return null;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const admin = createAdminClient();
    const googleAvatarUrl = extractGoogleAvatar(user);
    const authName = extractAuthName(user);

    const { data: existingProfile, error } = await admin
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    let profileRow = existingProfile;

    if (error) {
      return NextResponse.json(
        { error: "Không thể tải thông tin hồ sơ.", details: error.message },
        { status: 500 }
      );
    }

    // Tự khởi tạo profile nếu tài khoản chưa có dòng profiles
    if (!profileRow) {
      const { data: created, error: createError } = await admin
        .from("profiles")
        .upsert(
          {
            id: user.id,
            full_name: authName,
            display_name: authName,
            avatar_url: googleAvatarUrl,
          },
          { onConflict: "id" }
        )
        .select("*")
        .single();

      if (createError || !created) {
        return NextResponse.json(
          {
            error: "Không thể khởi tạo hồ sơ người dùng.",
            details: createError?.message,
          },
          { status: 500 }
        );
      }
      profileRow = created;
    }

    // Tải song song dữ liệu tính gamification (chuỗi lửa + 6 huy hiệu) & danh sách nhóm đang tham gia
    const [paymentsRes, accessibleItems, membershipsRes] = await Promise.all([
      admin
        .from("payment_logs")
        .select("paid_at, due_date_snapshot")
        .eq("user_id", user.id),
      fetchAccessibleRecurringItems(admin, user.id).catch(() => []),
      admin
        .from("group_members")
        .select("group_id, role")
        .eq("user_id", user.id),
    ]);

    const memberships = membershipsRes.data ?? [];
    const groupIds = memberships.map((m) => m.group_id);

    let myGroups: Array<{
      id: string;
      name: string;
      icon: string;
      role: "owner" | "member";
      member_count: number;
    }> = [];

    if (groupIds.length > 0) {
      const [groupsRes, allMembersRes] = await Promise.all([
        admin
          .from("groups")
          .select("id, name, icon")
          .in("id", groupIds)
          .order("created_at", { ascending: false }),
        admin
          .from("group_members")
          .select("group_id")
          .in("group_id", groupIds),
      ]);

      const countMap = new Map<string, number>();
      for (const m of allMembersRes.data ?? []) {
        countMap.set(m.group_id, (countMap.get(m.group_id) ?? 0) + 1);
      }
      const roleMap = new Map(
        memberships.map((m) => [m.group_id, normalizeGroupRole(m.role)])
      );

      myGroups = (groupsRes.data ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        icon: g.icon,
        role: roleMap.get(g.id) ?? "member",
        member_count: countMap.get(g.id) ?? 1,
      }));
    }

    const hasBankConfig = Boolean(
      profileRow.bank_bin &&
        profileRow.bank_account_no &&
        profileRow.bank_account_name
    );

    const gamification = computeGamification({
      payments: paymentsRes.data ?? [],
      items: accessibleItems.map((i) => ({
        item_type: i.item_type,
        status: i.status,
        next_due_date: i.next_due_date,
      })),
      groupsCount: memberships.length,
      hasBankConfig,
    });

    const resolvedDisplayName =
      profileRow.display_name?.trim() ||
      profileRow.full_name?.trim() ||
      authName ||
      user.email?.split("@")[0] ||
      "Bạn";

    const isPro = isUserPro(
      {
        plan: profileRow.plan,
        pro_expires_at: profileRow.pro_expires_at,
      },
      user.email
    );

    return NextResponse.json({
      profile: {
        ...profileRow,
        display_name: profileRow.display_name ?? profileRow.full_name ?? authName,
        resolved_display_name: resolvedDisplayName,
        monthly_budget_limit: Number(profileRow.monthly_budget_limit),
        reminder_hour:
          typeof profileRow.reminder_hour === "number"
            ? profileRow.reminder_hour
            : 8,
        cover_theme: profileRow.cover_theme || "emerald",
        share_bank_in_groups: Boolean(profileRow.share_bank_in_groups),
        plan: isPro ? "pro" : "free",
        pro_expires_at: profileRow.pro_expires_at ?? null,
        is_pro: isPro,
      },
      google_avatar_url: googleAvatarUrl,
      joined_at: user.created_at || profileRow.created_at,
      gamification,
      groups: myGroups,
    });
  } catch (err) {
    console.error("[GET /api/profile] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải thông tin hồ sơ.",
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
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Nội dung JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(formatZodError(parsed.error), { status: 400 });
    }

    const input = parsed.data;
    const upsertPayload: Database["public"]["Tables"]["profiles"]["Insert"] = {
      id: user.id,
    };

    if (input.full_name !== undefined) {
      upsertPayload.full_name = input.full_name;
      if (input.display_name === undefined) {
        upsertPayload.display_name = input.full_name;
      }
    }
    if (input.display_name !== undefined) {
      upsertPayload.display_name = input.display_name;
      if (input.full_name === undefined) {
        upsertPayload.full_name = input.display_name;
      }
    }
    if (input.bio !== undefined) upsertPayload.bio = input.bio;
    if (input.avatar_url !== undefined) {
      upsertPayload.avatar_url = input.avatar_url;
    }
    if (input.cover_theme !== undefined) {
      upsertPayload.cover_theme = input.cover_theme;
    }
    if (input.share_bank_in_groups !== undefined) {
      upsertPayload.share_bank_in_groups = input.share_bank_in_groups;
    }
    if (input.monthly_budget_limit !== undefined) {
      upsertPayload.monthly_budget_limit = input.monthly_budget_limit;
    }
    if (input.default_currency !== undefined) {
      upsertPayload.default_currency = input.default_currency;
    }
    if (input.timezone !== undefined) upsertPayload.timezone = input.timezone;
    if (input.bank_bin !== undefined) upsertPayload.bank_bin = input.bank_bin;
    if (input.bank_account_no !== undefined) {
      upsertPayload.bank_account_no = input.bank_account_no;
    }
    if (input.bank_account_name !== undefined) {
      upsertPayload.bank_account_name = input.bank_account_name
        ? input.bank_account_name.toUpperCase()
        : null;
    }
    if (input.email_notifications !== undefined) {
      upsertPayload.email_notifications = input.email_notifications;
    }
    if (input.push_notifications !== undefined) {
      upsertPayload.push_notifications = input.push_notifications;
    }
    if (input.reminder_hour !== undefined) {
      upsertPayload.reminder_hour = input.reminder_hour;
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .upsert(upsertPayload, { onConflict: "id" })
      .select("*")
      .single();

    if (error || !data) {
      const missingReminderCol =
        error?.message?.includes("reminder_hour") || error?.code === "PGRST204";
      console.error("[PATCH /api/profile] Supabase upsert error:", error);
      return NextResponse.json(
        {
          error: missingReminderCol
            ? "Cột reminder_hour chưa có trên Supabase. Hãy chạy file supabase/migrations/002_add_reminder_hour.sql trong Supabase SQL Editor."
            : error?.message
              ? `Không thể lưu thông tin hồ sơ: ${error.message}`
              : "Không thể lưu thông tin hồ sơ.",
          details: error?.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      profile: {
        ...data,
        monthly_budget_limit: Number(data.monthly_budget_limit),
        reminder_hour:
          typeof data.reminder_hour === "number" ? data.reminder_hour : 8,
        cover_theme: data.cover_theme || "emerald",
        share_bank_in_groups: Boolean(data.share_bank_in_groups),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi lưu thông tin hồ sơ.",
      },
      { status: 500 }
    );
  }
}
