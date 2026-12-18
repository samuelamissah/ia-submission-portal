"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { updateSettings } from "@/lib/settings";
import { recordAudit } from "@/lib/audit";
import { formatDeadline } from "@/lib/format";

export interface SettingsActionResult {
  ok: boolean;
  message: string;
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

  const { submissionsOpen, submissionDeadline } = parsed.data;
  let message = "Saved. Submissions are closed.";
  if (submissionsOpen && !submissionDeadline) message = "Saved. Submissions are open with no deadline.";
  else if (submissionsOpen && submissionDeadline) {
    message =
      new Date(submissionDeadline).getTime() <= Date.now()
        ? `Saved. The deadline (${formatDeadline(submissionDeadline)}) is in the past, so submissions are closed.`
        : `Saved. Submissions close ${formatDeadline(submissionDeadline)}.`;
  }
  return { ok: true, message };
}
