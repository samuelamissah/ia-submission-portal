"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Scale,
  Globe2,
  Users,
  MailWarning,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORIES } from "@/lib/constants";

const iconByCode: Record<string, React.ElementType> = {
  "PIL-REG": Scale,
  "PIL-PFD": Users,
  "ITL-REG": Globe2,
  "ITL-PFD": Users,
};

function resolveIcon(code: string): React.ElementType {
  return iconByCode[code] ?? Scale;
}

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

  const item = (href: string, label: string, Icon: React.ElementType, exact = false) => {
    const active = exact ? pathname === href : pathname.startsWith(href);
    return (
      <Link
        href={href}
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
          active ? "bg-navy-800 text-white" : "text-navy-200 hover:bg-navy-800/60 hover:text-white",
        )}
      >
        <Icon size={17} className={active ? "text-gold-400" : "text-navy-400"} />
        {label}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col bg-navy-900 transition-transform duration-300 lg:static lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}
    >
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-gold-400">
          <ShieldCheck size={19} />
        </span>
        <div className="leading-tight">
          <p className="font-serif text-sm font-semibold text-white">IA Submission Portal</p>
          <p className="text-[11px] text-navy-300">Administration</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {item("/admin", "Dashboard", LayoutDashboard, true)}

        <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-widest text-navy-400">
          Submission categories
        </p>
        {CATEGORIES.map((c) =>
          item(`/admin/submissions/${c.slug}`, c.shortLabel, resolveIcon(c.code)),
        )}

        <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-widest text-navy-400">
          Operations
        </p>
        {item("/admin/emails", "Email delivery", MailWarning)}
        {item("/admin/settings", "Settings", Settings)}
      </nav>

      <div className="border-t border-white/10 px-5 py-4">
        <p className="text-xs text-navy-300">Signed in as</p>
        <p className="truncate text-sm font-medium text-white" title={email}>
          {email}
        </p>
      </div>
    </aside>
  );
}
