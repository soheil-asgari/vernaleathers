"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, User, LogOut, ExternalLink } from "lucide-react";
import { signOutAction } from "@/app/(store)/auth/actions";

interface Props {
  adminName: string;
}

/** Top bar: product search (opens storefront search) + admin user menu. */
export function AdminTopBar({ adminName }: Props) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState("");

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim()) router.push(`/admin/products?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-elevated bg-background/90 px-4 backdrop-blur md:px-6">
      <form onSubmit={submitSearch} role="search" className="relative w-full max-w-sm">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="جستجوی محصول…"
          aria-label="جستجوی محصول در پنل مدیریت"
          className="h-10 w-full rounded-lg border border-elevated bg-surface pr-3 pl-9 text-sm text-foreground placeholder:text-muted focus:border-gold focus:outline-none"
        />
      </form>

      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-elevated"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold/15 text-gold" aria-hidden>
            <User size={16} />
          </span>
          <span className="hidden sm:inline">{adminName}</span>
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute left-0 top-full z-40 mt-2 w-44 rounded-xl border border-elevated bg-surface p-2 shadow-xl"
          >
            <Link
              href="/"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-elevated"
            >
              <ExternalLink size={14} aria-hidden /> مشاهده فروشگاه
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-elevated"
              >
                <LogOut size={14} aria-hidden /> خروج از حساب
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
