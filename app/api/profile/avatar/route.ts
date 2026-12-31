import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  checkUserAndIpRateLimit,
  RATE_LIMIT_MESSAGE_VI,
} from "@/lib/security/rate-limit";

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
    const rate = checkUserAndIpRateLimit({
      namespace: "avatar_upload",
      userId: user.id,
      request,
      limit: AVATAR_UPLOAD_LIMIT,
      windowMs: AVATAR_UPLOAD_WINDOW_MS,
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
