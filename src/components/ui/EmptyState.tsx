import { ShoppingBag } from "lucide-react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  /** Optional custom icon; defaults to the shopping-bag glyph. */
  icon?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  action,
  className,
  icon,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gold/30 bg-surface p-12 text-center",
        className
      )}
    >
      {icon ?? <ShoppingBag size={40} className="text-gold-dark" aria-hidden />}
      <h3 className="text-lg font-bold text-foreground">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
