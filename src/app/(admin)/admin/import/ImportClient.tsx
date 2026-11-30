"use client";

import { useState, useTransition } from "react";
import { toast } from "@/components/ui/Toast";
import { toFa } from "@/lib/toFa";
import { formatPrice } from "@/lib/formatPrice";
import { Spinner } from "@/components/ui/Spinner";
import type { ParsedRow } from "@/lib/excel/schema";
import type { PreviewResult } from "@/lib/excel/importService";
import {
  previewImportAction,
  confirmImportAction,
  downloadExcelAction,
} from "./actions";

type Filter = "all" | "new" | "update" | "error";

function downloadBase64(base64: string, fileName: string) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportClient() {
  const [pending, startTransition] = useTransition();
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [autoCreate, setAutoCreate] = useState(true);
  const [mode, setMode] = useState<"FULL" | "PRICE_STOCK">("FULL");
  const [filter, setFilter] = useState<Filter>("all");
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);

  const onFile = (file: File | null) => {
    if (!file) return;
    setImported(false);
    setPreview(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("mode", mode);
    setFileName(file.name);
    startTransition(async () => {
      const res = await previewImportAction(fd);
      if (!res.ok || !res.preview) {
        toast.show(res.error ?? "خطا در پردازش فایل.", "error");
        return;
      }
      setPreview(res.preview);
      setParsedRows(res.preview.rows);
      toast.show(
        `پیش‌نمایش آماده شد — ${toFa(res.preview.newCount)} جدید، ${toFa(res.preview.updateCount)} به‌روزرسانی، ${toFa(res.preview.errorCount)} خطا.`,
        "success"
      );
    });
  };

  const confirmImport = () => {
    setImporting(true);
    startTransition(async () => {
      const res = await confirmImportAction(parsedRows, { fileName, autoCreateCategories: autoCreate });
      setImporting(false);
      if (!res.ok || !res.summary) {
        toast.show(res.error ?? "خطا در ورود اطلاعات.", "error");
        return;
      }
      setImported(true);
      toast.show(
        `ورود اطلاعات انجام شد — ${toFa(res.summary.created)} ساخته شد، ${toFa(res.summary.updated)} به‌روزرسانی شد، ${toFa(res.summary.failed)} خطا.`,
        "success"
      );
    });
  };

  const download = (kind: "template" | "export" | "errors") => {
    startTransition(async () => {
      const res = await downloadExcelAction(kind, preview?.rows.filter((r) => r.status === "error").map((r) => ({ rowNumber: r.rowNumber, sku: r.sku, message: r.errors.join("؛ ") })));
      if (!res.ok || !res.base64) {
        toast.show(res.error ?? "خطا در ساخت فایل.", "error");
        return;
      }
      downloadBase64(res.base64, res.fileName!);
    });
  };

  const shown = preview?.rows.filter((r) => filter === "all" || r.status === filter) ?? [];
  const badge = (s: string) =>
    s === "new"
      ? "bg-emerald-500/10 text-emerald-400"
      : s === "update"
        ? "bg-gold/10 text-gold"
        : "bg-red-500/10 text-red-400";
  const statusLabel: Record<string, string> = { new: "جدید", update: "به‌روزرسانی", error: "خطا" };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-elevated bg-surface p-5">
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-gold px-4 text-sm font-medium text-background hover:bg-gold-light">
          انتخاب فایل اکسل
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            aria-label="انتخاب فایل اکسل"
          />
        </label>
        <button onClick={() => download("template")} className="h-10 rounded-lg border border-elevated px-4 text-sm text-foreground hover:border-gold">
          دریافت قالب نمونه
        </button>
        <button onClick={() => download("export")} className="h-10 rounded-lg border border-elevated px-4 text-sm text-foreground hover:border-gold">
          خروجی اکسل محصولات
        </button>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={mode === "PRICE_STOCK"} onChange={(e) => setMode(e.target.checked ? "PRICE_STOCK" : "FULL")} className="accent-[#C9A24B]" />
          فقط قیمت و موجودی
        </label>
        {pending && <Spinner label="در حال پردازش…" />}
      </div>

      {preview && !imported && (
        <div className="space-y-4 rounded-xl border border-elevated bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-4 text-sm">
              <span className="text-emerald-400">جدید: {toFa(preview.newCount)}</span>
              <span className="text-gold">به‌روزرسانی: {toFa(preview.updateCount)}</span>
              <span className="text-red-400">خطا: {toFa(preview.errorCount)}</span>
            </div>
            {preview.errorCount > 0 && (
              <button onClick={() => download("errors")} className="text-sm text-red-400 underline">
                دریافت گزارش خطاها (اکسل)
              </button>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={autoCreate} onChange={(e) => setAutoCreate(e.target.checked)} className="accent-[#C9A24B]" />
            ساخت خودکار دسته‌بندی‌های جدید
          </label>

          <div className="flex gap-2 text-sm" role="tablist" aria-label="فیلتر ردیف‌ها">
            {(["all", "new", "update", "error"] as Filter[]).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={filter === f ? "rounded-lg bg-gold px-3 py-1.5 text-background" : "rounded-lg border border-elevated px-3 py-1.5 text-muted"}
              >
                {f === "all" ? "همه" : statusLabel[f]}
              </button>
            ))}
          </div>

          <div className="max-h-96 overflow-auto rounded-lg border border-elevated">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="sticky top-0 bg-elevated text-xs text-muted">
                <tr>
                  <th className="p-2 text-right">ردیف</th>
                  <th className="p-2 text-right">کد</th>
                  <th className="p-2 text-right">نام</th>
                  <th className="p-2 text-right">قیمت</th>
                  <th className="p-2 text-right">موجودی</th>
                  <th className="p-2 text-right">وضعیت</th>
                  <th className="p-2 text-right">خطاها</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, 300).map((r) => (
                  <tr key={r.rowNumber} className="border-t border-elevated">
                    <td className="p-2 text-muted">{toFa(r.rowNumber)}</td>
                    <td className="p-2" dir="ltr">{r.sku}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2">{r.price !== undefined ? formatPrice(r.price) : "—"}</td>
                    <td className="p-2">{r.stock !== undefined ? toFa(r.stock) : "—"}</td>
                    <td className="p-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${badge(r.status)}`}>{statusLabel[r.status]}</span>
                    </td>
                    <td className="p-2 text-xs text-red-400">{r.errors.length > 0 ? r.errors.join("؛ ") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length > 300 && (
            <p className="text-xs text-muted">نمایش ۳۰۰ ردیف اول از {toFa(shown.length)} — تمام ردیف‌ها در ورود نهایی لحاظ می‌شوند.</p>
          )}

          <button
            onClick={confirmImport}
            disabled={pending || preview.errorCount === preview.rows.length}
            className="h-10 rounded-lg bg-gold px-6 text-sm font-medium text-background hover:bg-gold-light disabled:opacity-40"
          >
            {importing ? "در حال ورود اطلاعات…" : "تأیید و ورود اطلاعات"}
          </button>
        </div>
      )}

      {imported && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm text-emerald-300">
          ورود اطلاعات با موفقیت انجام شد. فهرست محصولات به‌روزرسانی شد.
        </div>
      )}
    </div>
  );
}
