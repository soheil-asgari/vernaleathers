"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Slim rotating announcement bar shown above the header on the homepage.
 * Messages come from store settings (admin-editable), one per line.
 * Collapses smoothly once the user scrolls.
 */
export function AnnouncementBar({
  messages,
  collapsed,
}: {
  messages: string[];
  collapsed: boolean;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return;
    const t = setInterval(() => {
      setIndex((i) => (i + 1) % messages.length);
    }, 4500);
    return () => clearInterval(t);
  }, [messages.length]);

  if (messages.length === 0) return null;

  return (
    <motion.div
      initial={false}
      animate={{ height: collapsed ? 0 : "auto", opacity: collapsed ? 0 : 1 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="overflow-hidden border-b border-gold/15 bg-background"
    >
      <div
        className="relative flex h-9 items-center justify-center px-4"
        aria-live="polite"
      >
        <AnimatePresence mode="wait">
          <motion.p
            key={index}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.35 }}
            className="text-xs tracking-wide text-gold-light"
          >
            {messages[index]}
          </motion.p>
        </AnimatePresence>
        {messages.length > 1 && (
          <div className="absolute left-4 flex gap-1.5" aria-hidden>
            {messages.map((_, i) => (
              <span
                key={i}
                className={`h-1 w-1 rounded-full transition-colors ${
                  i === index ? "bg-gold" : "bg-gold/25"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
