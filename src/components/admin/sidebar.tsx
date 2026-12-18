"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { COURSES, CATEGORIES } from "@/lib/constants";

export function AdminSidebar({
  email,
  open,
  onNavigate,
}: {
  email: string;
  open: boolean;
  onNavigate: () => void;
}) {
  const pathname = usePathname();

  const item = (href: string, label: string, exact = false) => {
    const active = exact ? pathname === href : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "block border-l-2 py-1.5 pl-3 pr-2 text-sm transition-colors",
          active
            ? "border-white font-medium text-white"
            : "border-transparent text-navy-200 hover:border-navy-400 hover:text-white",
        )}
      >
        {label}
      </Link>
    );
  };

  const group = (title: string) => (
    <p className="mb-1 mt-6 px-3 text-xs font-medium text-navy-400">{title}</p>
  );

  return (
    <aside
      className={cn(
        // Mobile: off-canvas drawer. Desktop: pinned to the viewport so it never
        // scrolls with the page; only its own list scrolls if it ever overflows.
        "fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col bg-navy-950 transition-transform duration-200",
        "lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}
    >
      <div className="border-b border-white/10 px-5 py-4">
        <p className="font-serif text-[15px] text-white">IA Submissions</p>
        <p className="text-xs text-navy-300">Faculty of Law · Staff</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Admin">
        {item("/admin", "Overview", true)}

        {COURSES.map((course) => (
          <div key={course.value}>
            {group(course.value)}
            {CATEGORIES.filter((c) => c.course === course.value).map((c) =>
              item(
                `/admin/submissions/${c.slug}`,
                c.studentCategory === "PfD" ? "Post First Degree" : "Regular",
              ),
            )}
          </div>
        ))}

        {group("Administration")}
        {item("/admin/emails", "Email delivery")}
        {item("/admin/settings", "Settings")}
      </nav>

      <div className="border-t border-white/10 px-5 py-3">
        <p className="truncate text-xs text-navy-300" title={email}>
          {email}
        </p>
      </div>
    </aside>
  );
}
