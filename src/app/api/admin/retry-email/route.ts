import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminRequest } from "@/lib/api-auth";
import { getSubmission } from "@/lib/queries";
import { deliverConfirmationEmail } from "@/lib/email-service";
import { recordAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ submissionId: z.string().uuid() });

/** Retry a failed (or never-sent) confirmation email for a submission. */
export async function POST(request: NextRequest) {
  const auth = await authorizeAdminRequest();
  if ("response" in auth) return auth.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "A valid submission id is required." }, { status: 400 });
  }

  const submission = await getSubmission(parsed.data.submissionId);
  if (!submission) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }

  const outcome = await deliverConfirmationEmail(submission);

  await recordAudit({
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "retry_confirmation_email",
    entityType: "submission",
    entityId: submission.id,
    metadata: { reference: submission.reference, result: outcome.status },
    ipAddress: getClientIp(request.headers),
  });

  if (outcome.status === "sent") {
    return NextResponse.json({ status: "sent" });
  }
  return NextResponse.json(
    { status: "failed", error: outcome.error ?? "The email could not be sent." },
    { status: 502 },
  );
}
