import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isWebPushConfigured, sendWebPush } from "@/lib/notifications/push";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    if (!isWebPushConfigured()) {
      return NextResponse.json(
        {
          error:
            "Chưa cấu hình khóa VAPID (NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY) trên máy chủ.",
        },
        { status: 503 }
      );
    }

    const { data: subscriptions, error } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: "Không thể tải danh sách thiết bị nhận thông báo." },
        { status: 500 }
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json(
        {
          error:
            "Thiết bị này chưa bật Web Push. Hãy gạt bật công tắc Thông báo đẩy trước rồi thử lại.",
        },
        { status: 400 }
      );
    }

    let sent = 0;
    let failed = 0;
    let cleaned = 0;
    const errors: string[] = [];

    for (const sub of subscriptions) {
      const result = await sendWebPush(sub, {
        title: "BillRadar — Thông báo thử nghiệm",
        body: "Thông báo đẩy đã hoạt động! Bạn sẽ nhận cảnh báo sớm trước khi đến hạn đóng tiền hoặc hết Free Trial.",
        url: "/",
        tag: "billradar-test",
      });

      if (result.ok) {
        sent += 1;
      } else {
        failed += 1;
        errors.push(result.message);
        if (result.gone) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("id", sub.id)
            .eq("user_id", user.id);
          cleaned += 1;
        }
      }
    }

    if (sent === 0) {
      return NextResponse.json(
        {
          error:
            errors[0] ||
            "Không gửi được thông báo tới thiết bị nào. Hãy thử tắt rồi bật lại Web Push.",
          sent,
          failed,
          cleaned,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      sent,
      failed,
      cleaned,
      message: `Đã gửi thông báo thử tới ${sent} thiết bị.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi gửi thông báo thử.",
      },
      { status: 500 }
    );
  }
}
