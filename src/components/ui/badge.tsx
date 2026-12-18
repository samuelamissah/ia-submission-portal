import * as React from "react";
import { cn } from "@/lib/utils";

type Tone = "navy" | "success" | "warning" | "danger" | "neutral";

const tones: Record<Tone, string> = {
  navy: "bg-navy-50 text-navy-800",
  success: "bg-emerald-50 text-emerald-800",
  warning: "bg-amber-50 text-amber-800",
  danger: "bg-red-50 text-red-800",
  neutral: "bg-ink-100 text-ink-700",
};

const dots: Record<Tone, string> = {
  navy: "bg-navy-500",
  success: "bg-emerald-600",
  warning: "bg-amber-500",
  danger: "bg-red-600",
  neutral: "bg-ink-400",
};

export function Badge({
  tone = "neutral",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-medium",
        tones[tone],
        className,
      )}
      {...props}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} />
      {children}
    </span>
  );
}
