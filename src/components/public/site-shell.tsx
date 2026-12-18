import Link from "next/link";
import { GraduationCap, ShieldCheck, Lock } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-navy-100 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
            <GraduationCap size={20} />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-serif text-[15px] font-semibold text-navy-900">
              IA Submission Portal
            </span>
            <span className="text-[11px] tracking-wide text-navy-400">
              Faculty of Law · Assignments Office
            </span>
          </span>
        </Link>
        <nav className="flex items-center gap-1.5">
          <Link
            href="/submit"
            className="hidden rounded-lg px-3.5 py-2 text-sm font-medium text-navy-700 transition-colors hover:bg-navy-50 sm:block"
          >
            Submit IA
          </Link>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-200 px-3.5 py-2 text-sm font-medium text-navy-800 transition-colors hover:border-navy-300 hover:bg-navy-50"
          >
            <Lock size={14} />
            Staff login
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-navy-100 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-navy-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>© {new Date().getFullYear()} Faculty of Law · IA Submission Management Portal</p>
        <p className="flex items-center gap-1.5">
          <ShieldCheck size={15} className="text-gold-500" />
          Staff access only
        </p>
      </div>
    </footer>
  );
}
