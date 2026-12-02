"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { AdminSidebar, ADMIN_NAV } from "./AdminSidebar";
import { AdminTopBar } from "./AdminTopBar";
import { Drawer } from "@/components/ui/Drawer";
import { cn } from "@/lib/cn";

interface Props {
  adminName: string;
  children: React.ReactNode;
}

/**
 * Collapsible sidebar (desktop) + drawer nav (mobile) wrapping the admin area.
 * On mobile the sidebar is hidden, so a hamburger in the top bar opens a drawer
 * with the same ADMIN_NAV links.
 */
export function AdminShell({ adminName, children }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile-only nav button; desktop uses the sidebar toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="باز کردن منوی مدیریت"
          className="absolute right-4 top-[76px] z-30 rounded-lg border border-elevated bg-surface p-2 text-gold md:hidden"
        >
          <Menu size={20} aria-hidden />
        </button>
        <AdminTopBar adminName={adminName} />
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>

      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} title="پنل مدیریت">
        <nav aria-label="منوی مدیریت موبایل" className="flex-1 space-y-1 overflow-y-auto p-3">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-gold/15 font-bold text-gold"
                    : "text-muted hover:bg-elevated hover:text-foreground"
                )}
              >
                <Icon size={18} aria-hidden />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </Drawer>
    </div>
  );
}
