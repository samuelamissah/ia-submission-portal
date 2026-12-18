import * as React from "react";
import { cn } from "@/lib/utils";

type Tone = "navy" | "gold" | "success" | "warning" | "danger" | "neutral";

const tones: Record<Tone, string> = {
  navy: "bg-navy-100 text-navy-800 border-navy-200",
  gold: "bg-gold-50 text-gold-800 border-gold-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  danger: "bg-red-50 text-red-700 border-red-200",
  neutral: "bg-cream-100 text-navy-600 border-cream-200",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
