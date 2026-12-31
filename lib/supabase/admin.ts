import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseServiceRoleEnv } from "./env";

export function createAdminClient() {
  const env = getSupabaseServiceRoleEnv();
  if (!env) {
    throw new Error("Thiếu biến môi trường SUPABASE_SERVICE_ROLE_KEY.");
  }

  return createClient<Database>(env.url, env.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
