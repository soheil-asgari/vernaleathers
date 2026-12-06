import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import { signOutAction, signOutEverywhereAction } from "@/app/(store)/auth/actions";

export const metadata: Metadata = {
  title: "حساب کاربری",
  robots: { index: false, follow: true },
};

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const links = [
    { href: "/account", label: "پروفایل" },
    { href: "/account/addresses", label: "آدرس‌ها" },
    { href: "/account/orders", label: "سفارش‌ها" },
    { href: "/wishlist", label: "علاقه‌مندی‌ها" },
  ];

  return (
    <div className="container-site py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-elevated bg-surface p-5">
        <div>
          <p className="font-display text-xl text-gold-light">{user.name}</p>
          <p className="mt-1 text-sm text-muted" dir="ltr">{user.phone}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={signOutAction}>
            <button
              type="submit"
              className="rounded-lg border border-elevated px-4 py-2 text-sm text-muted transition-colors hover:border-gold hover:text-gold"
            >
              خروج از حساب
            </button>
          </form>
          <form action={signOutEverywhereAction}>
            <button
              type="submit"
              className="rounded-lg border border-amber-500/60 px-4 py-2 text-sm text-amber-500 transition-colors hover:bg-amber-500/10"
            >
              خروج از همه دستگاه‌ها
            </button>
          </form>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        <nav aria-label="منوی حساب کاربری">
          <ul className="flex gap-2 overflow-x-auto lg:flex-col">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="block whitespace-nowrap rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-gold"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
