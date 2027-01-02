import { NextResponse } from "next/server";
import { loadRewardStoreState } from "@/lib/rewards/store-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { mapRewardApiErrorMessage } from "@/src/lib/reward-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          code: "UNAUTHORIZED",
          error: mapRewardApiErrorMessage("UNAUTHORIZED"),
        },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const state = await loadRewardStoreState(admin, {
      id: user.id,
      email: user.email,
    });

    return NextResponse.json(state);
  } catch (err) {
    console.error("[rewards/store] Unexpected error:", err);
    return NextResponse.json(
      {
        code: "STORE_LOAD_ERROR",
        error: mapRewardApiErrorMessage("STORE_LOAD_ERROR", {
          fallback: "Chưa tải được Cửa hàng Điểm Ting (Mã: STORE_LOAD_ERROR).",
        }),
      },
      { status: 500 }
    );
  }
}
