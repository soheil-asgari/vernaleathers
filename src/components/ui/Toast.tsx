"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, XCircle, Info } from "lucide-react";
import { cn } from "@/lib/cn";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

// Minimal store without an extra dependency.
let listeners: (() => void)[] = [];
let toasts: ToastItem[] = [];
let nextId = 1;

function emit() {
  listeners.forEach((l) => l());
}

export const toast = {
  show(message: string, type: ToastType = "info") {
    const id = nextId++;
    toasts = [...toasts, { id, message, type }];
    emit();
    setTimeout(() => toast.dismiss(id), 4000);
  },
  success(message: string) {
    this.show(message, "success");
  },
  error(message: string) {
    this.show(message, "error");
  },
  dismiss(id: number) {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  },
};

const icons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 size={18} className="text-gold-light" aria-hidden />,
  error: <XCircle size={18} className="text-red-400" aria-hidden />,
  info: <Info size={18} className="text-muted" aria-hidden />,
};

export function Toaster() {
  const [mounted, setMounted] = React.useState(false);
  const [, force] = useForceUpdate();

  useEffect(() => setMounted(true), []);

  // Subscribe to the toast store.
  useEffect(() => {
    const listener = () => force();
    listeners.push(listener);
    return () => {
      listeners = listeners.filter((l) => l !== listener);
    };
  }, [force]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed bottom-4 left-4 z-[60] flex flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "flex items-center gap-2 rounded-lg border border-gold/30 bg-elevated px-4 py-3 text-sm shadow-lg animate-slide-up",
            t.type === "error" && "border-red-800/60"
          )}
        >
          {icons[t.type]}
          <span>{t.message}</span>
        </div>
      ))}
    </div>,
    document.body
  );
}

function useForceUpdate(): [number, () => void] {
  const [v, setV] = React.useState(0);
  const force = React.useCallback(() => setV((x) => x + 1), []);
  return [v, force];
}
