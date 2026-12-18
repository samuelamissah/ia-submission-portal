import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminRequest } from "@/lib/api-auth";
import { listForExport } from "@/lib/queries";
import { createSubmissionsZipResponse } from "@/lib/zip";
import { CATEGORY_BY_CODE, CATEGORIES, type CategoryCode } from "@/lib/constants";
import { recordAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/security";
import { safeFileToken, timestampToken } from "@/lib/download-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function courseSlugFor(course: string): string {
  return CATEGORIES.find((c) => c.course === course)?.courseSlug ?? "Course";
}

/**
 * Authorised ZIP download of submissions.
 *
 *   ?scope=all
 *   ?scope=course&course=Public International Law
 *   ?scope=category&category=PIL-REG
 *
 * Optional filters: q, from, to. Files are streamed from private storage
 * server-side — nothing is ever exposed via a public URL.
 */
export async function GET(request: NextRequest) {
  const auth = await authorizeAdminRequest();
  if ("response" in auth) return auth.response;

  const sp = request.nextUrl.searchParams;
  const scope = sp.get("scope") ?? "all";
  const query = sp.get("q")?.trim() || undefined;
  const dateFrom = sp.get("from") || undefined;
  const dateTo = sp.get("to") || undefined;

  const filter: {
    categoryCode?: CategoryCode;
    course?: string;
  } = {};
  let nameParts = ["IA_Submissions"];
  let auditScope: Record<string, string> = { scope };

  if (scope === "category") {
    const code = sp.get("category") as CategoryCode | null;
    const category = code ? CATEGORY_BY_CODE[code] : undefined;
    if (!category) {
      return NextResponse.json({ error: "Unknown submission category." }, { status: 400 });
    }
    filter.categoryCode = category.code;
    nameParts = ["IA_Submissions", category.courseSlug, category.categorySlug];
    auditScope = { scope, category: category.code };
  } else if (scope === "course") {
    const course = sp.get("course");
    if (!course || !CATEGORIES.some((c) => c.course === course)) {
      return NextResponse.json({ error: "Unknown course." }, { status: 400 });
    }
    filter.course = course;
    nameParts = ["IA_Submissions", courseSlugFor(course)];
    auditScope = { scope, course };
  } else if (scope !== "all") {
    return NextResponse.json({ error: "Unsupported download scope." }, { status: 400 });
  }

  const submissions = await listForExport({ ...filter, query, dateFrom, dateTo });

  if (submissions.length === 0) {
    return NextResponse.json(
      { error: "There are no submissions in this selection to download." },
      { status: 404 },
    );
  }

  const filename = `${nameParts.map(safeFileToken).join("_")}_${timestampToken()}.zip`;

  await recordAudit({
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "download_archive",
    entityType: "submission",
    metadata: { ...auditScope, count: submissions.length, filters: { query, dateFrom, dateTo } },
    ipAddress: getClientIp(request.headers),
  });

  return createSubmissionsZipResponse(submissions, filename);
}
