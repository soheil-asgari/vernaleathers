import type { Metadata } from "next";
import Link from "next/link";
import { getAdmin } from "@/lib/admin";
import { AdminShell } from "@/components/admin/AdminShell";

// Admin reads/writes the DB on every request; never prerendered at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "پنل مدیریت | ورنا", template: "%s | ورنا" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();

  if (!admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-center">
        <div className="mx-auto max-w-md rounded-2xl border border-elevated bg-surface p-8">
          <h1 className="font-display text-2xl text-gold-light">دسترسی محدود</h1>
          <p className="mt-3 text-sm text-muted">
            برای مشاهده پنل مدیریت باید با حساب مدیر وارد شوید.
          </p>
          <Link href="/auth/login" className="mt-6 inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-medium text-background hover:bg-gold-light">
            ورود به حساب
          </Link>
        </div>
      </div>
    );
  }

  return <AdminShell adminName={admin.name}>{children}</AdminShell>;
}
