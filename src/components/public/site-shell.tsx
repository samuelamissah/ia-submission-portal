"use client";

import Link from "next/link";
import { PortalFooter, PortalHeader, PortalShell } from "@/components/portal/portal-shell";

const TABS = [{ href: "/", label: "IA Submission", selected: true }];

const account = (
  <Link href="/admin/login" className="rounded px-2.5 py-1.5 font-semibold text-white hover:bg-white/10">
    Staff login
  </Link>
);

/** Student tool pages (e.g. Submit IA): Sakai-style frame with a tool menu. */
export function StudentShell({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell
      siteTabs={TABS}
      tools={[
        {
          items: [
            { href: "/", label: "Home", exact: true },
            { href: "/submit", label: "Submit IA" },
          ],
        },
      ]}
      account={account}
    >
      {children}
    </PortalShell>
  );
}

/** Full-width frame for the public homepage. */
export function HomeShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <PortalHeader siteTabs={TABS} account={account} />
      <main className="flex-1">{children}</main>
      <PortalFooter />
    </div>
  );
}
