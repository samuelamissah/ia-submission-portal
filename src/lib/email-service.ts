import { createSupabaseAdminClient } from "./supabase/admin";
import {
  buildEmailSubject,
  sendConfirmationEmail,
  sendReplacementNotice,
  type ConfirmationEmailData,
} from "./email";
import type { Submission } from "./types";

export interface DeliveryOutcome {
  status: "sent" | "failed";
  error?: string;
}

function toEmailData(submission: Submission, replacesReference?: string): ConfirmationEmailData {
  return {
    replacesReference,
    late: submission.is_late === true,
    fullName: submission.student_name,
    studentId: submission.student_id,
    course: submission.course,
    studentCategory: submission.student_category,
    reference: submission.reference,
    submittedAt: new Date(submission.created_at),
    originalFilename: submission.original_filename,
    categoryLabel: submission.category_code,
  };
}

/**
 * Send (or re-send) the confirmation email for a committed submission and keep
 * the delivery log + submission status in sync. Never throws — the caller keeps
 * the submission regardless of email outcome.
 */
export async function deliverConfirmationEmail(
  submission: Submission,
  /** Passed only on the first delivery of a replacement; triggers the notice to the old address. */
  justReplaced?: Submission | null,
): Promise<DeliveryOutcome> {
  const supabase = createSupabaseAdminClient();

  // On resends, still mention which submission this one replaced.
  let replaced = justReplaced ?? null;
  if (!replaced) {
    const { data } = await supabase
      .from("submissions")
      .select("*")
      .eq("replaced_by", submission.id)
      .maybeSingle();
    replaced = (data as Submission | null) ?? null;
  }

  // Find the most recent log entry for this submission, creating one if needed.
  const { data: existing } = await supabase
    .from("email_delivery_logs")
    .select("id, attempts")
    .eq("submission_id", submission.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let logId = existing?.id as string | undefined;
  const attempts = (existing?.attempts as number | undefined) ?? 0;

  if (!logId) {
    const { data: inserted, error } = await supabase
      .from("email_delivery_logs")
      .insert({
        submission_id: submission.id,
        recipient: submission.student_email,
        subject: buildEmailSubject(submission.course, submission.reference),
        status: "pending",
        attempts: 0,
      })
      .select("id")
      .single();
    if (error) {
      return { status: "failed", error: error.message };
    }
    logId = inserted.id as string;
  }

  const now = new Date().toISOString();

  try {
    const { messageId } = await sendConfirmationEmail(
      submission.student_email,
      toEmailData(submission, replaced?.reference),
    );

    // If the earlier submission used a different address, tell that address too,
    // so a student always learns if their work was replaced.
    if (
      justReplaced &&
      justReplaced.student_email.trim().toLowerCase() !== submission.student_email.trim().toLowerCase()
    ) {
      await sendReplacementNotice(justReplaced.student_email, {
        fullName: justReplaced.student_name,
        course: justReplaced.course,
        oldReference: justReplaced.reference,
        newReference: submission.reference,
        replacedAt: new Date(submission.created_at),
      }).catch((err) => console.error("Replacement notice failed:", err));
    }

    await supabase
      .from("email_delivery_logs")
      .update({
        status: "sent",
        attempts: attempts + 1,
        provider_message_id: messageId,
        error_message: null,
        last_attempt_at: now,
      })
      .eq("id", logId);

    await supabase
      .from("submissions")
      .update({ email_status: "sent" })
      .eq("id", submission.id);

    return { status: "sent" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    await supabase
      .from("email_delivery_logs")
      .update({
        status: "failed",
        attempts: attempts + 1,
        error_message: message,
        last_attempt_at: now,
      })
      .eq("id", logId);

    await supabase
      .from("submissions")
      .update({ email_status: "failed" })
      .eq("id", submission.id);

    return { status: "failed", error: message };
  }
}
