"use client";

import { useState, useTransition } from "react";
import {
  createDiscountAction,
  updateDiscountAction,
  toggleDiscountAction,
  deleteDiscountAction,
  type DiscountInput,
} from "@/app/(admin)/admin/discounts/actions";
import { toast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";

export interface DiscountRow {
  id: string;
  code: string;
  type: string;
  value: number;
  minOrder: number | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null; // ISO date
  isActive: boolean;
}

const field =
  "h-10 w-full rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none";
const label = "mb-1 block text-xs text-muted";

/** Full CRUD manager for discount codes. */
export function DiscountsManager({ codes }: { codes: DiscountRow[] }) {
  const [editing, setEditing] = useState<DiscountRow | "new" | null>(null);
  const [pending, startTransition] = useTransition();

  const close = () => setEditing(null);

  const save = (input: DiscountInput, id?: string) => {
    startTransition(async () => {
      const res = id ? await updateDiscountAction(id, input) : await createDiscountAction(input);
      if (!res.ok) toast.error(res.error ?? "خطا در ذخیره کد تخفیف");
      else {
        toast.success(id ? "کد تخفیف به‌روزرسانی شد" : "کد تخفیف ایجاد شد");
        close();
      }
    });
  };

  const toggle = (id: string) => {
    startTransition(async () => {
      const res = await toggleDiscountAction(id);
      if (!res.ok) toast.error(res.error ?? "خطا");
    });
  };

  const remove = (id: string, code: string) => {
    startTransition(async () => {
      const res = await deleteDiscountAction(id);
      if (!res.ok) toast.error(res.error ?? "خطا در حذف");
      else toast.success(`کد ${code} حذف شد`);
    });
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => setEditing("new")}
        className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-background hover:bg-gold-light"
      >
        + کد تخفیف جدید
      </button>

      {codes.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-elevated bg-surface">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-3 text-right font-medium">کد</th>
                <th className="p-3 text-right font-medium">نوع</th>
                <th className="p-3 text-right font-medium">مقدار</th>
                <th className="p-3 text-right font-medium">حداقل سفارش</th>
                <th className="p-3 text-right font-medium">مصرف</th>
                <th className="p-3 text-right font-medium">انقضا</th>
                <th className="p-3 text-right font-medium">وضعیت</th>
                <th className="p-3 text-right font-medium">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => {
                const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
                const exhausted = c.maxUses !== null && c.usedCount >= c.maxUses;
                return (
                  <tr key={c.id} className="border-t border-elevated hover:bg-elevated/30">
                    <td className="p-3 font-bold text-gold" dir="ltr">{c.code}</td>
                    <td className="p-3 text-muted">{c.type === "PERCENT" ? "درصدی" : "مبلغ ثابت"}</td>
                    <td className="p-3 text-foreground">
                      {c.type === "PERCENT" ? `${toFa(c.value)}٪` : formatPrice(c.value)}
                    </td>
                    <td className="p-3 text-muted">{c.minOrder ? formatPrice(c.minOrder) : "—"}</td>
                    <td className="p-3 text-foreground">
                      {toFa(c.usedCount)}
                      {c.maxUses !== null ? ` / ${toFa(c.maxUses)}` : ""}
                    </td>
                    <td className="p-3 text-muted">
                      {c.expiresAt ? toFa(c.expiresAt.slice(0, 10)) : "بدون انقضا"}
                    </td>
                    <td className="p-3">
                      {!c.isActive || expired || exhausted ? (
                        <span className="rounded-full bg-red-500/10 px-2.5 py-1 text-xs text-red-400">غیرفعال</span>
                      ) : (
                        <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400">فعال</span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button onClick={() => setEditing(c)} className="text-xs text-gold hover:underline">
                          ویرایش
                        </button>
                        <button onClick={() => toggle(c.id)} className="text-xs text-muted hover:text-foreground">
                          {c.isActive ? "غیرفعال" : "فعال"}
                        </button>
                        <button onClick={() => remove(c.id, c.code)} className="text-xs text-red-400 hover:underline">
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <DiscountForm
          initial={editing === "new" ? null : editing}
          pending={pending}
          onSave={save}
          onCancel={close}
        />
      )}
    </div>
  );
}

function DiscountForm({
  initial,
  pending,
  onSave,
  onCancel,
}: {
  initial: DiscountRow | null;
  pending: boolean;
  onSave: (input: DiscountInput, id?: string) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const submit = (formData: FormData) => {
    setError(null);
    const type = String(formData.get("type") ?? "PERCENT");
    const input: DiscountInput = {
      code: String(formData.get("code") ?? ""),
      type,
      value: Number(formData.get("value") ?? 0),
      minOrder: Number(formData.get("minOrder") ?? 0) || null,
      maxUses: Number(formData.get("maxUses") ?? 0) || null,
      expiresAt: String(formData.get("expiresAt") ?? "") || null,
      isActive: initial ? initial.isActive : true,
    };
    if (!input.code.trim()) return setError("کد تخفیف را وارد کنید.");
    if (input.value <= 0) return setError("مقدار تخفیف باید مثبت باشد.");
    onSave(input, initial?.id);
  };

  return (
    <form action={submit} className="max-w-lg space-y-4 rounded-xl border border-gold/40 bg-surface p-5">
      <h2 className="text-sm font-bold text-gold">{initial ? `ویرایش ${initial.code}` : "کد تخفیف جدید"}</h2>
      <div>
        <label htmlFor="d-code" className={label}>کد (لاتین، بدون فاصله)</label>
        <input id="d-code" name="code" dir="ltr" defaultValue={initial?.code ?? ""} className={field} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="d-type" className={label}>نوع</label>
          <select id="d-type" name="type" defaultValue={initial?.type ?? "PERCENT"} className={field}>
            <option value="PERCENT">درصدی</option>
            <option value="FIXED">مبلغ ثابت</option>
          </select>
        </div>
        <div>
          <label htmlFor="d-value" className={label}>مقدار</label>
          <input id="d-value" name="value" type="number" min={1} defaultValue={initial?.value ?? ""} className={field} dir="ltr" required />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="d-min" className={label}>حداقل سفارش (تومان)</label>
          <input id="d-min" name="minOrder" type="number" min={0} defaultValue={initial?.minOrder ?? ""} className={field} dir="ltr" />
        </div>
        <div>
          <label htmlFor="d-max" className={label}>سقف استفاده</label>
          <input id="d-max" name="maxUses" type="number" min={1} defaultValue={initial?.maxUses ?? ""} className={field} dir="ltr" />
        </div>
        <div>
          <label htmlFor="d-exp" className={label}>تاریخ انقضا</label>
          <input id="d-exp" name="expiresAt" type="date" defaultValue={initial?.expiresAt?.slice(0, 10) ?? ""} className={field} dir="ltr" />
        </div>
      </div>

      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-lg bg-gold px-6 text-sm font-medium text-background hover:bg-gold-light disabled:opacity-50"
        >
          {pending ? "در حال ذخیره…" : "ذخیره"}
        </button>
        <button type="button" onClick={onCancel} className="h-10 rounded-lg px-4 text-sm text-muted hover:text-foreground">
          لغو
        </button>
      </div>
    </form>
  );
}
