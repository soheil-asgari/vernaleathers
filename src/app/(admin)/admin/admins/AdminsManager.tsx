"use client";

import { useState, useTransition } from "react";
import {
  createAdminAction,
  resetAdminPasswordAction,
  demoteAdminAction,
} from "@/app/(admin)/admin/admins/actions";
import { toast } from "@/components/ui/Toast";

export interface AdminRow {
  id: string;
  name: string;
  phone: string;
  joined: string;
}

const field =
  "h-10 w-full rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none";
const label = "mb-1 block text-xs text-muted";

export function AdminsManager({
  admins,
  currentAdminId,
}: {
  admins: AdminRow[];
  currentAdminId: string;
}) {
  const [pending, startTransition] = useTransition();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState<AdminRow | null>(null);

  const add = (formData: FormData) => {
    setError(null);
    startTransition(async () => {
      const res = await createAdminAction(
        String(formData.get("name") ?? ""),
        String(formData.get("phone") ?? ""),
        String(formData.get("password") ?? "")
      );
      if (!res.ok) setError(res.error ?? "خطا در ایجاد مدیر");
      else {
        toast.success("مدیر جدید ایجاد شد (با اولین ورود باید رمز را تغییر دهد)");
        setAdding(false);
      }
    });
  };

  const reset = (admin: AdminRow, formData: FormData) => {
    setError(null);
    startTransition(async () => {
      const res = await resetAdminPasswordAction(admin.id, String(formData.get("password") ?? ""));
      if (!res.ok) setError(res.error ?? "خطا در تغییر رمز");
      else {
        toast.success("رمز عبور تغییر کرد");
        setResetting(null);
      }
    });
  };

  const demote = (admin: AdminRow) => {
    startTransition(async () => {
      const res = await demoteAdminAction(admin.id);
      if (!res.ok) toast.error(res.error ?? "خطا");
      else toast.success("نقش مدیر حذف شد");
    });
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => setAdding((v) => !v)}
        className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-background hover:bg-gold-light"
      >
        + افزودن مدیر
      </button>

      {adding && (
        <form action={add} className="max-w-md space-y-3 rounded-xl border border-gold/40 bg-surface p-5">
          <h3 className="text-sm font-bold text-gold">مدیر جدید</h3>
          <div>
            <label htmlFor="a-name" className={label}>نام</label>
            <input id="a-name" name="name" className={field} required />
          </div>
          <div>
            <label htmlFor="a-phone" className={label}>موبایل</label>
            <input id="a-phone" name="phone" dir="ltr" placeholder="09xxxxxxxxx" className={field} required />
          </div>
          <div>
            <label htmlFor="a-pass" className={label}>رمز عبور اولیه (حداقل ۸ کاراکتر)</label>
            <input id="a-pass" name="password" type="password" dir="ltr" minLength={8} className={field} required />
          </div>
          {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-lg bg-gold px-6 text-sm font-medium text-background disabled:opacity-50"
          >
            ایجاد مدیر
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-elevated bg-surface">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-xs text-muted">
              <th className="p-3 text-right font-medium">نام</th>
              <th className="p-3 text-right font-medium">موبایل</th>
              <th className="p-3 text-right font-medium">عضویت</th>
              <th className="p-3 text-right font-medium">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id} className="border-t border-elevated">
                <td className="p-3 text-foreground">
                  {a.name}
                  {a.id === currentAdminId && <span className="mr-2 text-xs text-gold">(شما)</span>}
                </td>
                <td className="p-3 text-muted" dir="ltr">{a.phone}</td>
                <td className="p-3 text-muted">{a.joined}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <button onClick={() => { setError(null); setResetting(a); }} className="text-xs text-gold hover:underline">
                      تغییر رمز
                    </button>
                    {a.id !== currentAdminId && (
                      <button onClick={() => demote(a)} disabled={pending} className="text-xs text-red-400 hover:underline disabled:opacity-40">
                        حذف نقش مدیر
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {resetting && (
        <form
          action={(fd) => reset(resetting, fd)}
          className="max-w-md space-y-3 rounded-xl border border-gold/40 bg-surface p-5"
        >
          <h3 className="text-sm font-bold text-gold">تغییر رمز {resetting.name}</h3>
          <input name="password" type="password" dir="ltr" minLength={8} placeholder="رمز جدید" className={field} required />
          {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className="h-10 rounded-lg bg-gold px-6 text-sm font-medium text-background disabled:opacity-50">
              ذخیره
            </button>
            <button type="button" onClick={() => setResetting(null)} className="h-10 rounded-lg px-4 text-sm text-muted hover:text-foreground">
              لغو
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
