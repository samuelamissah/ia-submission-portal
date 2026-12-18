import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminRequest } from "@/lib/api-auth";
import { getSubmission } from "@/lib/queries";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { STORAGE_BUCKET } from "@/lib/constants";
import { contentDisposition } from "@/lib/download-utils";
import { getExtension } from "@/lib/utils";
import { recordAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Inline preview of a stored PDF (server-side authorised, short-lived). */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeAdminRequest();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const submission = await getSubmission(id);
  if (!submission) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }

  if (getExtension(submission.original_filename) !== "pdf") {
    return NextResponse.json(
      { error: "Only PDF documents can be previewed. Please download the file instead." },
      { status: 415 },
    );
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .download(submission.storage_path);

  if (error || !data) {
    return NextResponse.json({ error: "The document could not be retrieved." }, { status: 404 });
  }

  const buffer = Buffer.from(await data.arrayBuffer());

  await recordAudit({
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "preview_submission",
    entityType: "submission",
    entityId: submission.id,
    metadata: { reference: submission.reference },
    ipAddress: getClientIp(request.headers),
  });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": contentDisposition(submission.original_filename, "inline"),
      "content-length": String(buffer.byteLength),
      "cache-control": "private, no-store",
    },
  });
}
