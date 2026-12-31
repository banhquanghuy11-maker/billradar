import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const timestamp = new Date().toISOString();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      {
        ok: false,
        db: "not_configured",
        status: "error",
        app: "ok",
        message: "Thiếu cấu hình biến môi trường Supabase.",
        latencyMs: Date.now() - startedAt,
        timestamp,
      },
      { status: 503 }
    );
  }

  try {
    const supabase = createSupabaseClient<Database>(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Truy vấn cực nhẹ (HEAD + count) để UptimeRobot giữ Supabase Free luôn hoạt động, tránh ngủ đông sau 7 ngày
    const { error } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true });

    const latencyMs = Date.now() - startedAt;

    if (error) {
      const isMissingTable =
        error.code === "42P01" || error.code === "PGRST205";

      return NextResponse.json(
        {
          ok: false,
          db: isMissingTable ? "schema_missing" : "disconnected",
          status: "error",
          app: "ok",
          code: error.code ?? null,
          message: isMissingTable
            ? "Kết nối Supabase thành công nhưng chưa chạy migration 001_init_schema.sql."
            : error.message,
          latencyMs,
          timestamp,
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        db: "connected",
        status: "ok",
        app: "ok",
        latencyMs,
        timestamp,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        db: "disconnected",
        status: "error",
        app: "ok",
        message:
          err instanceof Error
            ? err.message
            : "Không thể kết nối tới cơ sở dữ liệu Supabase.",
        latencyMs: Date.now() - startedAt,
        timestamp,
      },
      { status: 503 }
    );
  }
}
