import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "info" | "success" | "warning" | "error";

const config: Record<Variant, { icon: React.ElementType; wrap: string }> = {
  info: { icon: Info, wrap: "bg-navy-50 border-navy-200 text-navy-800" },
  success: { icon: CheckCircle2, wrap: "bg-emerald-50 border-emerald-200 text-emerald-800" },
  warning: { icon: AlertTriangle, wrap: "bg-amber-50 border-amber-200 text-amber-800" },
  error: { icon: XCircle, wrap: "bg-red-50 border-red-200 text-red-800" },
};

export function Alert({
  variant = "info",
  title,
  children,
  className,
}: {
  variant?: Variant;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { icon: Icon, wrap } = config[variant];
  return (
    <div className={cn("flex gap-3 rounded-lg border p-4 text-sm", wrap, className)} role="alert">
      <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0" size={18} />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="leading-relaxed opacity-90">{children}</div>}
      </div>
    </div>
  );
}
