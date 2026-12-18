import { CATEGORIES, CATEGORY_BY_CODE, type CategoryCode } from "./constants";

/**
 * Parses the bulk-download query string shared by the ZIP route and the
 * folder-download manifest route:
 *
 *   ?scope=all
 *   ?scope=course&course=Public International Law
 *   ?scope=category&category=PIL-REG
 *
 * plus optional filters q, from, to.
 */
export type DownloadScope =
  | {
      ok: true;
      filter: { categoryCode?: CategoryCode; course?: string };
      query?: string;
      dateFrom?: string;
      dateTo?: string;
      /** Name parts for the archive / folder, e.g. ["IA_Submissions", "Public_International_Law"]. */
      nameParts: string[];
      audit: Record<string, string>;
    }
  | { ok: false; error: string };

export function parseDownloadScope(sp: URLSearchParams): DownloadScope {
  const scope = sp.get("scope") ?? "all";
  const query = sp.get("q")?.trim() || undefined;
  const dateFrom = sp.get("from") || undefined;
  const dateTo = sp.get("to") || undefined;

  if (scope === "category") {
    const code = sp.get("category") as CategoryCode | null;
    const category = code ? CATEGORY_BY_CODE[code] : undefined;
    if (!category) return { ok: false, error: "Unknown submission category." };
    return {
      ok: true,
      filter: { categoryCode: category.code },
      query,
      dateFrom,
      dateTo,
      nameParts: ["IA_Submissions", category.courseSlug, category.categorySlug],
      audit: { scope, category: category.code },
    };
  }

  if (scope === "course") {
    const course = sp.get("course");
    const def = CATEGORIES.find((c) => c.course === course);
    if (!course || !def) return { ok: false, error: "Unknown course." };
    return {
      ok: true,
      filter: { course },
      query,
      dateFrom,
      dateTo,
      nameParts: ["IA_Submissions", def.courseSlug],
      audit: { scope, course },
    };
  }

  if (scope !== "all") return { ok: false, error: "Unsupported download scope." };

  return {
    ok: true,
    filter: {},
    query,
    dateFrom,
    dateTo,
    nameParts: ["IA_Submissions"],
    audit: { scope },
  };
}
