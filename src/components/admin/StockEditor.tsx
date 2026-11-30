"use client";

import { useState, useTransition } from "react";
import { updateStockAction } from "@/app/(admin)/admin/inventory/actions";
import { toast } from "@/components/ui/Toast";
import { toFa } from "@/lib/toFa";

interface Props {
  variantId: string;
  stock: number;
}

/** Inline stock number editor for the inventory table. */
export function StockEditor({ variantId, stock }: Props) {
  const [value, setValue] = useState(String(stock));
  const [pending, startTransition] = useTransition();

  const save = () => {
    const num = Number(value.replace(/\D/g, ""));
    if (Number.isNaN(num)) {
      toast.error("مقدار نامعتبر است");
      setValue(String(stock));
      return;
    }
    startTransition(async () => {
      const res = await updateStockAction(variantId, num);
      if (!res.ok) {
        toast.error(res.error ?? "خطا در ذخیره موجودی");
        setValue(String(stock));
      } else {
        toast.success("موجودی ذخیره شد");
      }
    });
  };

  return (
    <span className="inline-flex items-center gap-1">
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
        aria-label="موجودی"
        dir="ltr"
        className="h-8 w-20 rounded-lg border border-elevated bg-elevated/60 px-2 text-center text-sm text-foreground focus:border-gold focus:outline-none disabled:opacity-50"
        disabled={pending}
      />
      <span className="sr-only">{toFa(stock)} عدد فعلی</span>
    </span>
  );
}
