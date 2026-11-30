import { cn } from "@/lib/cn";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {}

export function Select({ className, children, ...props }: SelectProps) {
  return (
    <select
      className={cn(
        "h-10 w-full rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}
