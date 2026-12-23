"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { submissionWindow, updateSettings } from "@/lib/settings";
import { recordAudit } from "@/lib/audit";
import { formatDeadline } from "@/lib/format";

export interface SettingsActionResult {
  ok: boolean;
  message: string;
}

/** <input type="datetime-local"> value read as Ghana time (GMT); "" = not set. */
function ghanaTime(message: string) {
  return z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), message)
    .transform((v) => (v === "" ? null : new Date(`${v}:00Z`).toISOString()));
}

const schema = z.object({
  submissionsOpen: z
    .enum(["true", "false"])
    .transform((v) => v === "true"),
  maxUploadMb: z.coerce
    .number()
    .int("Enter a whole number of megabytes.")
    .min(1, "Minimum upload size is 1 MB.")
    .max(200, "Maximum configurable upload size is 200 MB."),
  confirmationEmailNote: z.string().max(500, "Note must be 500 characters or fewer.").default(""),
  // <input type="datetime-local"> gives "yyyy-mm-ddThh:mm" with no zone. Deadlines
  // are entered in Ghana time, which is GMT, so the value is read as UTC.
  submissionDeadline: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), "Enter a valid date and time.")
    .transform((v) => (v === "" ? null : new Date(`${v}:00Z`).toISOString())),
  lateSubmissionsOpen: z.enum(["true", "false"]).transform((v) => v === "true"),
  lateOpensAt: ghanaTime("Enter a valid time for late submissions to open."),
  lateDeadline: ghanaTime("Enter a valid time for late submissions to close."),
})
  .refine(
    (s) => !s.lateOpensAt || !s.submissionDeadline || s.lateOpensAt >= s.submissionDeadline,
    { message: "Late submissions must open at or after the deadline." },
  )
  .refine(
    (s) => !s.lateDeadline || !s.submissionDeadline || s.lateDeadline > s.submissionDeadline,
    { message: "Late submissions must close after the deadline." },
  )
  .refine((s) => !s.lateDeadline || !s.lateOpensAt || s.lateDeadline > s.lateOpensAt, {
    message: "Late submissions must close after they open.",
  });

export async function updateSettingsAction(
  _prev: SettingsActionResult | null,
  formData: FormData,
): Promise<SettingsActionResult> {
  const admin = await requireAdmin();

  const parsed = schema.safeParse({
    submissionsOpen: formData.get("submissionsOpen") ?? "false",
    maxUploadMb: formData.get("maxUploadMb"),
    confirmationEmailNote: formData.get("confirmationEmailNote") ?? "",
    submissionDeadline: formData.get("submissionDeadline") ?? "",
    lateSubmissionsOpen: formData.get("lateSubmissionsOpen") ?? "false",
    lateOpensAt: formData.get("lateOpensAt") ?? "",
    lateDeadline: formData.get("lateDeadline") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid settings." };
  }

  try {
    await updateSettings(parsed.data);
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Could not save settings.",
    };
  }

  await recordAudit({
    actorId: admin.userId,
    actorEmail: admin.email,
    action: "update_settings",
    entityType: "system_settings",
    metadata: { ...parsed.data },
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  revalidatePath("/submit");
  revalidatePath("/");

  const w = submissionWindow({ ...parsed.data, maxUploadMb: 1, confirmationEmailNote: "" });
  const { lateSubmissionsOpen, lateOpensAt, lateDeadline } = parsed.data;
  const lateSchedule = lateSubmissionsOpen
    ? ` Late submissions open ${lateOpensAt ? formatDeadline(lateOpensAt) : "right after the deadline"} and close ${
        lateDeadline ? formatDeadline(lateDeadline) : "when you turn them off"
      }.`
    : "";
  let message: string;
  if (w.accepting && !w.late) {
    message = (w.deadline
      ? `Saved. Submissions close ${formatDeadline(w.deadline)}.`
      : "Saved. Submissions are open with no deadline.") + lateSchedule;
  } else if (w.accepting) {
    message = `Saved. Late submissions are open now and are marked late.${
      w.lateDeadline ? ` They close ${formatDeadline(w.lateDeadline)}.` : ""
    }`;
  } else if (w.reason === "late_not_open") {
    message = `Saved. The deadline has passed. Late submissions open automatically ${formatDeadline(w.lateOpensAt)}.`;
  } else if (w.reason === "deadline") {
    message = "Saved. The deadline has passed and late submissions are off, so submissions are closed.";
  } else if (w.reason === "late_deadline") {
    message = "Saved. The late submission window has ended, so submissions are closed.";
  } else {
    message = "Saved. Submissions are closed.";
  }
  return { ok: true, message };
}
