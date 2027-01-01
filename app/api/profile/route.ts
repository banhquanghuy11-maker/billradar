import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAccessibleRecurringItems, normalizeGroupRole } from "@/lib/groups/server";
import { computeGamification } from "@/src/lib/gamification";
import {
  normalizeBudgetMode,
  normalizeCycleStartDay,
  normalizeCycleType,
  normalizeFinancialGoal,
  normalizeUserPersona,
} from "@/src/lib/persona-config";
import { isUserPro } from "@/src/lib/subscription";
import { formatZodError, updateProfileSchema } from "@/src/lib/validators";
import type { Database } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadOptional<T>(
  label: string,
  request: () => PromiseLike<{
    data: T | null;
    error: { message: string } | null;
  }>,
  fallback: T
): Promise<T> {
  try {
    const { data, error } = await request();
    if (error) {
      console.error(`[GET /api/profile] ${label} query error:`, error);
      return fallback;
    }
    return data ?? fallback;
  } catch (error) {
    console.error(`[GET /api/profile] ${label} query failed:`, error);
    return fallback;
  }
}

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

    let admin: ReturnType<typeof createAdminClient> | typeof supabase = supabase;
    try {
      admin = createAdminClient();
    } catch (adminError) {
      console.warn(
        "[GET /api/profile] Service role unavailable; using authenticated client:",
        adminError
      );
    }
    const googleAvatarUrl = extractGoogleAvatar(user);
    const authName = extractAuthName(user);

    const { data: existingProfile, error } = await admin
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      console.error("[GET /api/profile] profiles query error:", error);
    }

    const profileRow = error ? null : existingProfile;

    // Mỗi phần dữ liệu phụ là tùy chọn để một bảng/cột lỗi không làm hỏng hồ sơ.
    const [payments, accessibleItems, memberships] = await Promise.all([
      loadOptional(
        "payment_logs",
        () =>
          admin
            .from("payment_logs")
            .select("paid_at, due_date_snapshot")
            .eq("user_id", user.id),
        []
      ),
      fetchAccessibleRecurringItems(admin, user.id).catch((itemsError) => {
        console.error("[GET /api/profile] recurring_items query failed:", itemsError);
        return [];
      }),
      loadOptional(
        "group_members",
        () =>
          admin
            .from("group_members")
            .select("group_id, role")
            .eq("user_id", user.id),
        []
      ),
    ]);

    const groupIds = memberships.map((membership) => membership.group_id);

    let myGroups: Array<{
      id: string;
      name: string;
      icon: string;
      role: "owner" | "member";
      member_count: number;
    }> = [];

    if (groupIds.length > 0) {
      const [groupRows, allMembers] = await Promise.all([
        loadOptional(
          "groups",
          () =>
            admin
              .from("groups")
              .select("id, name, icon")
              .in("id", groupIds)
              .order("created_at", { ascending: false }),
          []
        ),
        loadOptional(
          "group_members (counts)",
          () =>
            admin
              .from("group_members")
              .select("group_id")
              .in("group_id", groupIds),
          []
        ),
      ]);

      const countMap = new Map<string, number>();
      for (const member of allMembers) {
        countMap.set(
          member.group_id,
          (countMap.get(member.group_id) ?? 0) + 1
        );
      }
      const roleMap = new Map(
        memberships.map((membership) => [
          membership.group_id,
          normalizeGroupRole(membership.role),
        ])
      );

      myGroups = groupRows.map((group) => ({
        id: group.id,
        name: group.name,
        icon: group.icon,
        role: roleMap.get(group.id) ?? "member",
        member_count: countMap.get(group.id) ?? 1,
      }));
    }

    const hasBankConfig = Boolean(
      profileRow?.bank_bin &&
        profileRow.bank_account_no &&
        profileRow.bank_account_name
    );

    const gamification = computeGamification({
      payments,
      items: accessibleItems.map((item) => ({
        item_type: item.item_type,
        status: item.status,
        next_due_date: item.next_due_date,
      })),
      groupsCount: memberships.length,
      hasBankConfig,
    });

    const authPlan =
      typeof user.app_metadata?.plan === "string"
        ? user.app_metadata.plan
        : typeof user.user_metadata?.plan === "string"
          ? user.user_metadata.plan
          : null;
    const authProExpiresAt =
      typeof user.app_metadata?.pro_expires_at === "string"
        ? user.app_metadata.pro_expires_at
        : typeof user.user_metadata?.pro_expires_at === "string"
          ? user.user_metadata.pro_expires_at
          : null;

    const resolvedDisplayName =
      profileRow?.display_name?.trim() ||
      profileRow?.full_name?.trim() ||
      authName ||
      user.email?.split("@")[0] ||
      "Bạn";

    const isPro = isUserPro(
      {
        plan: profileRow?.plan ?? authPlan,
        pro_expires_at: profileRow?.pro_expires_at ?? authProExpiresAt,
      },
      user.email
    );

    return NextResponse.json({
      profile: {
        ...(profileRow ?? {}),
        id: user.id,
        full_name: profileRow?.full_name ?? authName,
        display_name:
          profileRow?.display_name ?? profileRow?.full_name ?? authName,
        resolved_display_name: resolvedDisplayName,
        bio: profileRow?.bio ?? null,
        avatar_url: profileRow?.avatar_url ?? googleAvatarUrl,
        avatar_config: profileRow?.avatar_config ?? {
          gender: "boy",
          skinTone: "medium",
          hairStyle: "short",
          hairColor: "black",
          outfit: "tee",
          hat: "none",
          accessory: "none",
          mood: "auto",
        },
        unlocked_avatar_items: profileRow?.unlocked_avatar_items ?? [],
        bank_bin: profileRow?.bank_bin ?? null,
        bank_account_no: profileRow?.bank_account_no ?? null,
        bank_account_name: profileRow?.bank_account_name ?? null,
        monthly_budget_limit: Number(
          profileRow?.monthly_budget_limit ?? 5_000_000
        ),
        reminder_hour:
          typeof profileRow?.reminder_hour === "number"
            ? profileRow.reminder_hour
            : 8,
        cover_theme: profileRow?.cover_theme || "emerald",
        share_bank_in_groups: Boolean(profileRow?.share_bank_in_groups),
        plan: isPro ? "pro" : "free",
        pro_expires_at: profileRow?.pro_expires_at ?? authProExpiresAt,
        is_pro: isPro,
        ting_coins: Number(profileRow?.ting_coins ?? 50),
        streak_freezes: Math.max(0, Number(profileRow?.streak_freezes ?? 1)),
        equipped_hat: profileRow?.equipped_hat ?? null,
        equipped_eyewear: profileRow?.equipped_eyewear ?? null,
        equipped_accessory: profileRow?.equipped_accessory ?? null,
        sound_enabled: profileRow?.sound_enabled ?? true,
        user_persona: normalizeUserPersona(profileRow?.user_persona),
        financial_goal: normalizeFinancialGoal(profileRow?.financial_goal),
        budget_mode: normalizeBudgetMode(profileRow?.budget_mode),
        cycle_type: normalizeCycleType(profileRow?.cycle_type),
        cycle_start_day: normalizeCycleStartDay(profileRow?.cycle_start_day),
        excel_export_credits: Math.max(
          0,
          Number(profileRow?.excel_export_credits ?? 0)
        ),
        created_at: profileRow?.created_at ?? user.created_at,
      },
      google_avatar_url: googleAvatarUrl,
      joined_at: user.created_at || profileRow?.created_at,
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
    if (input.sound_enabled !== undefined) {
      upsertPayload.sound_enabled = input.sound_enabled;
    }
    if (input.user_persona !== undefined) {
      upsertPayload.user_persona = input.user_persona;
    }
    if (input.financial_goal !== undefined) {
      upsertPayload.financial_goal = input.financial_goal;
    }
    if (input.budget_mode !== undefined) {
      upsertPayload.budget_mode = input.budget_mode;
    }
    if (input.cycle_type !== undefined) {
      upsertPayload.cycle_type = input.cycle_type;
    }
    if (input.cycle_start_day !== undefined) {
      upsertPayload.cycle_start_day = input.cycle_start_day;
    }
    if (input.reminder_hour !== undefined) {
      upsertPayload.reminder_hour = input.reminder_hour;
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .upsert(upsertPayload, { onConflict: "id" })
      .select("*")
      .maybeSingle();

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
        user_persona: normalizeUserPersona(data.user_persona),
        financial_goal: normalizeFinancialGoal(data.financial_goal),
        budget_mode: normalizeBudgetMode(data.budget_mode),
        cycle_type: normalizeCycleType(data.cycle_type),
        cycle_start_day: normalizeCycleStartDay(data.cycle_start_day),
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
