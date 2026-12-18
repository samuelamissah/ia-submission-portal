import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminRequest } from "@/lib/api-auth";
import { getSubmission } from "@/lib/queries";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { STORAGE_BUCKET } from "@/lib/constants";
import { contentDisposition } from "@/lib/download-utils";
import { recordAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    action: "download_submission",
    entityType: "submission",
    entityId: submission.id,
    metadata: { reference: submission.reference },
    ipAddress: getClientIp(request.headers),
  });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": submission.mime_type || "application/octet-stream",
      "content-disposition": contentDisposition(submission.original_filename, "attachment"),
      "content-length": String(buffer.byteLength),
      "cache-control": "no-store",
    },
  });
}
