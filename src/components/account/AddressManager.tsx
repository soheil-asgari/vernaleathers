"use client";

import { useState } from "react";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { toFa } from "@/lib/toFa";
import { IRAN_PROVINCES } from "@/lib/iranRegions";
import {
  addAddressAction,
  updateAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
} from "@/app/(store)/account/addresses/actions";
import { cn } from "@/lib/cn";

interface AddressRecord {
  id: string;
  fullName: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  addressLine: string;
}

const emptyForm = { fullName: "", phone: "", province: "", city: "", postalCode: "", addressLine: "" };

export function AddressManager({ initialAddresses }: { initialAddresses: AddressRecord[] }) {
  const [addresses, setAddresses] = useState(initialAddresses);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (addr: AddressRecord) => {
    setEditingId(addr.id);
    setForm({ ...addr });
    setModalOpen(true);
  };

  const save = async () => {
    setBusy(true);
    const res = editingId
      ? await updateAddressAction(editingId, form)
      : await addAddressAction(form);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "خطا در ذخیره آدرس");
      return;
    }
    toast.success(editingId ? "آدرس ویرایش شد" : "آدرس اضافه شد");
    setModalOpen(false);
    // Refresh list from server via full reload of the segment.
    window.location.reload();
  };

  const remove = async (addr: AddressRecord) => {
    const res = await deleteAddressAction(addr.id);
    if (!res.ok) {
      toast.error(res.error ?? "خطا در حذف");
      return;
    }
    setAddresses((as) => as.filter((a) => a.id !== addr.id));
    toast.success("آدرس حذف شد");
  };

  const setDefault = async (addr: AddressRecord) => {
    const res = await setDefaultAddressAction(addr.id);
    if (!res.ok) {
      toast.error(res.error ?? "خطا");
      return;
    }
    toast.success("آدرس پیش‌فرض به‌روزرسانی شد");
    window.location.reload();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl text-gold-light">آدرس‌ها</h1>
        <Button variant="outline" size="sm" onClick={openNew}>
          <Plus size={16} aria-hidden />
          آدرس جدید
        </Button>
      </div>

      {addresses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gold/30 bg-surface p-6 text-sm text-muted">
          هنوز آدرسی ثبت نکرده‌اید.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr, i) => (
            <li
              key={addr.id}
              className={cn(
                "rounded-xl border bg-surface p-5 text-sm",
                i === 0 ? "border-gold/60" : "border-elevated"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-foreground">{addr.fullName}</p>
                  <p className="mt-1 text-muted" dir="ltr">{addr.phone}</p>
                </div>
                {i === 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-gold/10 px-2 py-1 text-xs text-gold">
                    <Star size={12} aria-hidden />
                    پیش‌فرض
                  </span>
                )}
              </div>
              <p className="mt-3 leading-6 text-foreground/85">
                {addr.province}، {addr.city}، {addr.addressLine} — کد پستی {toFa(addr.postalCode)}
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button onClick={() => openEdit(addr)} className="flex items-center gap-1 text-xs text-muted hover:text-gold" aria-label={`ویرایش آدرس ${addr.fullName}`}>
                  <Pencil size={13} aria-hidden /> ویرایش
                </button>
                <button onClick={() => remove(addr)} className="flex items-center gap-1 text-xs text-muted hover:text-red-400" aria-label={`حذف آدرس ${addr.fullName}`}>
                  <Trash2 size={13} aria-hidden /> حذف
                </button>
                {i !== 0 && (
                  <button onClick={() => setDefault(addr)} className="flex items-center gap-1 text-xs text-muted hover:text-gold" aria-label={`انتخاب به‌عنوان پیش‌فرض`}>
                    <Star size={13} aria-hidden /> پیش‌فرض کن
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "ویرایش آدرس" : "آدرس جدید"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="نام گیرنده" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <Input label="موبایل" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <div className="space-y-1.5">
            <label htmlFor="m-province" className="block text-sm text-foreground/90">استان</label>
            <select
              id="m-province"
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value, city: "" })}
              className="h-10 w-full rounded-lg border border-elevated bg-surface px-3 text-sm focus:border-gold focus:outline-none"
            >
              <option value="">انتخاب استان…</option>
              {Object.keys(IRAN_PROVINCES).map((p) => (
                <option key={p} value={p} className="bg-surface">{p}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="m-city" className="block text-sm text-foreground/90">شهر</label>
            <select
              id="m-city"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              disabled={!form.province}
              className="h-10 w-full rounded-lg border border-elevated bg-surface px-3 text-sm focus:border-gold focus:outline-none disabled:opacity-50"
            >
              <option value="">انتخاب شهر…</option>
              {(IRAN_PROVINCES[form.province] ?? []).map((c) => (
                <option key={c} value={c} className="bg-surface">{c}</option>
              ))}
            </select>
          </div>
          <Input label="کد پستی" dir="ltr" maxLength={10} value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
          <div className="sm:col-span-2">
            <Input label="نشانی کامل" value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setModalOpen(false)}>انصراف</Button>
          <Button onClick={save} disabled={busy}>
            {busy ? "در حال ذخیره…" : "ذخیره"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
