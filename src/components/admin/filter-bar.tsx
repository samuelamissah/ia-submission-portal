import { Search, SlidersHorizontal, X } from "lucide-react";

export function FilterBar({
  action,
  query,
  dateFrom,
  dateTo,
  emailStatus,
  showEmailFilter = false,
}: {
  action: string;
  query?: string;
  dateFrom?: string;
  dateTo?: string;
  emailStatus?: string;
  showEmailFilter?: boolean;
}) {
  const hasFilters = Boolean(query || dateFrom || dateTo || emailStatus);
  return (
    <form
      action={action}
      method="get"
      className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-navy-100 bg-white p-4 shadow-[var(--shadow-card)]"
    >
      <div className="min-w-[220px] flex-1">
        <label
          htmlFor="q"
          className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-navy-400"
        >
          Search
        </label>
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300"
          />
          <input
            id="q"
            name="q"
            defaultValue={query ?? ""}
            placeholder="Name, student ID, reference or email"
            className="h-10 w-full rounded-lg border border-navy-200 bg-white pl-9 pr-3 text-sm text-navy-900 placeholder:text-navy-300 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-400/50"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="from"
          className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-navy-400"
        >
          From
        </label>
        <input
          id="from"
          name="from"
          type="date"
          defaultValue={dateFrom ?? ""}
          className="h-10 rounded-lg border border-navy-200 bg-white px-3 text-sm text-navy-900 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-400/50"
        />
      </div>

      <div>
        <label
          htmlFor="to"
          className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-navy-400"
        >
          To
        </label>
        <input
          id="to"
          name="to"
          type="date"
          defaultValue={dateTo ?? ""}
          className="h-10 rounded-lg border border-navy-200 bg-white px-3 text-sm text-navy-900 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-400/50"
        />
      </div>

      {showEmailFilter && (
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-navy-400"
          >
            Email
          </label>
          <select
            id="email"
            name="email"
            defaultValue={emailStatus ?? ""}
            className="h-10 rounded-lg border border-navy-200 bg-white px-3 text-sm text-navy-900 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-400/50"
          >
            <option value="">All</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      )}

      <button
        type="submit"
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800"
      >
        <SlidersHorizontal size={15} /> Apply
      </button>

      {hasFilters && (
        <a
          href={action}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-navy-200 px-3 text-sm font-medium text-navy-600 transition-colors hover:bg-navy-50"
        >
          <X size={14} /> Clear
        </a>
      )}
    </form>
  );
}
