const field =
  "h-10 w-full rounded-md border border-ink-300 bg-white px-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20";
const label = "mb-1 block text-[13px] text-ink-600";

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
      className="mb-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end"
    >
      <div className="col-span-2 sm:min-w-[240px] sm:flex-1">
        <label htmlFor="q" className={label}>
          Search
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query ?? ""}
          placeholder="Name, student ID, reference or email"
          className={field}
        />
      </div>

      <div className="sm:w-40">
        <label htmlFor="from" className={label}>
          From
        </label>
        <input id="from" name="from" type="date" defaultValue={dateFrom ?? ""} className={field} />
      </div>

      <div className="sm:w-40">
        <label htmlFor="to" className={label}>
          To
        </label>
        <input id="to" name="to" type="date" defaultValue={dateTo ?? ""} className={field} />
      </div>

      {showEmailFilter && (
        <div className="col-span-2 sm:w-36">
          <label htmlFor="email" className={label}>
            Email status
          </label>
          <select id="email" name="email" defaultValue={emailStatus ?? ""} className={field}>
            <option value="">All</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      )}

      <div className="col-span-2 flex gap-2">
        <button
          type="submit"
          className="h-10 flex-1 rounded-md bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800 sm:flex-none"
        >
          Filter
        </button>
        {hasFilters && (
          <a
            href={action}
            className="inline-flex h-10 items-center rounded-md px-3 text-sm text-ink-600 hover:bg-ink-100 hover:text-ink-900"
          >
            Clear
          </a>
        )}
      </div>
    </form>
  );
}
