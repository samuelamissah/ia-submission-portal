"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Page frame modelled on the UG Sakai portal:
 *  - UG-blue header with the University crest, portal name and account links,
 *  - a row of site tabs (selected tab in UG gold),
 *  - a white tool menu on the left (active tool marked with a gold edge),
 *  - the tool's content on the right.
 *
 * On desktop the header and tool menu are fixed; only the content area
 * scrolls. On small screens the page scrolls normally and the tool menu folds
 * behind a "Tools" toggle.
 */

export interface ToolLink {
  href: string;
  label: string;
  /** Match only this exact path (default: prefix match). */
  exact?: boolean;
}
export interface ToolGroup {
  title?: string;
  items: ToolLink[];
}
export interface SiteTab {
  href: string;
  label: string;
  selected: boolean;
}

export function PortalHeader({
  homeHref = "/",
  siteTabs,
  account,
}: {
  homeHref?: string;
  siteTabs: SiteTab[];
  account: React.ReactNode;
}) {
  return (
    <div className="shrink-0">
      <header className="bg-navy-900 text-white">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href={homeHref} className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Image
              src="/ug-logo-white.png"
              alt="University of Ghana"
              width={1305}
              height={378}
              priority
              className="h-9 w-auto shrink-0 sm:h-11"
            />
            <span className="hidden h-10 w-px bg-white/30 sm:block" aria-hidden />
            <span className="hidden min-w-0 leading-tight sm:block">
              <span className="block truncate text-[15px] font-bold">Faculty of Law</span>
              <span className="block truncate text-xs text-navy-200">IA Submission Portal</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1 text-[13px]">{account}</div>
        </div>
        <nav aria-label="Sites" className="flex gap-1 overflow-x-auto px-4 sm:px-6">
          {siteTabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={t.selected ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-t px-3.5 py-2 text-[13px] font-semibold",
                t.selected
                  ? "bg-gold-400 text-navy-900 hover:bg-gold-200"
                  : "text-white hover:bg-white/10",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="h-1 bg-gold-400" aria-hidden />
    </div>
  );
}

export function PortalFooter() {
  return (
    <footer className="border-t border-ink-200 bg-ink-50 px-4 py-4 text-xs text-ink-500 sm:px-6">
      © {new Date().getFullYear()} University of Ghana · Faculty of Law · IA Submission Portal
    </footer>
  );
}

export function PortalShell({
  siteTabs,
  tools,
  account,
  children,
}: {
  siteTabs: SiteTab[];
  tools: ToolGroup[];
  account: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);

  const isActive = (t: ToolLink) =>
    t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`);
  const current = tools.flatMap((g) => g.items).find(isActive);

  return (
    <div className="relative flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
      <PortalHeader siteTabs={siteTabs} account={account} />

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        {/* Tool menu: fixed column on desktop (never scrolls with the page). */}
        <aside className="border-b border-ink-200 bg-white lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-ink-900 lg:hidden"
          >
            <span>
              <span className="mr-2 text-[13px] font-normal text-ink-500">Tools</span>
              {current?.label ?? "Menu"}
            </span>
            <ChevronDown size={18} className={cn("transition-transform", menuOpen && "rotate-180")} />
          </button>
          <nav
            aria-label="Tools"
            className={cn("pb-3 lg:block lg:pt-3", menuOpen ? "block" : "hidden")}
          >
            {tools.map((group, i) => (
              <div key={group.title ?? i} className={cn(i > 0 && "mt-3")}>
                {group.title && (
                  <p className="px-4 pb-1 pt-2 text-xs font-semibold text-ink-500">{group.title}</p>
                )}
                {group.items.map((t) => {
                  const active = isActive(t);
                  return (
                    <Link
                      key={t.href}
                      href={t.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "block border-l-4 py-2 pl-3 pr-4 text-sm",
                        active
                          ? "border-gold-400 bg-ink-100 font-semibold text-navy-900"
                          : "border-transparent text-ink-900 hover:bg-ink-50 hover:text-navy-900",
                      )}
                    >
                      {t.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        {/* Content: the only part that scrolls on desktop. */}
        <div className="relative flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
          <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            <div className="mx-auto max-w-6xl">{children}</div>
          </main>
          <PortalFooter />
        </div>
      </div>
    </div>
  );
}

/** Sakai-style tool title: plain heading over a separator, with actions on the right. */
export function ToolTitle({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 border-b border-ink-200 pb-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight text-ink-900">{title}</h1>
          {description && <p className="mt-1 text-sm text-ink-600">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-start gap-2">{actions}</div>}
      </div>
    </div>
  );
}
