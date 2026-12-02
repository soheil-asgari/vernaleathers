"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, Search, ShoppingBag, User, ChevronDown } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { MiniCart } from "@/components/cart/MiniCart";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { cn } from "@/lib/cn";

export interface NavCategoryGroup {
  name: string;
  slug: string;
  children: { name: string; slug: string }[];
}

/** Parent categories with a dedicated landing route (fall back to /category/<slug>). */
const GROUP_ROUTES: Record<string, string> = {
  "mens-bags": "/men",
  "womens-bags": "/women",
};

function groupHref(slug: string): string {
  return GROUP_ROUTES[slug] ?? `/category/${slug}`;
}

export function Header({
  categoryGroups,
  signedIn,
  userName,
  announcements = [],
}: {
  categoryGroups: NavCategoryGroup[];
  signedIn: boolean;
  userName?: string | null;
  /** Rotating announcement messages (shown on the homepage only). */
  announcements?: string[];
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [openMega, setOpenMega] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathname = usePathname();

  // Homepage: transparent header over the full-viewport hero.
  const isHome = pathname === "/";
  const overlay = isHome && !scrolled && !mobileOpen;
  const showAnnouncements = isHome && announcements.length > 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setOpenMega(null);
  }, [pathname]);

  // Cart count: guests read localStorage; signed-in users fetch /api/cart.
  useEffect(() => {
    const readLocal = () => {
      try {
        const items = JSON.parse(localStorage.getItem("cart") ?? "[]");
        setCartCount(items.reduce((s: number, i: { quantity: number }) => s + (i.quantity ?? 1), 0));
      } catch {
        setCartCount(0);
      }
    };
    if (!signedIn) {
      readLocal();
      window.addEventListener("cart:changed", readLocal);
      window.addEventListener("storage", readLocal);
      return () => {
        window.removeEventListener("cart:changed", readLocal);
        window.removeEventListener("storage", readLocal);
      };
    }
    let alive = true;
    fetch("/api/cart")
      .then((r) => r.json())
      .then((d) => {
        if (alive && Array.isArray(d.lines)) {
          setCartCount(d.lines.reduce((s: number, i: { quantity: number }) => s + (i.quantity ?? 1), 0));
        }
      })
      .catch(() => {});
    const handler = () => {
      fetch("/api/cart")
        .then((r) => r.json())
        .then((d) => {
          if (alive && Array.isArray(d.lines)) {
            setCartCount(d.lines.reduce((s: number, i: { quantity: number }) => s + (i.quantity ?? 1), 0));
          }
        })
        .catch(() => {});
    };
    window.addEventListener("cart:server-changed", handler);
    return () => {
      alive = false;
      window.removeEventListener("cart:server-changed", handler);
    };
  }, [signedIn, pathname]);

  const openMegaMenu = (slug: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpenMega(slug);
  };
  const scheduleClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpenMega(null), 150);
  };

  const iconBtn =
    "relative flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:text-gold";

  const navLink = "text-sm text-foreground/90 transition-colors hover:text-gold";

  return (
    <>
      <div className="sticky top-0 z-40">
        {showAnnouncements && (
          <AnnouncementBar messages={announcements} collapsed={scrolled} />
        )}
        <header
          className={cn(
            "transition-colors duration-300",
            overlay
              ? "border-b border-transparent bg-transparent"
              : "border-b border-gold/20 bg-background/85 backdrop-blur-md"
          )}
        >
          <div className="container-site flex h-16 items-center justify-between gap-4">
            {/* Mobile hamburger */}
            <button
              className={cn(iconBtn, "md:hidden")}
              onClick={() => setMobileOpen(true)}
              aria-label="باز کردن منو"
            >
              <Menu size={22} aria-hidden />
            </button>

            {/* Logo */}
            <Link href="/" className="flex items-center" aria-label="ورنا — صفحه اصلی">
              <Image src="/logo.jpeg" alt="لوگوی ورنا" width={40} height={40} className="h-12 w-12 rounded-full border border-gold-dark object-cover md:h-10 md:w-10" priority />
              <span className="font-display mr-2 hidden text-2xl font-bold tracking-wide text-gold-light sm:inline">
                ورنا
              </span>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden items-center gap-8 md:flex" aria-label="منوی اصلی">
              {categoryGroups.map((group) => (
                <div
                  key={group.slug}
                  className="relative"
                  onMouseEnter={() => openMegaMenu(group.slug)}
                  onMouseLeave={scheduleClose}
                >
                  <Link href={groupHref(group.slug)} className={cn(navLink, "flex items-center gap-1")}>
                    {group.name}
                    <ChevronDown size={14} className={cn("transition-transform", openMega === group.slug && "rotate-180")} aria-hidden />
                  </Link>
                </div>
              ))}
              <Link href="/products" className={navLink}>همه محصولات</Link>
              <Link href="/about" className={navLink}>درباره ما</Link>
              <Link href="/contact" className={navLink}>تماس با ما</Link>
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-1">
              <button className={iconBtn} onClick={() => setSearchOpen(true)} aria-label="جستجو">
                <Search size={20} aria-hidden />
              </button>
              <Link
                href={signedIn ? "/account" : "/auth/login"}
                className={cn(iconBtn, "hidden sm:flex")}
                aria-label={signedIn ? `حساب کاربری ${userName ?? ""}` : "ورود به حساب"}
              >
                <User size={20} aria-hidden />
              </Link>
              <button
                className={iconBtn}
                onClick={() => setCartOpen(true)}
                aria-label={`سبد خرید${cartCount > 0 ? `، ${cartCount} کالا` : ""}`}
              >
                <ShoppingBag size={20} aria-hidden />
                <AnimatePresence>
                  {cartCount > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="absolute -top-0.5 left-0 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-xs font-bold text-background"
                    >
                      {new Intl.NumberFormat("fa-IR").format(cartCount)}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </div>

          {/* Mega menu */}
          <AnimatePresence>
            {openMega && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="absolute inset-x-0 top-full hidden border-b border-elevated bg-elevated/95 backdrop-blur md:block"
                onMouseEnter={() => openMegaMenu(openMega)}
                onMouseLeave={scheduleClose}
              >
                <div className="container-site grid grid-cols-4 gap-8 py-8">
                  {categoryGroups
                    .filter((g) => g.slug === openMega)
                    .map((group) => (
                      <div key={group.slug} className="col-span-2">
                        <p className="mb-4 font-display text-lg text-gold-light">{group.name}</p>
                        <ul className="grid grid-cols-2 gap-3">
                          {group.children.map((child) => (
                            <li key={child.slug}>
                              <Link
                                href={`/category/${child.slug}`}
                                className="text-sm text-foreground/80 transition-colors hover:text-gold"
                              >
                                {child.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <Link
                          href={groupHref(group.slug)}
                          className="mt-6 inline-block text-sm text-gold underline-offset-4 hover:underline"
                        >
                          مشاهده همه {group.name}
                        </Link>
                      </div>
                    ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </div>

      {/* Mobile drawer */}
      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} title="منو">
        <nav className="flex flex-col gap-1" aria-label="منوی موبایل">
          {categoryGroups.map((group) => (
            <details key={group.slug} className="border-b border-elevated py-2">
              <summary className="cursor-pointer py-2 text-foreground hover:text-gold">
                {group.name}
              </summary>
              <ul className="flex flex-col gap-1 pb-2 pr-4">
                {group.children.map((child) => (
                  <li key={child.slug}>
                    <Link href={`/category/${child.slug}`} className="py-1 text-sm text-muted hover:text-gold">
                      {child.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href={groupHref(group.slug)} className="py-1 text-sm text-gold">
                    همه {group.name}
                  </Link>
                </li>
              </ul>
            </details>
          ))}
          <Link href="/products" className="border-b border-elevated py-3 text-foreground hover:text-gold">
            همه محصولات
          </Link>
          <Link href="/about" className="border-b border-elevated py-3 text-foreground hover:text-gold">
            درباره ما
          </Link>
          <Link href="/contact" className="border-b border-elevated py-3 text-foreground hover:text-gold">
            تماس با ما
          </Link>
          <Link
            href={signedIn ? "/account" : "/auth/login"}
            className="border-b border-elevated py-3 text-foreground hover:text-gold"
          >
            حساب کاربری
          </Link>
        </nav>
      </Drawer>

      {/* Search overlay */}
      <AnimatePresence>
        {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
      </AnimatePresence>

      {/* Mini cart */}
      <MiniCart open={cartOpen} onClose={() => setCartOpen(false)} signedIn={signedIn} />
    </>
  );
}
