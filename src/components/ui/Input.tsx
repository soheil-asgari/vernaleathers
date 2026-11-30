import { cn } from "@/lib/cn";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ className, label, error, id, ...props }: InputProps) {
  const input = (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className={cn(
        "h-10 w-full rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground placeholder:text-muted focus:border-gold focus:outline-none disabled:opacity-50",
        error && "border-red-800",
        className
      )}
      {...props}
    />
  );
  if (!label) return input;
  const inputId = id ?? label;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm text-foreground/90">
        {label}
      </label>
      {input}
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
