import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. Bypasses RLS, so only use it after checking the caller
 * is an admin, in the keep-alive cron, or for the CSV export after checking the
 * caller owns the concept (it returns anonymous rows only), and for web push
 * (lib/server/push.ts, app/api/push). Never import from client code.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
