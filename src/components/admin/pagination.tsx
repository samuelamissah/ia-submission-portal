import Link from "next/link";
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

  return (
    <nav className="mt-4 flex items-center justify-between gap-2" aria-label="Pagination">
      <PagerLink href={href(page - 1)} disabled={page <= 1}>
        ← Previous
      </PagerLink>

      <div className="flex items-center gap-1">
        <span className="text-sm text-ink-600 sm:hidden">
          {page} / {totalPages}
        </span>
        <div className="hidden items-center gap-1 sm:flex">
          {pageWindow(page, totalPages).map((p, i) =>
            p === "…" ? (
              <span key={`gap-${i}`} className="px-1.5 text-sm text-ink-400">
                …
              </span>
            ) : (
              <Link
                key={p}
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm tabular-nums",
                  p === page ? "bg-navy-900 text-white" : "text-ink-700 hover:bg-ink-100",
                )}
              >
                {p}
              </Link>
            ),
          )}
        </div>
      </div>

      <PagerLink href={href(page + 1)} disabled={page >= totalPages}>
        Next →
      </PagerLink>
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
  const cls = "inline-flex h-8 items-center rounded-md px-2.5 text-sm";
  if (disabled) return <span className={cn(cls, "text-ink-300")}>{children}</span>;
  return (
    <Link href={href} className={cn(cls, "text-ink-700 hover:bg-ink-100")}>
      {children}
    </Link>
  );
}

function pageWindow(page: number, total: number): (number | "…")[] {
  const out: (number | "…")[] = [];
  const push = (n: number) => {
    if (!out.includes(n)) out.push(n);
  };
  push(1);
  if (page > 3) out.push("…");
  for (let i = Math.max(2, page - 1); i <= Math.min(total - 1, page + 1); i++) push(i);
  if (page < total - 2) out.push("…");
  if (total > 1) push(total);
  return out;
}
