"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Full-viewport homepage hero. Transparent header + announcement bar
 * overlay it, so the visual top of the hero sits behind them.
 */
export function Hero({
  title,
  subtitle,
}: {
  title?: string;
  subtitle?: string;
}) {
  const pathname = usePathname();
  // Only the homepage pulls the hero up behind the transparent header;
  // other pages that reuse Hero keep normal flow.
  const pullUp = pathname === "/";
  const [imageFailed, setImageFailed] = useState(false);
  const scrollToContent = () => {
    window.scrollTo({ top: window.innerHeight, behavior: "smooth" });
  };

  return (
    <section
      className={`relative flex h-[100svh] min-h-[560px] flex-col overflow-hidden ${pullUp ? "-mt-16" : ""
        }`}
    >
      {/* Full-bleed hero background with slow zoom; pure CSS gold-glow fallback if the image is missing */}
      <motion.div
        initial={{ scale: 1.08, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 2.4, ease }}
        className="absolute inset-0 bg-background"
        aria-hidden
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_45%,rgba(201,162,75,0.18)_0%,rgba(138,109,43,0.08)_45%,transparent_75%)]" />
        {!imageFailed && (
          <Image
            src="/images/hero.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
            onError={() => setImageFailed(true)}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/55 to-background/35" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(11,11,11,0.75)_100%)]" />
      </motion.div>

      {/* Thin gold frame lines */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.4, delay: 0.6 }}
        className="pointer-events-none absolute inset-x-6 top-24 hidden md:block"
        aria-hidden
      >
        <div className="h-px w-full bg-gradient-to-l from-transparent via-gold/30 to-transparent" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.35, ease }}
        className="container-site relative z-10 flex flex-1 flex-col items-center justify-center gap-7 pb-24 pt-16 text-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5, ease }}
        >
          {/* No letter-spacing on mobile: it breaks Persian joined text apart. */}
          <p className="text-xs font-medium text-gold md:text-sm md:tracking-[0.35em]">
            چرم طبیعی — دوخت دست — ضمانت اصالت
          </p>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.65, ease }}
          className="font-display max-w-3xl text-4xl font-bold leading-[1.35] text-foreground md:text-6xl md:leading-[1.3]"
        >
          {title ?? "هنرِ دست، در قابِ چرم"}
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scaleX: 0 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.9, delay: 0.85, ease }}
          className="h-px w-24 bg-gold/60"
          aria-hidden
        />

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.95, ease }}
          className="max-w-xl leading-8 text-muted md:text-lg"
        >
          {subtitle ??
            "هر کیف ورنا از چرم طبیعی گاویِ درجه‌یک و با دوخت دست ساخته می‌شود؛ قطعه‌ای که با گذر زمان زیباتر می‌شود و سال‌ها همراه شما می‌ماند."}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 1.1, ease }}
          className="flex flex-wrap items-center justify-center gap-4 pt-4"
        >
          <Link
            href="/women"
            className="inline-flex h-12 items-center rounded-lg bg-gold px-10 font-medium text-background transition-colors hover:bg-gold-light"
          >
            کیف زنانه
          </Link>
          <Link
            href="/men"
            className="inline-flex h-12 items-center rounded-lg border border-gold px-10 font-medium text-gold transition-colors hover:bg-gold hover:text-background"
          >
            کیف مردانه
          </Link>
        </motion.div>
      </motion.div>

      {/* Scroll-down indicator */}
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 1.6 }}
        onClick={scrollToContent}
        className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-gold/80 transition-colors hover:text-gold"
        aria-label="اسکرول به پایین"
      >
        <motion.span
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="flex flex-col items-center gap-1"
        >
          <span className="text-[30px] tracking-widest ">بیشتر</span>
          <ChevronDown size={18} aria-hidden />
        </motion.span>
      </motion.button>
    </section>
  );
}
