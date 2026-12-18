import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = "navy",
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  hint?: string;
  tone?: "navy" | "gold" | "danger" | "neutral";
}) {
  const toneStyles = {
    navy: "bg-navy-900 text-gold-400",
    gold: "bg-gold-500 text-navy-950",
    danger: "bg-red-100 text-red-600",
    neutral: "bg-navy-100 text-navy-700",
  }[tone];

  return (
    <div className="rounded-xl border border-navy-100 bg-white p-5 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-lift)]">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-navy-500">{label}</p>
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", toneStyles)}>
          <Icon size={17} />
        </span>
      </div>
      <p className="mt-3 font-serif text-3xl font-semibold tracking-tight text-navy-900">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-navy-400">{hint}</p>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">
          {title}
        </h1>
        {description && <p className="mt-1.5 text-sm text-navy-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
