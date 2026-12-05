"use client";

import { useEffect, useRef } from "react";
import { toEnDigits } from "@/lib/text";
import { toFa } from "@/lib/toFa";
import { cn } from "@/lib/cn";

const SEPARATOR = "٬";

/** Digits only (Persian/Arabic digits normalized), no leading zeros. */
function onlyDigits(raw: string): string {
  return toEnDigits(raw)
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "");
}

/** Group digits in threes: 1250000 -> "۱٬۲۵۰٬۰۰۰". */
export function groupDigits(raw: string): string {
  return toFa(onlyDigits(raw).replace(/\B(?=(\d{3})+(?!\d))/g, SEPARATOR));
}

/** Character index in `grouped` at which the n-th digit starts. */
function caretIndex(grouped: string, digitCount: number): number {
  let seen = 0;
  for (let i = 0; i < grouped.length; i++) {
    if (/\d/.test(grouped[i])) {
      if (seen === digitCount) return i;
      seen++;
    }
  }
  return grouped.length;
}

export interface MoneyInputProps {
  id?: string;
  label?: string;
  /** Toman amount; null/undefined renders an empty field. */
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  className?: string;
}

/**
 * Toman amount field that shows thousands separators while typing
 * ("۱٬۲۵۰٬۰۰۰"). The numeric value is emitted unchanged.
 */
export function MoneyInput({ id, label, value, onChange, required, disabled, error, className }: MoneyInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);

  const display = value == null ? "" : groupDigits(String(value));

  // Restore the caret next to the digit the user was typing at, since
  // re-formatting the value moves it to the end.
  useEffect(() => {
    if (pendingCaret.current === null || !ref.current) return;
    ref.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  }, [display]);

  const input = (
    <input
      ref={ref}
      id={id}
      type="text"
      inputMode="numeric"
      dir="ltr"
      required={required}
      disabled={disabled}
      value={display}
      placeholder={groupDigits("1250000")}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(e) => {
        const el = e.currentTarget;
        const digitsBefore = onlyDigits(el.value.slice(0, el.selectionStart ?? 0)).length;
        const digits = onlyDigits(el.value);
        pendingCaret.current = caretIndex(groupDigits(digits), digitsBefore);
        onChange(digits ? parseInt(digits, 10) : null);
      }}
      className={cn(
        "h-10 w-full rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground placeholder:text-muted focus:border-gold focus:outline-none disabled:opacity-50",
        error && "border-red-800",
        className
      )}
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
