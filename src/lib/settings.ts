import { createSupabaseAdminClient } from "./supabase/admin";
import { SETTING_KEYS, DEFAULT_MAX_UPLOAD_MB } from "./constants";

export interface AppSettings {
  submissionsOpen: boolean;
  maxUploadMb: number;
  confirmationEmailNote: string;
  /** ISO timestamp after which new submissions are refused; null = no deadline. */
  submissionDeadline: string | null;
}

const DEFAULTS: AppSettings = {
  submissionsOpen: true,
  maxUploadMb: DEFAULT_MAX_UPLOAD_MB,
  confirmationEmailNote: "",
  submissionDeadline: null,
};

/** Read application settings (service role — safe to call from the server). */
export async function getSettings(): Promise<AppSettings> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("system_settings")
    .select("key, value");

  if (error || !data) return DEFAULTS;

  const map = new Map(data.map((r) => [r.key as string, r.value]));
  return {
    submissionsOpen: toBool(map.get(SETTING_KEYS.submissionsOpen), DEFAULTS.submissionsOpen),
    maxUploadMb: toNumber(map.get(SETTING_KEYS.maxUploadMb), DEFAULTS.maxUploadMb),
    confirmationEmailNote: toString(map.get(SETTING_KEYS.confirmationEmailNote), ""),
    submissionDeadline: toIsoOrNull(map.get(SETTING_KEYS.submissionDeadline)),
  };
}

export async function getMaxUploadBytes(): Promise<number> {
  const settings = await getSettings();
  return settings.maxUploadMb * 1024 * 1024;
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const supabase = createSupabaseAdminClient();
  const rows: Array<{ key: string; value: unknown }> = [];
  if (patch.submissionsOpen !== undefined)
    rows.push({ key: SETTING_KEYS.submissionsOpen, value: patch.submissionsOpen });
  if (patch.maxUploadMb !== undefined)
    rows.push({ key: SETTING_KEYS.maxUploadMb, value: patch.maxUploadMb });
  if (patch.confirmationEmailNote !== undefined)
    rows.push({ key: SETTING_KEYS.confirmationEmailNote, value: patch.confirmationEmailNote });

  if (patch.submissionDeadline !== undefined)
    rows.push({ key: SETTING_KEYS.submissionDeadline, value: patch.submissionDeadline ?? "" });

  if (rows.length > 0) {
    const { error } = await supabase
      .from("system_settings")
      .upsert(
        rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })),
        { onConflict: "key" },
      );
    if (error) throw new Error(`Failed to update settings: ${error.message}`);
  }

  return getSettings();
}

export type SubmissionWindow =
  | { accepting: true; deadline: string | null }
  | { accepting: false; reason: "closed" | "deadline"; deadline: string | null };

/**
 * Whether new submissions are accepted right now: the manual switch must be on
 * and the deadline (if any) must not have passed.
 */
export function submissionWindow(settings: AppSettings, now = new Date()): SubmissionWindow {
  const deadline = settings.submissionDeadline;
  if (!settings.submissionsOpen) return { accepting: false, reason: "closed", deadline };
  if (deadline && now.getTime() >= new Date(deadline).getTime()) {
    return { accepting: false, reason: "deadline", deadline };
  }
  return { accepting: true, deadline };
}

function toIsoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function toBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}
function toNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
function toString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}
