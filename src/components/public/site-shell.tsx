import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-ink-200 bg-white">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="min-w-0 leading-tight">
          <span className="block font-serif text-[15px] text-ink-900">IA Submissions</span>
          <span className="block truncate text-xs text-ink-500">Faculty of Law</span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1 text-sm">
          <Link href="/submit" className="rounded-md px-2.5 py-1.5 text-ink-700 hover:bg-ink-100 hover:text-ink-900">
            Submit
          </Link>
          <Link
            href="/admin/login"
            className="rounded-md px-2.5 py-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900"
          >
            Staff
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-200">
      <div className="mx-auto max-w-5xl px-4 py-6 text-[13px] text-ink-500 sm:px-6">
        © {new Date().getFullYear()} Faculty of Law · Assignments Office
      </div>
    </footer>
  );
}
