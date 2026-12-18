"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { updateSettings } from "@/lib/settings";
import { recordAudit } from "@/lib/audit";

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

  return {
    ok: true,
    message: parsed.data.submissionsOpen
      ? "Settings saved. Submissions are open."
      : "Settings saved. New submissions are now closed.",
  };
}
