"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resolvePostLoginRedirect } from "@/lib/redirect";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { sendOtpAction, verifyOtpAction, passwordLoginAction, passwordRegisterAction } from "@/app/(store)/auth/actions";
import { cn } from "@/lib/cn";
import { toFa } from "@/lib/toFa";

type Tab = "otp" | "password";

export function AuthTabs({ nextPath }: { nextPath?: string }) {
  const [tab, setTab] = useState<Tab>("otp");
  const [passwordMode, setPasswordMode] = useState<"login" | "register">("login");

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-2" role="tablist" aria-label="روش ورود">
        {(
          [
            { id: "otp" as Tab, label: "شماره موبایل" },
            { id: "password" as Tab, label: "ایمیل و رمز" },
          ]
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-lg border px-4 py-2 text-sm transition-colors",
              tab === t.id
                ? "border-gold bg-gold/10 text-gold font-bold"
                : "border-elevated text-muted hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "otp" ? <OtpFlow nextPath={nextPath} /> : <PasswordFlow mode={passwordMode} onSwitch={setPasswordMode} nextPath={nextPath} />}
    </div>
  );
}

function OtpFlow({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const sendOtp = async () => {
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("phone", phone);
    const res = await sendOtpAction(fd);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "خطا در ارسال کد");
      return;
    }
    setStep("code");
    setResendIn(120);
    toast.success("کد تأیید ارسال شد");
    const t = setInterval(() => {
      setResendIn((s) => {
        if (s <= 1) clearInterval(t);
        return s - 1;
      });
    }, 1000);
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("phone", phone);
    fd.set("code", code);
    fd.set("name", name);
    const res = await verifyOtpAction(fd);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "کد نامعتبر است");
      return;
    }
    router.push(resolvePostLoginRedirect(res.role, nextPath));
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {step === "phone" && (
        <>
          <Input
            label="شماره موبایل"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
            inputMode="tel"
            dir="ltr"
          />
          <Input
            label="نام و نام خانوادگی (برای ثبت‌نام)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً سارا محمدی"
          />
        </>
      )}

      {step === "code" && (
        <>
          <p className="text-sm text-muted">
            کد ۶ رقمی ارسال‌شده به <span dir="ltr">{phone}</span> را وارد کنید.
          </p>
          <Input
            label="کد تأیید"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="------"
            inputMode="numeric"
            dir="ltr"
            maxLength={6}
          />
          <Input
            label="نام و نام خانوادگی"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="برای ثبت‌نام نام خود را وارد کنید"
          />
          <button
            onClick={sendOtp}
            disabled={resendIn > 0 || busy}
            className="text-xs text-gold hover:text-gold-light disabled:text-muted"
          >
            {resendIn > 0 ? `ارسال مجدد کد تا ${toFa(resendIn)} ثانیه` : "ارسال مجدد کد"}
          </button>
        </>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}

      <Button className="w-full" size="lg" onClick={step === "phone" ? sendOtp : verify} disabled={busy}>
        {busy ? "لطفاً صبر کنید…" : step === "phone" ? "دریافت کد تأیید" : "ورود"}
      </Button>
    </div>
  );
}

function PasswordFlow({ mode, onSwitch, nextPath }: { mode: "login" | "register"; onSwitch: (m: "login" | "register") => void; nextPath?: string }) {
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ identifier: "", password: "", name: "", email: "" });

  const submit = async () => {
    setBusy(true);
    setError(null);
    const fd = new FormData();
    if (mode === "login") {
      fd.set("identifier", form.identifier);
      fd.set("password", form.password);
      const res = await passwordLoginAction(fd);
      setBusy(false);
      if (!res.ok) return setError(res.error ?? "خطا در ورود");
      // Admins with a seeded initial password must change it first.
      if (res.mustChangePassword) {
        router.push("/account/change-password?forced=1");
        router.refresh();
        return;
      }
      setRole(res.role ?? null);
    } else {
      fd.set("name", form.name);
      fd.set("email", form.email);
      fd.set("password", form.password);
      const res = await passwordRegisterAction(fd);
      setBusy(false);
      if (!res.ok) return setError(res.error ?? "خطا در ثبت‌نام");
    }
    router.push(resolvePostLoginRedirect(role, nextPath));
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {mode === "login" ? (
        <Input
          label="ایمیل یا شماره موبایل"
          value={form.identifier}
          onChange={(e) => setForm({ ...form, identifier: e.target.value })}
          dir="ltr"
        />
      ) : (
        <>
          <Input label="نام و نام خانوادگی" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input
            label="ایمیل"
            type="email"
            dir="ltr"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </>
      )}
      <Input
        label="رمز عبور"
        type="password"
        dir="ltr"
        value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })}
      />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <Button className="w-full" size="lg" onClick={submit} disabled={busy}>
        {busy ? "لطفاً صبر کنید…" : mode === "login" ? "ورود" : "ثبت‌نام"}
      </Button>
      <button
        onClick={() => onSwitch(mode === "login" ? "register" : "login")}
        className="w-full text-center text-sm text-muted hover:text-gold"
      >
        {mode === "login" ? "حساب ندارید؟ ثبت‌نام با ایمیل" : "قبلاً ثبت‌نام کرده‌اید؟ ورود"}
      </button>
    </div>
  );
}
