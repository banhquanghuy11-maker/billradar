import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";
import {
  CHIBI_UNLOCKABLE_ITEMS,
  getLockedAvatarItem,
  parseChibiAvatarConfig,
} from "@/src/lib/chibi-avatar-config";
import { isUserPro } from "@/src/lib/subscription";
import type { Json } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AVATAR_BUCKET = "avatars";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const AVATAR_UPLOAD_LIMIT = 8;
const AVATAR_UPLOAD_WINDOW_MS = 10 * 60 * 1000; // 10 phút
const AVATAR_CONFIG_LIMIT = 30;
const AVATAR_CONFIG_WINDOW_MS = 60 * 1000;

async function handleConfigAction(
  request: Request,
  userId: string,
  email?: string | null
) {
  let body: Record<string, unknown>;
  try {
    const parsedBody: unknown = await request.json();
    if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
      return NextResponse.json({ error: "Thông tin nhân vật không hợp lệ." }, { status: 400 });
    }
    body = parsedBody as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Nội dung gửi lên không hợp lệ." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("avatar_config, unlocked_avatar_items, ting_coins, plan, pro_expires_at")
    .eq("id", userId)
    .maybeSingle();

  if (profileError || !profile) {
    console.error("[POST /api/profile/avatar] Profile read error:", profileError);
    return NextResponse.json(
      { error: "Không tải được hồ sơ nhân vật của bạn." },
      { status: 500 }
    );
  }

  const unlockedItems = Array.isArray(profile.unlocked_avatar_items)
    ? profile.unlocked_avatar_items
    : [];
  const isPro = isUserPro(profile, email);

  if (body.action === "save") {
    const config = parseChibiAvatarConfig(body.avatar_config);
    if (!config) {
      return NextResponse.json(
        { error: "Cấu hình nhân vật có lựa chọn chưa hợp lệ." },
        { status: 400 }
      );
    }
    const lockedItem = getLockedAvatarItem(config, unlockedItems, isPro);
    if (lockedItem) {
      return NextResponse.json(
        {
          error: `Món "${lockedItem.label}" cần được mở khóa trước khi lưu.`,
          locked_item: lockedItem,
        },
        { status: 403 }
      );
    }

    const avatarConfigJson: Json = {
      gender: config.gender,
      hair: config.hair,
      hairColor: config.hairColor,
      eyes: config.eyes,
      eyebrows: config.eyebrows,
      mouth: config.mouth,
      glasses: config.glasses,
      earrings: config.earrings,
      features: config.features,
      skinColor: config.skinColor,
      backgroundColor: config.backgroundColor,
      mood: config.mood,
    };
    const { data: savedProfile, error } = await admin
      .from("profiles")
      .update({
        avatar_config: avatarConfigJson,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId)
      .select("id")
      .maybeSingle();

    if (error || !savedProfile) {
      console.error("[POST /api/profile/avatar] Config save error:", error);
      return NextResponse.json(
        { error: "Chưa lưu được nhân vật. Bạn thử lại nhé." },
        { status: 500 }
      );
    }
    return NextResponse.json({ ok: true, avatar_config: config });
  }

  if (body.action === "unlock") {
    const item =
      typeof body.item_id === "string"
        ? CHIBI_UNLOCKABLE_ITEMS.find((candidate) => candidate.id === body.item_id)
        : undefined;
    if (!item) {
      return NextResponse.json({ error: "Món đồ mở khóa không hợp lệ." }, { status: 400 });
    }
    if (unlockedItems.includes(item.id) || isPro) {
      return NextResponse.json({
        ok: true,
        already_unlocked: true,
        pro_free: isPro,
        unlocked_avatar_items: unlockedItems,
        ting_coins: Math.max(0, Number(profile.ting_coins ?? 0)),
      });
    }

    const currentCoins = Math.max(0, Number(profile.ting_coins ?? 0));
    if (currentCoins < item.price) {
      return NextResponse.json(
        { error: `Bạn cần ${item.price} Điểm Ting để mở khóa ${item.label}.` },
        { status: 400 }
      );
    }
    const nextUnlocked = [...new Set([...unlockedItems, item.id])];
    const { data: updated, error } = await admin
      .from("profiles")
      .update({
        ting_coins: currentCoins - item.price,
        unlocked_avatar_items: nextUnlocked,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId)
      .eq("ting_coins", currentCoins)
      .select("ting_coins, unlocked_avatar_items")
      .maybeSingle();

    if (error) {
      console.error("[POST /api/profile/avatar] Item unlock error:", error);
      return NextResponse.json(
        { error: "Chưa mở khóa được món này. Bạn thử lại nhé." },
        { status: 500 }
      );
    }
    if (!updated) {
      return NextResponse.json(
        { error: "Số Điểm Ting vừa thay đổi. Tải lại rồi thử nhé." },
        { status: 409 }
      );
    }
    return NextResponse.json({
      ok: true,
      unlocked_avatar_items: updated.unlocked_avatar_items ?? nextUnlocked,
      ting_coins: Math.max(0, Number(updated.ting_coins ?? 0)),
      item_id: item.id,
    });
  }

  return NextResponse.json({ error: "Thao tác nhân vật không hợp lệ." }, { status: 400 });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để đổi ảnh đại diện." },
        { status: 401 }
      );
    }

    // Giới hạn tần suất tải ảnh chống spam dung lượng
    const isConfigRequest = request.headers
      .get("content-type")
      ?.includes("application/json");
    const rate = checkUserAndIpRateLimit({
      namespace: isConfigRequest ? "avatar_config" : "avatar_upload",
      userId: user.id,
      request,
      limit: isConfigRequest ? AVATAR_CONFIG_LIMIT : AVATAR_UPLOAD_LIMIT,
      windowMs: isConfigRequest
        ? AVATAR_CONFIG_WINDOW_MS
        : AVATAR_UPLOAD_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: RATE_LIMIT_MESSAGE_VI,
          retry_after_seconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    if (isConfigRequest) {
      return await handleConfigAction(request, user.id, user.email);
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu tệp tải lên không hợp lệ." },
        { status: 400 }
      );
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Vui lòng chọn một ảnh đại diện để tải lên." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME_EXT[fileEntry.type];
    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Định dạng ảnh chưa được hỗ trợ. Vui lòng chọn ảnh JPEG, PNG hoặc WebP.",
        },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0 || fileEntry.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Dung lượng ảnh sau khi nén phải nhỏ hơn 2MB." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const newFileName = `avatar-${Date.now()}.${ext}`;
    const newStoragePath = `${user.id}/${newFileName}`;
    const fileBuffer = Buffer.from(await fileEntry.arrayBuffer());

    // 1. Tải file mới lên Supabase Storage bucket "avatars"
    const { error: uploadError } = await admin.storage
      .from(AVATAR_BUCKET)
      .upload(newStoragePath, fileBuffer, {
        contentType: fileEntry.type,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("[POST /api/profile/avatar] Upload error:", uploadError);
      return NextResponse.json(
        {
          error: `Không thể tải ảnh lên máy chủ lưu trữ: ${uploadError.message}`,
        },
        { status: 500 }
      );
    }

    // 2. Lấy Public URL của ảnh vừa tải
    const { data: publicUrlData } = admin.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(newStoragePath);
    const avatarUrl = publicUrlData.publicUrl;

    // 3. Cập nhật profiles.avatar_url
    const { error: profileUpdateError } = await admin
      .from("profiles")
      .upsert(
        {
          id: user.id,
          avatar_url: avatarUrl,
        },
        { onConflict: "id" }
      );

    if (profileUpdateError) {
      // Hoàn tác file mới tải nếu cập nhật DB thất bại
      await admin.storage
        .from(AVATAR_BUCKET)
        .remove([newStoragePath])
        .catch(() => {});
      return NextResponse.json(
        {
          error: `Không thể lưu ảnh đại diện vào hồ sơ: ${profileUpdateError.message}`,
        },
        { status: 500 }
      );
    }

    // 4. Dọn sạch các file avatar cũ của user trong thư mục `${user.id}/` để không tốn dung lượng rác
    try {
      const { data: existingFiles } = await admin.storage
        .from(AVATAR_BUCKET)
        .list(user.id, { limit: 100 });

      const stalePaths = (existingFiles ?? [])
        .map((item) => item.name)
        .filter((name) => Boolean(name) && name !== newFileName)
        .map((name) => `${user.id}/${name}`);

      if (stalePaths.length > 0) {
        await admin.storage.from(AVATAR_BUCKET).remove(stalePaths);
      }
    } catch (cleanupErr) {
      console.warn(
        "[POST /api/profile/avatar] Bỏ qua lỗi dọn avatar cũ:",
        cleanupErr
      );
    }

    return NextResponse.json({
      ok: true,
      avatarUrl,
    });
  } catch (err) {
    console.error("[POST /api/profile/avatar] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải ảnh đại diện.",
      },
      { status: 500 }
    );
  }
}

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
    const { data: profile, error } = await admin
      .from("profiles")
      .select("avatar_config, unlocked_avatar_items, ting_coins, plan, pro_expires_at")
      .eq("id", user.id)
      .maybeSingle();
    if (error || !profile) {
      console.error("[GET /api/profile/avatar] Profile read error:", error);
      return NextResponse.json(
        { error: "Không tải được nhân vật của bạn." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      avatar_config: profile.avatar_config,
      unlocked_avatar_items: profile.unlocked_avatar_items ?? [],
      ting_coins: Math.max(0, Number(profile.ting_coins ?? 0)),
      is_pro: isUserPro(profile, user.email),
    });
  } catch (err) {
    console.error("[GET /api/profile/avatar] Unexpected error:", err);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi tải nhân vật." },
      { status: 500 }
    );
  }
}
