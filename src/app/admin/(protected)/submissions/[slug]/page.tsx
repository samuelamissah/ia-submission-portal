import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/stat-card";
import { SubmissionsTable } from "@/components/admin/submissions-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { Pagination } from "@/components/admin/pagination";
import { BulkDownload } from "@/components/admin/bulk-download";
import { CATEGORY_BY_SLUG, PAGE_SIZE } from "@/lib/constants";
import { listSubmissions } from "@/lib/queries";

export const dynamic = "force-dynamic";

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function CategorySubmissionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const category = CATEGORY_BY_SLUG[slug];
  if (!category) notFound();

  const sp = await searchParams;
  const query = first(sp.q);
  const dateFrom = first(sp.from);
  const dateTo = first(sp.to);
  const page = Math.max(1, Number(first(sp.page) ?? 1) || 1);
  const showReplaced = first(sp.replaced) === "1";
  const lateOnly = first(sp.late) === "1";

  const { rows, count, totalPages } = await listSubmissions({
    categoryCode: category.code,
    query,
    dateFrom,
    dateTo,
    includeReplaced: showReplaced,
    lateOnly,
    page,
    pageSize: PAGE_SIZE,
  });

  const basePath = `/admin/submissions/${category.slug}`;
  const filters: Record<string, string> = {};
  for (const [k, v] of Object.entries({ q: query, from: dateFrom, to: dateTo })) {
    if (v) filters[k] = v;
  }
  const filtered = Object.keys(filters).length > 0;
  const exportParams = new URLSearchParams({ category: category.code, ...filters });

  return (
    <div>
      <PageHeader
        title={category.course}
        description={
          <>
            {category.studentCategory === "PfD" ? "Post First Degree" : "Regular students"} ·{" "}
            <span className="font-mono text-xs">{category.code}</span> · {count}{" "}
            {filtered ? "matching" : ""} submission{count === 1 ? "" : "s"}
          </>
        }
        actions={
          <>
            <BulkDownload
              params={{ scope: "category", category: category.code, ...filters }}
              label={filtered ? "Download results" : "Download all"}
              variant="primary"
            />
            <a
              href={`/api/admin/export?${exportParams}`}
              className="inline-flex h-9 items-center rounded border border-ink-300 bg-ink-50 px-3 text-sm font-semibold text-ink-900 hover:bg-ink-100"
            >
              Export to Excel
            </a>
          </>
        }
      />

      <FilterBar action={basePath} query={query} dateFrom={dateFrom} dateTo={dateTo} />

      <p className="mb-3 text-[13px] text-ink-600">
        {showReplaced ? (
          <>
            Showing replaced submissions too (greyed out; never downloaded).{" "}
            <a
              href={`${basePath}?${new URLSearchParams(filters)}`}
              className="font-semibold text-navy-900 underline-offset-2 hover:underline"
            >
              Hide replaced
            </a>
          </>
        ) : (
          <>
            Showing each student&apos;s current submission.{" "}
            <a
              href={`${basePath}?${new URLSearchParams({ ...filters, replaced: "1" })}`}
              className="font-semibold text-navy-900 underline-offset-2 hover:underline"
            >
              Show replaced submissions
            </a>
          </>
        )}
      </p>

      <p className="-mt-1 mb-3 text-[13px] text-ink-600">
        {lateOnly ? (
          <>
            <strong className="text-red-800">Showing late submissions only.</strong>{" "}
            <a
              href={`${basePath}?${new URLSearchParams({ ...filters, ...(showReplaced ? { replaced: "1" } : {}) })}`}
              className="font-semibold text-navy-900 underline-offset-2 hover:underline"
            >
              Show all
            </a>
          </>
        ) : (
          <a
            href={`${basePath}?${new URLSearchParams({ ...filters, ...(showReplaced ? { replaced: "1" } : {}), late: "1" })}`}
            className="font-semibold text-navy-900 underline-offset-2 hover:underline"
          >
            Show late submissions only
          </a>
        )}
      </p>

      <SubmissionsTable rows={rows} />

      <Pagination
        basePath={basePath}
        page={page}
        totalPages={totalPages}
        params={{ q: query, from: dateFrom, to: dateTo, replaced: showReplaced ? "1" : undefined, late: lateOnly ? "1" : undefined }}
      />

      {filtered && (
        <p className="mt-4 text-[13px] text-ink-500">
          Downloads and exports include only the filtered results.
        </p>
      )}
    </div>
  );
}
