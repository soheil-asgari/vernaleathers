"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast.error("لطفاً یک ایمیل معتبر وارد کنید.");
      return;
    }
    setLoading(true);
    // TODO: wire to a newsletter server action / route handler.
    await new Promise((r) => setTimeout(r, 600));
    setLoading(false);
    setEmail("");
    toast.success("از عضویت شما در خبرنامه ورنا خوشحالیم!");
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <Input
        type="email"
        dir="ltr"
        placeholder="ایمیل شما"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-label="ایمیل برای خبرنامه"
        className="h-10"
      />
      <Button type="submit" disabled={loading} className="h-10 shrink-0">
        {loading ? "در حال ثبت…" : "عضویت"}
      </Button>
    </form>
  );
}
