import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUserPro, type ProFeatureKey } from "@/src/lib/subscription";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface ServerProStatus {
  isPro: boolean;
  isAdmin: boolean;
  plan: "free" | "pro";
  proExpiresAt: string | null;
}

/**
 * Xác định trạng thái gói TingVí Pro ở phía server bằng Service Role Client.
 * Admin (trong ADMIN_EMAIL) mặc định luôn có full quyền Pro miễn phí.
 */
export async function getServerUserProStatus(
  admin: AdminSupabaseClient,
  userId: string,
  email?: string | null
): Promise<ServerProStatus> {
  const isAdmin = isAdminEmail(email);

  const { data: profile } = await admin
    .from("profiles")
    .select("plan, pro_expires_at")
    .eq("id", userId)
    .maybeSingle();

  const plan: "free" | "pro" = profile?.plan === "pro" ? "pro" : "free";
  const proExpiresAt = profile?.pro_expires_at ?? null;
  const isPro = isUserPro({ plan, pro_expires_at: proExpiresAt }, email);

  return {
    isPro,
    isAdmin,
    plan: isPro ? "pro" : "free",
    proExpiresAt,
  };
}

/**
 * Phản hồi HTTP 403 chuẩn cho các API đặc quyền TingVí Pro.
 */
export function buildProRequiredResponse(
  message: string,
  feature?: ProFeatureKey
) {
  return NextResponse.json(
    {
      code: "PRO_REQUIRED",
      feature: feature ?? null,
      error: message,
    },
    { status: 403 }
  );
}
