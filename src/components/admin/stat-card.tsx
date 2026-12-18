import { cn } from "@/lib/utils";

/** A row of figures inside one bordered panel, divided by hairlines. */
export function StatGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-ink-200 bg-ink-200 sm:grid-cols-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  tone = "neutral",
  href,
}: {
  label: string;
  value: number | string;
  tone?: "neutral" | "danger";
  href?: string;
}) {
  const body = (
    <>
      <p className="text-[13px] text-ink-500">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl font-semibold tabular-nums",
          tone === "danger" && Number(value) > 0 ? "text-red-700" : "text-ink-900",
        )}
      >
        {value}
      </p>
    </>
  );
  return href ? (
    <a href={href} className="block bg-white px-4 py-3.5 hover:bg-ink-50">
      {body}
    </a>
  ) : (
    <div className="bg-white px-4 py-3.5">{body}</div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="font-serif text-2xl text-ink-900 sm:text-[28px] sm:leading-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-start gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-[15px] font-semibold text-ink-900">{children}</h2>
      {aside && <div className="text-xs text-ink-500">{aside}</div>}
    </div>
  );
}
