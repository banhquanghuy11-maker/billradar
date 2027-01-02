import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { transferOrDissolveOwnedGroupsForUser } from "@/lib/groups/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  try {
    // 1. Xác thực người dùng hiện tại qua Supabase Auth (server-side)
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập trước khi thực hiện thao tác này." },
        { status: 401 }
      );
    }

    // Kiểm tra mã xác nhận "XOA" nếu client gửi kèm body JSON
    let body: { confirm?: string } | null = null;
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        body = JSON.parse(text) as { confirm?: string };
      }
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu yêu cầu không hợp lệ." },
        { status: 400 }
      );
    }

    if (body && body.confirm !== undefined && body.confirm.trim() !== "XOA") {
      return NextResponse.json(
        { error: 'Vui lòng nhập chính xác chữ "XOA" để xác nhận xóa tài khoản.' },
        { status: 400 }
      );
    }

    // 2. Xử lý an toàn tất cả Nhóm chung user đang làm trưởng nhóm (chuyển quyền owner hoặc giải tán)
    const admin = createAdminClient();
    const userId = user.id;

    await transferOrDissolveOwnedGroupsForUser(admin, userId);

    // 2.5. Dọn sạch toàn bộ tệp ảnh đại diện của user trong Storage bucket "avatars"
    try {
      const { data: avatarFiles } = await admin.storage
        .from("avatars")
        .list(userId, { limit: 100 });

      const avatarPaths = (avatarFiles ?? [])
        .map((f) => f.name)
        .filter((name): name is string => Boolean(name))
        .map((name) => `${userId}/${name}`);

      if (avatarPaths.length > 0) {
        await admin.storage.from("avatars").remove(avatarPaths);
      }
    } catch (storageErr) {
      console.warn(
        "[DELETE /api/account] Bỏ qua lỗi dọn thư mục avatars:",
        storageErr
      );
    }

    // 2.6. Gỡ tham chiếu giới thiệu trước khi xóa hồ sơ để không vướng khóa ngoại
    try {
      await Promise.all([
        admin
          .from("referrals")
          .delete()
          .or(`referrer_id.eq.${userId},referred_id.eq.${userId}`),
        admin
          .from("referral_events")
          .delete()
          .or(`referrer_id.eq.${userId},referred_user_id.eq.${userId}`),
        admin
          .from("profiles")
          .update({ referred_by: null })
          .eq("referred_by", userId),
      ]);
    } catch (refCleanErr) {
      console.warn(
        "[DELETE /api/account] Bỏ qua lỗi dọn referrals:",
        refCleanErr
      );
    }

    // 3. Dùng Service Role Client xóa sạch dữ liệu liên quan theo đúng thứ tự khóa ngoại

    const userOwnedTables = [
      "quest_claims",
      "category_budgets",
      "piggy_logs",
      "piggy_banks",
      "mascot_inventory",
      "transactions",
      "wallets",
      "pro_orders",
      "notification_logs",
      "payment_logs",
      "push_subscriptions",
      "recurring_items",
    ] as const;

    for (const table of userOwnedTables) {
      const { error } = await admin
        .from(table)
        .delete()
        .eq("user_id", userId);

      if (error) {
        console.error(
          `[DELETE /api/account] Lỗi xóa bảng ${table}:`,
          error
        );
        return NextResponse.json(
          {
            error: `Không thể xóa dữ liệu tại bảng ${table}: ${error.message}`,
          },
          { status: 500 }
        );
      }
    }

    const { error: profileDeleteError } = await admin
      .from("profiles")
      .delete()
      .eq("id", userId);

    if (profileDeleteError) {
      console.error(
        "[DELETE /api/account] Lỗi xóa bảng profiles:",
        profileDeleteError
      );
      return NextResponse.json(
        {
          error: `Không thể xóa dữ liệu tại bảng profiles: ${profileDeleteError.message}`,
        },
        { status: 500 }
      );
    }

    // 3. Xóa tài khoản Auth trên Supabase
    const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      console.error(
        "[DELETE /api/account] Lỗi xóa auth.users:",
        deleteUserError
      );
      return NextResponse.json(
        {
          error: `Đã xóa dữ liệu nhưng không thể xóa tài khoản đăng nhập: ${deleteUserError.message}`,
        },
        { status: 500 }
      );
    }

    // 4. Đăng xuất phiên hiện tại để xóa sạch cookie đăng nhập
    await supabase.auth.signOut().catch(() => {});

    return NextResponse.json({
      ok: true,
      message: "Đã xóa vĩnh viễn tài khoản và toàn bộ dữ liệu của bạn.",
    });
  } catch (err) {
    console.error("[DELETE /api/account] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi xóa tài khoản.",
      },
      { status: 500 }
    );
  }
}
