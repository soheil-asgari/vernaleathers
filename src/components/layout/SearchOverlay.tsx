"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, ShoppingBag, X } from "lucide-react";
import { ProductImage } from "@/components/ui/ProductImage";
import { formatPrice } from "@/lib/formatPrice";

interface Suggestion {
  id: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  category: { name: string; slug: string };
  images: { url: string; alt: string }[];
}

/**
 * Instant search overlay with debounced suggestions (name, SKU, category)
 * and a form that submits to the full results page (/products?q=...).
 */
export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Debounced suggestion fetch.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setResults(Array.isArray(data.products) ? data.products : []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/products?q=${encodeURIComponent(q)}`);
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 overflow-y-auto bg-background/95 backdrop-blur"
      role="dialog"
      aria-modal="true"
      aria-label="جستجو"
    >
      <div className="container-site flex h-16 items-center justify-between">
        <span className="font-display text-xl text-gold-light">جستجو</span>
        <button
          onClick={onClose}
          aria-label="بستن جستجو"
          className="flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:text-gold"
        >
          <X size={22} aria-hidden />
        </button>
      </div>

      <form onSubmit={submit} className="container-site mt-6">
        <div className="flex items-center gap-3 border-b border-gold/40 pb-4 focus-within:border-gold">
          <Search size={24} className="text-gold" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="نام محصول، کد کالا یا دسته‌بندی…"
            className="w-full bg-transparent text-2xl text-foreground placeholder:text-muted focus:outline-none md:text-3xl"
            aria-label="عبارت جستجو"
          />
        </div>
      </form>

      <div className="container-site mt-6 pb-16">
        {loading && <p className="text-sm text-muted">در حال جستجو…</p>}

        {!loading && query.trim().length >= 2 && results.length === 0 && (
          <p className="text-sm text-muted">
            نتیجه‌ای یافت نشد. عبارت دیگری را امتحان کنید.
          </p>
        )}

        {results.length > 0 && (
          <ul className="divide-y divide-elevated" aria-label="پیشنهادهای جستجو">
            {results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    router.push(`/product/${p.slug}`);
                    onClose();
                  }}
                  className="flex w-full items-center gap-4 py-3 text-right transition-colors hover:bg-surface"
                >
                  <ProductImage
                    src={p.images[0]?.url ?? null}
                    alt={p.name}
                    width={56}
                    height={56}
                    className="h-14 w-14 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-foreground">{p.name}</span>
                    <span className="block text-xs text-muted">
                      {p.category.name} · کد: {p.sku}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-gold">{formatPrice(p.price)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {query.trim().length >= 2 && (
          <button
            onClick={submit}
            className="mt-6 flex items-center gap-2 text-sm text-gold hover:text-gold-light"
          >
            <ShoppingBag size={16} aria-hidden />
            مشاهده همه نتایج برای «{query.trim()}»
          </button>
        )}
      </div>
    </motion.div>
  );
}

