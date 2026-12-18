import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  basePath,
  page,
  totalPages,
  params,
}: {
  basePath: string;
  page: number;
  totalPages: number;
  params: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) search.set(k, v);
    });
    search.set("page", String(p));
    return `${basePath}?${search.toString()}`;
  };

  const pages = pageWindow(page, totalPages);

  return (
    <nav className="mt-4 flex items-center justify-between gap-2" aria-label="Pagination">
      <p className="text-sm text-navy-500">
        Page <span className="font-medium text-navy-800">{page}</span> of {totalPages}
      </p>
      <div className="flex items-center gap-1">
        <PagerLink href={href(Math.max(1, page - 1))} disabled={page <= 1}>
          <ChevronLeft size={15} /> Prev
        </PagerLink>
        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-2 text-sm text-navy-400">
              …
            </span>
          ) : (
            <Link
              key={p}
              href={href(p)}
              className={cn(
                "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors",
                p === page
                  ? "bg-navy-900 text-white"
                  : "border border-navy-200 text-navy-700 hover:bg-navy-50",
              )}
            >
              {p}
            </Link>
          ),
        )}
        <PagerLink href={href(Math.min(totalPages, page + 1))} disabled={page >= totalPages}>
          Next <ChevronRight size={15} />
        </PagerLink>
      </div>
    </nav>
  );
}

function PagerLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-navy-100 px-3 text-sm font-medium text-navy-300">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="inline-flex h-9 items-center gap-1 rounded-lg border border-navy-200 px-3 text-sm font-medium text-navy-700 transition-colors hover:bg-navy-50"
    >
      {children}
    </Link>
  );
}

function pageWindow(page: number, total: number): (number | "…")[] {
  const out: (number | "…")[] = [];
  const add = (n: number | "…") => out.push(n);
  const push = (n: number) => {
    if (!out.includes(n)) add(n);
  };
  push(1);
  if (page > 3) add("…");
  for (let i = Math.max(2, page - 1); i <= Math.min(total - 1, page + 1); i++) push(i);
  if (page < total - 2) add("…");
  if (total > 1) push(total);
  return out;
}
