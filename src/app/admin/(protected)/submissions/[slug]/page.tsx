import { notFound } from "next/navigation";
import { Download, FileSpreadsheet } from "lucide-react";
import { PageHeader } from "@/components/admin/stat-card";
import { SubmissionsTable } from "@/components/admin/submissions-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { Pagination } from "@/components/admin/pagination";
import { Button } from "@/components/ui/button";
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

  const { rows, count, totalPages } = await listSubmissions({
    categoryCode: category.code,
    query,
    dateFrom,
    dateTo,
    page,
    pageSize: PAGE_SIZE,
  });

  const basePath = `/admin/submissions/${category.slug}`;
  const downloadParams = new URLSearchParams({ scope: "category", category: category.code });
  const exportParams = new URLSearchParams({ category: category.code });
  for (const [k, v] of Object.entries({ q: query, from: dateFrom, to: dateTo })) {
    if (v) {
      downloadParams.set(k, v);
      exportParams.set(k, v);
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={category.label}
        description={`${count} submission${count === 1 ? "" : "s"} in this category.`}
        actions={
          <>
            <a href={`/api/admin/download?${downloadParams.toString()}`}>
              <Button variant="outline" size="sm">
                <Download size={15} /> Download category (ZIP)
              </Button>
            </a>
            <a href={`/api/admin/export?${exportParams.toString()}`}>
              <Button variant="secondary" size="sm">
                <FileSpreadsheet size={15} /> Export to Excel
              </Button>
            </a>
          </>
        }
      />

      <FilterBar
        action={basePath}
        query={query}
        dateFrom={dateFrom}
        dateTo={dateTo}
      />

      <SubmissionsTable rows={rows} />

      <Pagination
        basePath={basePath}
        page={page}
        totalPages={totalPages}
        params={{ q: query, from: dateFrom, to: dateTo }}
      />

      <p className="mt-4 text-xs text-navy-400">
        Showing {rows.length} of {count} record{count === 1 ? "" : "s"} · use the filters above to
        refine. Bulk downloads and exports respect the current filters.
      </p>
    </div>
  );
}
