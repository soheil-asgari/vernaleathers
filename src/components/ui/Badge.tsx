import { cn } from "@/lib/cn";

type Variant = "gold" | "outline" | "muted" | "danger";

const variants: Record<Variant, string> = {
  gold: "bg-gold/15 text-gold-light border-gold/40",
  outline: "border-gold/50 text-gold",
  muted: "bg-elevated text-muted border-elevated",
  danger: "bg-red-900/20 text-red-300 border-red-800",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: Variant;
}

export function Badge({ className, variant = "gold", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
