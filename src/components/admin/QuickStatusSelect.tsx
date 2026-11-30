"use client";

import { useState, useTransition } from "react";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import { updateOrderStatusAction } from "@/app/(admin)/admin/orders/actions";
import { toast } from "@/components/ui/Toast";

/** Quick status dropdown used on dashboard / orders tables. */
export function QuickStatusSelect({ orderId, current }: { orderId: string; current: string }) {
  const [value, setValue] = useState(current);
  const [pending, startTransition] = useTransition();

  const change = (status: string) => {
    const prev = value;
    setValue(status);
    startTransition(async () => {
      const res = await updateOrderStatusAction(orderId, status);
      if (!res.ok) {
        setValue(prev);
        toast.error(res.error ?? "خطا در تغییر وضعیت");
      } else {
        toast.success("وضعیت سفارش به‌روزرسانی شد");
      }
    });
  };

  return (
    <select
      value={value}
      onChange={(e) => change(e.target.value)}
      disabled={pending}
      aria-label="تغییر سریع وضعیت سفارش"
      className="h-8 rounded-lg border border-elevated bg-elevated/60 px-2 text-xs text-foreground focus:border-gold focus:outline-none disabled:opacity-50"
    >
      {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}
