"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { changePasswordAction } from "@/app/(store)/auth/actions";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.newPassword !== form.confirm) {
      setError("تکرار رمز عبور با رمز جدید یکسان نیست");
      return;
    }
    setBusy(true);
    const fd = new FormData();
    fd.set("currentPassword", form.currentPassword);
    fd.set("newPassword", form.newPassword);
    const res = await changePasswordAction(fd);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "خطا در تغییر رمز عبور");
      return;
    }
    toast.show("رمز عبور با موفقیت تغییر کرد", "success");
    router.push(forced ? "/admin" : "/account");
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Input
        label="رمز عبور فعلی"
        type="password"
        value={form.currentPassword}
        onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
        required
        autoComplete="current-password"
      />
      <Input
        label="رمز عبور جدید (حداقل ۸ کاراکتر)"
        type="password"
        value={form.newPassword}
        onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
        required
        minLength={8}
        autoComplete="new-password"
      />
      <Input
        label="تکرار رمز عبور جدید"
        type="password"
        value={form.confirm}
        onChange={(e) => setForm({ ...form, confirm: e.target.value })}
        required
        minLength={8}
        autoComplete="new-password"
      />
      {error && (
        <p className="text-sm text-red-400" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>
        {busy ? "در حال ذخیره..." : "تغییر رمز عبور"}
      </Button>
    </form>
  );
}
