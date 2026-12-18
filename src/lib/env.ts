import { z } from "zod";
import { DEFAULT_MAX_UPLOAD_MB } from "./constants";

/**
 * Environment validation.
 *
 * Validation is performed lazily (on first access at request time) so that
 * `next build` never fails when secrets are not present in the build
 * environment — as is the case on Vercel build images.
 */

const serverSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, "SUPABASE_SERVICE_ROLE_KEY is required"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),

  SMTP_HOST: z.string().min(1, "SMTP_HOST is required"),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  SMTP_USER: z.string().min(1, "SMTP_USER is required"),
  SMTP_PASSWORD: z.string().min(1, "SMTP_PASSWORD is required"),
  SMTP_FROM_NAME: z.string().default("IA Submission Portal"),
  SMTP_FROM_EMAIL: z.string().email("SMTP_FROM_EMAIL must be a valid email"),
  ADMIN_NOTIFICATION_EMAIL: z.string().email().optional().or(z.literal("")),
  SMTP_REPLY_TO: z.string().email("SMTP_REPLY_TO must be a valid email").optional().or(z.literal("")),

  MAX_UPLOAD_MB: z.coerce.number().int().positive().default(DEFAULT_MAX_UPLOAD_MB),
  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(600),
  // Per IP address. Many students share one campus Wi-Fi address, so keep this high;
  // a separate per-Student-ID limit (10 an hour) stops targeted abuse.
  RATE_LIMIT_MAX_SUBMISSIONS: z.coerce.number().int().positive().default(60),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

export class EnvError extends Error {}

/** Validate and return server-side environment variables. Throws a readable error. */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  • ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new EnvError(
      `Invalid or missing environment variables:\n${issues}\n\nCopy .env.example to .env.local and fill in the values.`,
    );
  }
  cached = parsed.data;
  return cached;
}

/** Safe boolean check used by UI to render a friendly setup screen when unconfigured. */
export function isServerConfigured(): boolean {
  try {
    getServerEnv();
    return true;
  } catch {
    return false;
  }
}

// Public (browser-safe) values. These are inlined by Next.js at build time.
export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
};
