import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { isAdminEmail, requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUserPro } from "@/src/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function listAllAuthUsers(): Promise<User[]> {
  const admin = createAdminClient();
  const allUsers: User[] = [];
  let page = 1;
  const perPage = 1000;

  while (page <= 20) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) {
      throw new Error(`Không thể tải danh sách người dùng: ${error.message}`);
    }
    const batch = data.users ?? [];
    allUsers.push(...batch);
    if (batch.length < perPage) break;
    page += 1;
  }

  return allUsers;
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Bạn không có quyền truy cập quản lý người dùng." },
      { status: auth.status }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim().toLowerCase();
    const filter = (searchParams.get("filter") || "all").trim().toLowerCase();

    const admin = createAdminClient();
    const [authUsers, profilesRes, itemsRes, txRes, referralsRes] =
      await Promise.all([
        listAllAuthUsers(),
        admin
          .from("profiles")
          .select(
            "id, display_name, full_name, avatar_url, plan, pro_expires_at, ting_coins, streak_freezes, referral_code, mascot_affection, monthly_budget_limit"
          ),
        admin.from("recurring_items").select("user_id, status"),
        admin.from("transactions").select("user_id"),
        admin.from("referrals").select("referrer_id"),
      ]);

    const profileMap = new Map(
      (profilesRes.data ?? []).map((p) => [p.id, p])
    );

    const activeItemsByUser = new Map<string, number>();
    for (const item of itemsRes.data ?? []) {
      if (item.status === "active") {
        activeItemsByUser.set(
          item.user_id,
          (activeItemsByUser.get(item.user_id) ?? 0) + 1
        );
      }
    }

    const txByUser = new Map<string, number>();
    for (const tx of txRes.data ?? []) {
      txByUser.set(tx.user_id, (txByUser.get(tx.user_id) ?? 0) + 1);
    }

    const referralsByUser = new Map<string, number>();
    for (const ref of referralsRes.data ?? []) {
      referralsByUser.set(
        ref.referrer_id,
        (referralsByUser.get(ref.referrer_id) ?? 0) + 1
      );
    }

    let users = authUsers.map((u) => {
      const profile = profileMap.get(u.id);
      const metaName =
        typeof u.user_metadata?.full_name === "string"
          ? u.user_metadata.full_name
          : typeof u.user_metadata?.name === "string"
            ? u.user_metadata.name
            : null;
      const fullName =
        profile?.display_name?.trim() ||
        profile?.full_name?.trim() ||
        metaName?.trim() ||
        null;
      const googleAvatar =
        typeof u.user_metadata?.avatar_url === "string"
          ? u.user_metadata.avatar_url.trim()
          : typeof u.user_metadata?.picture === "string"
            ? u.user_metadata.picture.trim()
            : null;
      const email = u.email ?? "";
      const isPro = isUserPro(
        { plan: profile?.plan, pro_expires_at: profile?.pro_expires_at },
        email
      );

      return {
        id: u.id,
        email,
        full_name: fullName,
        avatar_url: profile?.avatar_url?.trim() || googleAvatar || null,
        created_at: u.created_at,
        is_pro: isPro,
        is_admin: isAdminEmail(email),
        pro_expires_at: profile?.pro_expires_at ?? null,
        ting_coins: Number(profile?.ting_coins ?? 50),
        streak_freezes: Number(profile?.streak_freezes ?? 1),
        mascot_affection: Number(profile?.mascot_affection ?? 10),
        referral_code: profile?.referral_code ?? null,
        referrals_count: referralsByUser.get(u.id) ?? 0,
        transactions_count: txByUser.get(u.id) ?? 0,
        active_items_count: activeItemsByUser.get(u.id) ?? 0,
      };
    });

    users.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

    if (filter === "pro") {
      users = users.filter((u) => u.is_pro);
    } else if (filter === "free") {
      users = users.filter((u) => !u.is_pro);
    }

    if (query) {
      users = users.filter(
        (u) =>
          u.email.toLowerCase().includes(query) ||
          (u.full_name || "").toLowerCase().includes(query) ||
          (u.referral_code || "").toLowerCase().includes(query)
      );
    }

    return NextResponse.json({
      users,
      total: users.length,
    });
  } catch (err) {
    console.error("[GET /api/admin/users] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Lỗi tải danh sách người dùng.",
      },
      { status: 500 }
    );
  }
}
