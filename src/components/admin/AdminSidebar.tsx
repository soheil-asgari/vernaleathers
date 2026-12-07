"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  FolderTree,
  Boxes,
  Users,
  TicketPercent,
  BarChart3,
  FileSpreadsheet,
  ShieldCheck,
  Settings,
  FileText,
  Newspaper,
  ChevronLeft,
} from "lucide-react";
import { cn } from "@/lib/cn";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "داشبورد", icon: LayoutDashboard },
  { href: "/admin/orders", label: "سفارش‌ها", icon: ShoppingCart },
  { href: "/admin/products", label: "محصولات", icon: Package },
  { href: "/admin/categories", label: "دسته‌بندی‌ها", icon: FolderTree },
  { href: "/admin/inventory", label: "موجودی", icon: Boxes },
  { href: "/admin/customers", label: "مشتریان", icon: Users },
  { href: "/admin/discounts", label: "تخفیف‌ها", icon: TicketPercent },
  { href: "/admin/reports", label: "گزارش‌ها", icon: BarChart3 },
  { href: "/admin/pages", label: "صفحات", icon: FileText },
  { href: "/admin/blog", label: "وبلاگ", icon: Newspaper },
  { href: "/admin/import", label: "ورود اطلاعات از اکسل", icon: FileSpreadsheet },
  { href: "/admin/admins", label: "مدیران", icon: ShieldCheck },
  { href: "/admin/settings", label: "تنظیمات", icon: Settings },
];

export function AdminSidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-l border-elevated bg-surface transition-[width] duration-200 md:flex",
        collapsed ? "w-[68px]" : "w-60"
      )}
    >
      <div className={cn("flex h-16 items-center border-b border-elevated", collapsed ? "justify-center" : "justify-between px-4")}>
        {!collapsed && (
          <Link href="/admin" className="font-display text-xl text-gold">
            ورنا · پنل مدیریت
          </Link>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"}
          className="rounded-lg p-2 text-muted hover:bg-elevated hover:text-gold"
        >
          <ChevronLeft size={18} className={cn("transition-transform", collapsed && "rotate-180")} aria-hidden />
        </button>
      </div>

      <nav aria-label="منوی مدیریت" className="flex-1 space-y-1 overflow-y-auto p-3">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-gold/15 font-bold text-gold"
                  : "text-muted hover:bg-elevated hover:text-foreground",
                collapsed && "justify-center px-0"
              )}
            >
              <Icon size={18} aria-hidden />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
