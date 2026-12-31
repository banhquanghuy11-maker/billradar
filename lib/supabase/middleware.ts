import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

const PUBLIC_PATHS = [
  "/login",
  "/auth/callback",
  "/api/health",
  "/privacy",
  "/terms",
  "/opengraph-image",
  "/twitter-image",
  // Duyệt nhanh đơn TingVí Pro từ Gmail — đã được bảo vệ bằng chữ ký HMAC-SHA256
  "/pro/quick-action",
  "/api/pro/quick-action",
  // Feed lịch động (.ics) có chữ ký HMAC — Apple Calendar / Google Calendar tự gọi không cần cookie
  "/api/calendar/feed",
  // Webhook MacroDroid xác thực bằng secret riêng
  "/api/webhooks/macrodroid",
];

function isPublicPath(pathname: string): boolean {
  if (
    PUBLIC_PATHS.some(
      (path) => pathname === path || pathname.startsWith(`${path}/`)
    )
  ) {
    return true;
  }

  // Cron endpoints xác thực bằng Bearer CRON_SECRET riêng
  if (pathname.startsWith("/api/cron/")) {
    return true;
  }

  return false;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Luôn dùng getUser() ở server/middleware để xác thực JWT với Supabase Auth
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const publicRoute = isPublicPath(pathname);

  if (!user && !publicRoute) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Chưa đăng nhập" },
        { status: 401 }
      );
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    } else {
      loginUrl.search = "";
    }
    return NextResponse.redirect(loginUrl);
  }

  if (user && pathname === "/login") {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/";
    dashboardUrl.search = "";
    return NextResponse.redirect(dashboardUrl);
  }

  return supabaseResponse;
}
