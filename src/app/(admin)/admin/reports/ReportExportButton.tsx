"use client";

import { Download } from "lucide-react";

/** Download the current report view as Excel (server generates the file). */
export function ReportExportButton({ tab, query }: { tab: string; query: string }) {
  const sp = new URLSearchParams(query);
  sp.set("tab", tab);
  return (
    <a
      href={`/admin/reports/export?${sp.toString()}`}
      className="flex h-10 items-center gap-2 rounded-lg border border-gold px-4 text-sm text-gold hover:bg-gold/10"
      aria-label="دانلود خروجی اکسل گزارش"
    >
      <Download size={16} aria-hidden />
      خروجی اکسل
    </a>
  );
}
