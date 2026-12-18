"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PortalShell, type ToolGroup } from "@/components/portal/portal-shell";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { CATEGORIES, COURSES } from "@/lib/constants";

const TOOLS: ToolGroup[] = [
  { items: [{ href: "/admin", label: "Overview", exact: true }] },
  ...COURSES.map((course) => ({
    title: course.value,
    items: CATEGORIES.filter((c) => c.course === course.value).map((c) => ({
      href: `/admin/submissions/${c.slug}`,
      label: c.studentCategory === "PfD" ? `${course.short} · Post First Degree` : `${course.short} · Regular`,
    })),
  })),
  {
    title: "Administration",
    items: [
      { href: "/admin/emails", label: "Email delivery" },
      { href: "/admin/settings", label: "Settings" },
    ],
  },
];

export function AdminShell({ email, children }: { email: string; children: React.ReactNode }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await createSupabaseBrowserClient().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <PortalShell
      siteTabs={[
        { href: "/", label: "Student portal", selected: false },
        { href: "/admin", label: "Staff · IA Submissions", selected: true },
      ]}
      tools={TOOLS}
      account={
        <>
          <span className="hidden max-w-[220px] truncate text-navy-100 md:inline" title={email}>
            {email}
          </span>
          <button
            onClick={signOut}
            disabled={signingOut}
            className="rounded px-2.5 py-1.5 font-semibold text-white hover:bg-white/10 disabled:opacity-60"
          >
            {signingOut ? "Logging out…" : "Log out"}
          </button>
        </>
      }
    >
      {children}
    </PortalShell>
  );
}
