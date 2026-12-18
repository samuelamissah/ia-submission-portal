import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminRequest } from "@/lib/api-auth";
import { listForExport } from "@/lib/queries";
import { manifestCsv, zipEntryName } from "@/lib/zip";
import { recordAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/security";
import { safeFileToken, timestampToken } from "@/lib/download-utils";
import { parseDownloadScope } from "@/lib/download-scope";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { STORAGE_BUCKET } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signed links are only valid long enough to finish the download. */
const LINK_TTL_SECONDS = 15 * 60;

/**
 * Folder download: returns the folder layout plus short-lived signed links so
 * the admin's browser can write each document straight into a folder on disk
 * (File System Access API). Same scopes and filters as the ZIP route.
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

  const supabase = createSupabaseAdminClient();
  const { data: signed, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(
      submissions.map((s) => s.storage_path),
      LINK_TTL_SECONDS,
    );
  if (error || !signed) {
    return NextResponse.json({ error: "Could not prepare the download." }, { status: 500 });
  }

  const urlByPath = new Map(signed.map((s) => [s.path, s.signedUrl]));
  const files = submissions.flatMap((s) => {
    const url = urlByPath.get(s.storage_path);
    if (!url) return [];
    // zipEntryName is "IA_Submissions/<Course>/<Category>/<file>"; the folder
    // download writes everything under its own dated top-level folder instead.
    const path = zipEntryName(s).split("/").slice(1);
    return [{ path, url }];
  });

  await recordAudit({
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "download_folder",
    entityType: "submission",
    metadata: { ...scope.audit, count: files.length, filters: { query, dateFrom, dateTo } },
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json(
    {
      folderName: `${scope.nameParts.map(safeFileToken).join("_")}_${timestampToken()}`,
      manifestCsv: manifestCsv(submissions),
      files,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
