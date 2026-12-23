import { createSupabaseAdminClient } from "./supabase/admin";
import { SETTING_KEYS, DEFAULT_MAX_UPLOAD_MB } from "./constants";

export interface AppSettings {
  submissionsOpen: boolean;
  maxUploadMb: number;
  confirmationEmailNote: string;
  /** ISO timestamp after which new submissions are refused; null = no deadline. */
  submissionDeadline: string | null;
  /** After the deadline, accept submissions marked as late. */
  lateSubmissionsOpen: boolean;
  /** When late submissions open; null = straight after the deadline. */
  lateOpensAt: string | null;
  /** When late submissions close; null = until staff turn them off. */
  lateDeadline: string | null;
}

const DEFAULTS: AppSettings = {
  submissionsOpen: true,
  maxUploadMb: DEFAULT_MAX_UPLOAD_MB,
  confirmationEmailNote: "",
  submissionDeadline: null,
  lateSubmissionsOpen: false,
  lateOpensAt: null,
  lateDeadline: null,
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
    lateSubmissionsOpen: toBool(map.get(SETTING_KEYS.lateSubmissionsOpen), false),
    lateOpensAt: toIsoOrNull(map.get(SETTING_KEYS.lateOpensAt)),
    lateDeadline: toIsoOrNull(map.get(SETTING_KEYS.lateDeadline)),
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
  if (patch.lateSubmissionsOpen !== undefined)
    rows.push({ key: SETTING_KEYS.lateSubmissionsOpen, value: patch.lateSubmissionsOpen });
  if (patch.lateOpensAt !== undefined)
    rows.push({ key: SETTING_KEYS.lateOpensAt, value: patch.lateOpensAt ?? "" });
  if (patch.lateDeadline !== undefined)
    rows.push({ key: SETTING_KEYS.lateDeadline, value: patch.lateDeadline ?? "" });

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
  | {
      accepting: true;
      /** True once the deadline has passed and late submissions are open. */
      late: boolean;
      deadline: string | null;
      lateOpensAt: string | null;
      lateDeadline: string | null;
    }
  | {
      accepting: false;
      /**
       * closed         staff switched submissions off
       * deadline       deadline passed, late submissions not allowed
       * late_not_open  deadline passed, late submissions open later (lateOpensAt)
       * late_deadline  the late window has closed
       */
      reason: "closed" | "deadline" | "late_not_open" | "late_deadline";
      deadline: string | null;
      lateOpensAt: string | null;
      lateDeadline: string | null;
    };

/**
 * Whether submissions are accepted right now, and whether they count as late.
 * Everything runs on the clock, so the portal opens and closes by itself:
 *   before the deadline                    on time
 *   deadline → late opens                  closed (if a late open time is set)
 *   late opens → late closes               late
 *   after late closes                      closed
 * Late times only apply when "Accept late submissions" is on, and the manual
 * switch closes everything.
 */
export function submissionWindow(settings: AppSettings, now = new Date()): SubmissionWindow {
  const deadline = settings.submissionDeadline;
  const lateOn = settings.lateSubmissionsOpen;
  const lateOpensAt = lateOn ? settings.lateOpensAt : null;
  const lateDeadline = lateOn ? settings.lateDeadline : null;
  const times = { deadline, lateOpensAt, lateDeadline };
  const t = now.getTime();
  const reached = (iso: string | null) => iso !== null && t >= new Date(iso).getTime();

  if (!settings.submissionsOpen) return { accepting: false, reason: "closed", ...times };
  if (!deadline || !reached(deadline)) return { accepting: true, late: false, ...times };
  if (!lateOn) return { accepting: false, reason: "deadline", ...times };
  if (reached(lateDeadline)) return { accepting: false, reason: "late_deadline", ...times };
  if (lateOpensAt && !reached(lateOpensAt)) return { accepting: false, reason: "late_not_open", ...times };
  return { accepting: true, late: true, ...times };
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
