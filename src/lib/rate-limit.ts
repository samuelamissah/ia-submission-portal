import { createSupabaseAdminClient } from "./supabase/admin";
import { rateLimit, type RateLimitResult } from "./security";

/**
 * Rate limit shared by every server instance (Postgres counter, see migration
 * 0005). If the database call fails, falls back to the per-instance limiter so
 * students are never locked out by an infrastructure hiccup.
 */
export async function sharedRateLimit(
  key: string,
  max: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc("hit_rate_limit", {
      p_key: key,
      p_max: max,
      p_window_seconds: windowSeconds,
    });
    const row = Array.isArray(data) ? data[0] : data;
    if (!error && row && typeof row.allowed === "boolean") {
      return {
        allowed: row.allowed,
        remaining: row.allowed ? 1 : 0,
        retryAfterSeconds: row.allowed ? 0 : Math.max(1, Number(row.retry_after) || windowSeconds),
      };
    }
  } catch {
    // fall through
  }
  return rateLimit(key, max, windowSeconds);
}

/** Attempts per student ID (any IP) — stops someone guessing another student's reference. */
export const STUDENT_ID_LIMIT = { max: 10, windowSeconds: 60 * 60 };

export function tooManyMessage(retryAfterSeconds: number): string {
  const mins = Math.ceil(retryAfterSeconds / 60);
  return `Too many attempts. Please wait ${mins <= 1 ? "a minute" : `${mins} minutes`} and try again.`;
}
