"use client";

import { useState, useTransition } from "react";
import { updateStockAction } from "@/app/(admin)/admin/inventory/actions";
import { toast } from "@/components/ui/Toast";
import { toFa } from "@/lib/toFa";

interface Props {
  variantId: string;
  stock: number;
}

const REASONS = [
  "شمارش فیزیکی انبار",
  "ورود کالای جدید",
  "خرابی/مرجوعی",
  "اصلاح خطای ثبت",
];

/** Inline stock editor for the inventory table — asks for a reason on change. */
export function StockEditor({ variantId, stock }: Props) {
  const [value, setValue] = useState(String(stock));
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    const num = Number(value.replace(/\D/g, ""));
    if (Number.isNaN(num)) {
      toast.error("مقدار نامعتبر است");
      setValue(String(stock));
      setEditing(false);
      return;
    }
    startTransition(async () => {
      const res = await updateStockAction(variantId, num, { reason });
      if (!res.ok) {
        toast.error(res.error ?? "خطا در ذخیره موجودی");
        setValue(String(stock));
      } else {
        toast.success("موجودی ذخیره شد");
        setEditing(false);
      }
    });
  };

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        aria-label={`ویرایش موجودی (فعلاً ${toFa(stock)})`}
        className="h-8 w-20 rounded-lg border border-elevated bg-elevated/60 px-2 text-center text-sm text-foreground hover:border-gold focus:border-gold focus:outline-none"
      >
        {toFa(stock)}
      </button>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-1">
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
          if (e.key === "Escape") {
            setValue(String(stock));
            setEditing(false);
          }
        }}
        aria-label="موجودی جدید"
        dir="ltr"
        autoFocus
        className="h-8 w-20 rounded-lg border border-gold bg-elevated/60 px-2 text-center text-sm text-foreground focus:outline-none disabled:opacity-50"
        disabled={pending}
      />
      <select
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        aria-label="دلیل تغییر موجودی"
        className="h-8 max-w-[180px] rounded-lg border border-elevated bg-elevated/60 px-1 text-xs text-foreground focus:border-gold focus:outline-none"
      >
        {REASONS.map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </select>
      <button
        onClick={submit}
        disabled={pending}
        className="h-8 rounded-lg bg-gold px-2 text-xs font-medium text-background disabled:opacity-50"
      >
        ذخیره
      </button>
      <button
        onClick={() => {
          setValue(String(stock));
          setEditing(false);
        }}
        className="h-8 rounded-lg px-2 text-xs text-muted hover:text-foreground"
      >
        لغو
      </button>
    </span>
  );
}
