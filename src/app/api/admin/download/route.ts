import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminRequest } from "@/lib/api-auth";
import { listForExport } from "@/lib/queries";
import { createSubmissionsZipResponse } from "@/lib/zip";
import { recordAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/security";
import { safeFileToken, timestampToken } from "@/lib/download-utils";
import { parseDownloadScope } from "@/lib/download-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Zipping many documents can take a while; allow up to 60 s on Vercel.
export const maxDuration = 60;

/**
 * Authorised ZIP download of submissions (see parseDownloadScope for the
 * query string). Files are streamed from private storage server-side.
 */
export async function GET(request: NextRequest) {
  const auth = await authorizeAdminRequest();
  if ("response" in auth) return auth.response;

  const scope = parseDownloadScope(request.nextUrl.searchParams);
  if (!scope.ok) return NextResponse.json({ error: scope.error }, { status: 400 });

  const { query, dateFrom, dateTo } = scope;
  const submissions = await listForExport({ ...scope.filter, query, dateFrom, dateTo });

  if (submissions.length === 0) {
    return NextResponse.json(
      { error: "There are no submissions in this selection to download." },
      { status: 404 },
    );
  }

  const filename = `${scope.nameParts.map(safeFileToken).join("_")}_${timestampToken()}.zip`;

  await recordAudit({
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "download_archive",
    entityType: "submission",
    metadata: { ...scope.audit, count: submissions.length, filters: { query, dateFrom, dateTo } },
    ipAddress: getClientIp(request.headers),
  });

  return createSubmissionsZipResponse(submissions, filename);
}
