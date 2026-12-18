import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminRequest } from "@/lib/api-auth";
import { listForExport } from "@/lib/queries";
import { buildSubmissionsWorkbook } from "@/lib/excel";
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
 * Export submission records to an Excel workbook.
 *
 *   ?category=PIL-REG | ?course=Public International Law | (no filter = all)
 *   Optional: q, from, to
 */
export async function GET(request: NextRequest) {
  const auth = await authorizeAdminRequest();
  if ("response" in auth) return auth.response;

  const sp = request.nextUrl.searchParams;
  const query = sp.get("q")?.trim() || undefined;
  const dateFrom = sp.get("from") || undefined;
  const dateTo = sp.get("to") || undefined;
  const categoryParam = sp.get("category") as CategoryCode | null;
  const courseParam = sp.get("course");

  const filter: { categoryCode?: CategoryCode; course?: string } = {};
  let nameParts = ["IA_Submissions"];
  const auditScope: Record<string, string> = {};

  if (categoryParam) {
    const category = CATEGORY_BY_CODE[categoryParam];
    if (!category) {
      return NextResponse.json({ error: "Unknown submission category." }, { status: 400 });
    }
    filter.categoryCode = category.code;
    nameParts = ["IA_Submissions", category.courseSlug, category.categorySlug];
    auditScope.category = category.code;
  } else if (courseParam) {
    if (!CATEGORIES.some((c) => c.course === courseParam)) {
      return NextResponse.json({ error: "Unknown course." }, { status: 400 });
    }
    filter.course = courseParam;
    nameParts = ["IA_Submissions", courseSlugFor(courseParam)];
    auditScope.course = courseParam;
  }

  const submissions = await listForExport({ ...filter, query, dateFrom, dateTo });
  const workbook = await buildSubmissionsWorkbook(submissions);
  const filename = `${nameParts.map(safeFileToken).join("_")}_${timestampToken()}.xlsx`;

  await recordAudit({
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "export_submissions",
    entityType: "submission",
    metadata: { ...auditScope, count: submissions.length, filters: { query, dateFrom, dateTo } },
    ipAddress: getClientIp(request.headers),
  });

  return new Response(new Uint8Array(workbook), {
    headers: {
      "content-type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${filename}"`,
      "content-length": String(workbook.byteLength),
      "cache-control": "no-store",
    },
  });
}
