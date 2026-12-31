import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getVapidConfig } from "@/lib/notifications/push";
import { formatZodError } from "@/src/lib/validators";

export const dynamic = "force-dynamic";

const pushSubscriptionSchema = z.object({
  endpoint: z.string().url("Endpoint Web Push không hợp lệ"),
  keys: z.object({
    p256dh: z.string().min(1, "Thiếu khóa p256dh"),
    auth: z.string().min(1, "Thiếu khóa auth"),
  }),
  userAgent: z.string().max(300).optional(),
});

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

    const { count, error } = await supabase
      .from("push_subscriptions")
      .select("id", { head: true, count: "exact" })
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: "Không thể kiểm tra trạng thái đăng ký Push." },
        { status: 500 }
      );
    }

    const vapid = getVapidConfig();

    return NextResponse.json({
      subscribed_count: count ?? 0,
      has_subscriptions: (count ?? 0) > 0,
      vapid_configured: Boolean(vapid),
      vapid_public_key: vapid?.publicKey ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Lỗi khi kiểm tra trạng thái Web Push.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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

    const parsed = pushSubscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(formatZodError(parsed.error), { status: 400 });
    }

    const userAgent =
      parsed.data.userAgent ?? request.headers.get("user-agent") ?? null;

    const { data, error } = await supabase
      .from("push_subscriptions")
      .upsert(
        {
          user_id: user.id,
          endpoint: parsed.data.endpoint,
          p256dh: parsed.data.keys.p256dh,
          auth: parsed.data.keys.auth,
          user_agent: userAgent,
        },
        { onConflict: "endpoint" }
      )
      .select("id, endpoint, created_at")
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          error: "Không thể lưu đăng ký Web Push.",
          details: error?.message,
        },
        { status: 500 }
      );
    }

    await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          push_notifications: true,
        },
        { onConflict: "id" }
      );

    return NextResponse.json(
      {
        subscribed: true,
        subscription: data,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Lỗi khi đăng ký Web Push.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    let endpoint: string | null = null;
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        const parsed = JSON.parse(text) as { endpoint?: string };
        if (typeof parsed.endpoint === "string" && parsed.endpoint.trim()) {
          endpoint = parsed.endpoint.trim();
        }
      }
    } catch {
      // Cho phép DELETE không body
    }

    let deleteQuery = supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id);

    if (endpoint) {
      deleteQuery = deleteQuery.eq("endpoint", endpoint);
    }

    const { error } = await deleteQuery;
    if (error) {
      return NextResponse.json(
        { error: "Không thể hủy đăng ký Web Push.", details: error.message },
        { status: 500 }
      );
    }

    await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          push_notifications: false,
        },
        { onConflict: "id" }
      );

    return NextResponse.json({ unsubscribed: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Lỗi khi hủy đăng ký Web Push.",
      },
      { status: 500 }
    );
  }
}
