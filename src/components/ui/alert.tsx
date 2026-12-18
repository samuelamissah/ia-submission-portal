import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "info" | "success" | "warning" | "error";

const styles: Record<Variant, string> = {
  info: "border-navy-400 bg-navy-50 text-navy-900",
  success: "border-emerald-600 bg-emerald-50 text-emerald-900",
  warning: "border-amber-500 bg-amber-50 text-amber-900",
  error: "border-red-600 bg-red-50 text-red-900",
};

/** Plain notice with a coloured left rule — no icon chrome. */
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
  return (
    <div
      className={cn("rounded-r-md border-l-[3px] px-4 py-3 text-sm", styles[variant], className)}
      role={variant === "error" || variant === "warning" ? "alert" : "status"}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn("leading-relaxed", title && "mt-0.5")}>{children}</div>}
    </div>
  );
}
