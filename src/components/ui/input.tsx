import * as React from "react";
import { cn } from "@/lib/utils";

const base =
  "w-full rounded border bg-white px-3 text-sm text-ink-900 placeholder:text-ink-400 " +
  "transition-colors duration-150 focus:outline-none focus:border-navy-900 focus:ring-2 focus:ring-navy-900/15 " +
  "disabled:cursor-not-allowed disabled:bg-ink-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        base,
        "h-10 border-ink-300",
        props["aria-invalid"] ? "border-red-500 focus:border-red-600 focus:ring-red-500/20" : "",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(base, "border-ink-300 py-2 min-h-24", className)} {...props} />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      base,
      "h-10 border-ink-300 appearance-none bg-no-repeat pr-10",
      "bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%236f6a5f%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><polyline points=%226 9 12 15 18 9%22/></svg>')]",
      "bg-[right_0.75rem_center]",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

/** Red asterisk marking a required field (hidden from screen readers, which get aria-required). */
export function RequiredMark() {
  return (
    <span className="ml-0.5 text-red-700" aria-hidden>
      *
    </span>
  );
}

export function Label({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label className={cn("mb-1 block text-sm font-semibold text-ink-900", className)} {...props}>
      {children}
      {required && <RequiredMark />}
    </label>
  );
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-red-700">{children}</p>
  );
}

export function FieldHint({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-[13px] text-ink-500">{children}</p>;
}
