import { createSupabaseAdminClient } from "./supabase/admin";
import { deliverConfirmationEmail } from "./email-service";
import { resolveCategory, STORAGE_BUCKET, type CategoryDefinition } from "./constants";
import { buildStoragePath, validateFileMeta, validateMagicBytes } from "./security";
import { signUploadToken, verifyUploadToken } from "./upload-token";
import { normalizeStudentId } from "./utils";
import type { SubmissionFields } from "./validation";
import type { Submission } from "./types";

export const DUPLICATE_MESSAGE =
  "This Student ID has already submitted. To send a new document, replace the earlier submission below.";

export const REFERENCE_MISMATCH_MESSAGE =
  "That reference does not match the earlier submission for this Student ID. It is in your confirmation email (for example PIL-REG-0012). If you cannot find it, contact the Assignments Office.";

export const ON_TIME_LOCKED_MESSAGE =
  "You submitted before the deadline. Submissions made on time cannot be changed after the deadline, so your on-time submission stands.";

export class SubmissionError extends Error {
  code: "VALIDATION" | "DUPLICATE" | "LOCKED" | "CLOSED" | "STORAGE" | "DB" | "CONFIG" | "EXPIRED";
  field?: string;
  constructor(code: SubmissionError["code"], message: string, field?: string) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

/** The student's current (not replaced) submission, whichever course it was for. */
export async function findActiveSubmission(
  studentIdNormalized: string,
): Promise<{ id: string; reference: string; isLate: boolean } | null> {
  const supabase = createSupabaseAdminClient();
  // "*" so this keeps working before migration 0007 adds is_late.
  const { data, error } = await supabase
    .from("submissions")
    .select("*")
    .eq("student_id_normalized", studentIdNormalized)
    .eq("status", "received")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    // Never mistake a failed lookup for "no earlier submission".
    console.error("Duplicate lookup failed:", error.message);
    throw new SubmissionError("DB", "We could not check for an earlier submission. Please try again.");
  }
  if (!data) return null;
  const row = data as Submission;
  return { id: row.id, reference: row.reference, isLate: row.is_late === true };
}

/** Normalise a typed reference: "pil-reg-12 " → "PIL-REG-12". */
export function normalizeReference(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

/** Compare references, ignoring case, spaces and leading zeros in the number. */
export function referencesMatch(typed: string, actual: string): boolean {
  const strip = (r: string) => normalizeReference(r).replace(/-0+(\d)/g, "-$1");
  return typed.trim() !== "" && strip(typed) === strip(actual);
}

export interface InitUploadInput {
  fields: SubmissionFields;
  fileName: string;
  fileSize: number;
  fileType: string;
  maxUploadBytes: number;
  /** Student ticked "replace my earlier submission". */
  replacePrevious?: boolean;
  /** Reference of the earlier submission — proof the replacer owns it. */
  previousReference?: string;
  /** Set when submitting in the late window. */
  late?: { deadline: string | null };
}

export interface InitUploadResult {
  token: string;
  uploadUrl: string;
  uploadToken: string;
  storagePath: string;
  contentType: string;
  category: CategoryDefinition;
}

/**
 * Step 1 — validate the submission and authorise a direct-to-storage upload.
 * No database row is created yet.
 */
export async function initUpload(input: InitUploadInput): Promise<InitUploadResult> {
  const { fields, fileName, fileSize, fileType, maxUploadBytes, previousReference = "" } = input;
  let replacePrevious = input.replacePrevious === true;

  const category = resolveCategory(fields.course, fields.studentCategory);
  if (!category) {
    throw new SubmissionError("VALIDATION", "The selected course / category combination is invalid.");
  }

  const meta = validateFileMeta(fileName, fileSize, fileType, maxUploadBytes);
  if (!meta.ok) {
    throw new SubmissionError("VALIDATION", meta.error ?? "Invalid document.", "document");
  }

  const studentIdNormalized = normalizeStudentId(fields.studentId);
  const active = await findActiveSubmission(studentIdNormalized);
  if (!active) {
    // Nothing to replace: treat as a first submission.
    replacePrevious = false;
  } else if (input.late && !active.isLate) {
    // After the deadline, on-time submissions are locked.
    throw new SubmissionError("LOCKED", ON_TIME_LOCKED_MESSAGE);
  } else if (!replacePrevious) {
    throw new SubmissionError("DUPLICATE", DUPLICATE_MESSAGE, "replacePrevious");
  } else if (!referencesMatch(previousReference, active.reference)) {
    // Knowing someone's Student ID is not enough to overwrite their work.
    throw new SubmissionError("VALIDATION", REFERENCE_MISMATCH_MESSAGE, "previousReference");
  }

  const supabase = createSupabaseAdminClient();
  const storagePath = buildStoragePath(category, meta.extension!);

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new SubmissionError("STORAGE", "Could not authorise the upload. Please try again.");
  }

  const token = signUploadToken({
    categoryCode: category.code,
    course: category.course,
    studentCategory: category.studentCategory,
    fullName: fields.fullName,
    studentId: fields.studentId,
    studentIdNormalized,
    email: fields.email,
    originalFilename: fileName,
    storagePath,
    fileSize,
    mimeType: meta.mimeType!,
    extension: meta.extension!,
    replacePrevious,
    ...(input.late
      ? { late: true, deadlineAt: input.late.deadline }
      : {}),
  });

  return {
    token,
    uploadUrl: data.signedUrl,
    uploadToken: data.token,
    storagePath,
    contentType: meta.mimeType!,
    category,
  };
}

export interface FinalizeResult {
  submission: Submission;
  /** The earlier submission this one replaced, if any. */
  replaced?: Submission | null;
  emailStatus: "sent" | "failed";
  emailError?: string;
}

/**
 * Step 2 — verify the stored object, atomically create the submission and send
 * the confirmation email.
 */
export async function finalizeUpload(input: {
  token: string;
  maxUploadBytes: number;
  /** ISO deadline; uploads started at or after it are refused unless marked late. */
  deadline?: string | null;
  /** Late window; uploads started outside it are refused. */
  lateOpensAt?: string | null;
  lateDeadline?: string | null;
  ip: string;
  userAgent: string;
}): Promise<FinalizeResult> {
  const payload = verifyUploadToken(input.token);
  if (!payload) {
    throw new SubmissionError("EXPIRED", "Your upload session has expired. Please start again.");
  }

  const supabase = createSupabaseAdminClient();

  // Idempotency: if this upload was already finalised (e.g. a retried or
  // replayed request), return the existing submission instead of failing as a
  // duplicate — and never touch its stored file.
  const existing = await findSubmissionByStoragePath(payload.storagePath);
  if (existing) {
    return {
      submission: existing,
      replaced: payload.replacePrevious ? await findReplacedBy(existing.id) : null,
      emailStatus: existing.email_status === "sent" ? "sent" : "failed",
    };
  }

  // Uploads that began before the deadline may finish after it. Later ones are
  // accepted only if they were authorised as late, before any late cut-off.
  const started = (payload.iat ?? payload.exp - 1800) * 1000;
  const pastDeadline = input.deadline ? started >= new Date(input.deadline).getTime() : false;
  const pastLateCutoff =
    (input.lateDeadline ? started >= new Date(input.lateDeadline).getTime() : false) ||
    (input.lateOpensAt ? started < new Date(input.lateOpensAt).getTime() : false);
  if ((pastDeadline && !payload.late) || (payload.late && pastLateCutoff)) {
    await removeObject(payload.storagePath);
    throw new SubmissionError("CLOSED", "The submission deadline has passed.");
  }

  // Verify the object actually exists, its size and its magic bytes.
  const verification = await verifyStoredObject(
    payload.storagePath,
    payload.extension,
    input.maxUploadBytes,
  );
  if (!verification.ok) {
    await removeObject(payload.storagePath);
    throw new SubmissionError("VALIDATION", verification.error ?? "The document could not be verified.", "document");
  }

  let created: Submission;
  try {
    const baseArgs = {
      p_category_code: payload.categoryCode,
      p_course: payload.course,
      p_student_cat: payload.studentCategory,
      p_student_name: payload.fullName,
      p_student_id: payload.studentId,
      p_student_id_norm: payload.studentIdNormalized,
      p_student_email: payload.email,
      p_original_filename: payload.originalFilename,
      p_storage_path: payload.storagePath,
      p_file_size: verification.size,
      p_mime_type: payload.mimeType,
      p_ip_address: input.ip,
      p_user_agent: input.userAgent,
      p_replace: payload.replacePrevious === true,
    };
    let { data, error } = await supabase.rpc("create_submission", {
      ...baseArgs,
      p_is_late: payload.late === true,
      p_deadline_at: payload.late ? (payload.deadlineAt ?? input.deadline ?? null) : null,
    });
    // Database not yet updated with migration 0007: on-time submissions can still
    // use the previous function. Late ones cannot be recorded without it.
    if (error && !payload.late && /create_submission/.test(error.message) && error.code === "PGRST202") {
      ({ data, error } = await supabase.rpc("create_submission", baseArgs));
    }

    if (error) {
      const msg = `${error.message} ${error.details ?? ""}`;
      if (msg.includes("DUPLICATE_SUBMISSION")) {
        // A concurrent request for this same upload may have won the race:
        // return its submission rather than deleting the file it references.
        const winner = await findSubmissionByStoragePath(payload.storagePath);
        if (winner) {
          return {
            submission: winner,
            replaced: payload.replacePrevious ? await findReplacedBy(winner.id) : null,
            emailStatus: winner.email_status === "sent" ? "sent" : "failed",
          };
        }
      }
      await removeObject(payload.storagePath);
      if (msg.includes("DUPLICATE_SUBMISSION")) {
        throw new SubmissionError("DUPLICATE", DUPLICATE_MESSAGE, "replacePrevious");
      }
      if (msg.includes("ON_TIME_LOCKED")) {
        throw new SubmissionError("LOCKED", ON_TIME_LOCKED_MESSAGE);
      }
      if (msg.includes("SUBMISSIONS_CLOSED")) {
        throw new SubmissionError("CLOSED", "Submissions are currently closed. Please contact your course administrator.");
      }
      throw new SubmissionError("DB", "Your submission could not be saved. Please try again.");
    }
    created = data as Submission;
  } catch (err) {
    if (err instanceof SubmissionError) throw err;
    if (await findSubmissionByStoragePath(payload.storagePath)) {
      throw new SubmissionError("DB", "Your submission could not be saved. Please try again.");
    }
    await removeObject(payload.storagePath);
    throw new SubmissionError("DB", "Your submission could not be saved. Please try again.");
  }

  const replaced = payload.replacePrevious ? await findReplacedBy(created.id) : null;
  const outcome = await deliverConfirmationEmail(created, replaced);

  return {
    submission: created,
    replaced,
    emailStatus: outcome.status,
    emailError: outcome.error,
  };
}

interface StorageVerification {
  ok: boolean;
  error?: string;
  size: number;
}

/** Fetch only the first bytes of the stored object via a signed URL + Range request. */
async function verifyStoredObject(
  path: string,
  extension: string,
  maxBytes: number,
): Promise<StorageVerification> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(path, 60);
  if (error || !data?.signedUrl) {
    return { ok: false, error: "The uploaded document could not be found.", size: 0 };
  }

  let res: Response;
  try {
    res = await fetch(data.signedUrl, { headers: { Range: "bytes=0-3" } });
  } catch {
    return { ok: false, error: "The uploaded document could not be verified.", size: 0 };
  }

  if (!res.ok) {
    return { ok: false, error: "The uploaded document could not be verified.", size: 0 };
  }

  const head = new Uint8Array(await res.arrayBuffer());
  if (!validateMagicBytes(head, extension)) {
    return {
      ok: false,
      error: "The file content does not match a valid PDF or Word document.",
      size: 0,
    };
  }

  // Determine the full size from the Content-Range header (fallback: Content-Length).
  let size = 0;
  const contentRange = res.headers.get("content-range");
  if (contentRange && contentRange.includes("/")) {
    size = Number(contentRange.split("/")[1]);
  } else {
    size = Number(res.headers.get("content-length") ?? 0);
  }

  if (Number.isFinite(size) && size > maxBytes) {
    return { ok: false, error: "The uploaded document exceeds the maximum allowed size.", size };
  }

  return { ok: true, size: Number.isFinite(size) ? size : 0 };
}

/** The submission that was marked replaced by `newId`, if any. */
async function findReplacedBy(newId: string): Promise<Submission | null> {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("submissions")
    .select("*")
    .eq("replaced_by", newId)
    .maybeSingle();
  return (data as Submission | null) ?? null;
}

/** Look up a submission by its (unique, random) storage path. */
async function findSubmissionByStoragePath(path: string): Promise<Submission | null> {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("submissions")
    .select("*")
    .eq("storage_path", path)
    .maybeSingle();
  return (data as Submission | null) ?? null;
}

export async function removeObject(path: string): Promise<void> {
  try {
    const supabase = createSupabaseAdminClient();
    await supabase.storage.from(STORAGE_BUCKET).remove([path]);
  } catch {
    // best-effort cleanup
  }
}
