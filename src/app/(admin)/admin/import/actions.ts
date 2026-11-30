"use server";

import { revalidatePath } from "next/cache";
import { revalidateStorefrontForProductChange } from "@/lib/revalidate";
import { requireAdmin, audit } from "@/lib/admin";
import { buildPreview, importRows, buildTemplateWorkbook, buildExportWorkbook, buildErrorWorkbook } from "@/lib/excel/importService";
import type { ImportMode, ParsedRow } from "@/lib/excel/schema";
import type { PreviewResult } from "@/lib/excel/importService";

export interface PreviewResponse {
  ok: boolean;
  error?: string;
  preview?: PreviewResult;
}

export interface ImportResponse {
  ok: boolean;
  error?: string;
  summary?: { created: number; updated: number; failed: number; errors: { rowNumber: number; sku: string; message: string }[] };
}

export async function previewImportAction(
  formData: FormData
): Promise<PreviewResponse> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  const file = formData.get("file") as File | null;
  const mode = (formData.get("mode") as ImportMode) || "FULL";
  if (!file || file.size === 0) return { ok: false, error: "فایلی انتخاب نشده است." };
  if (file.size > 15 * 1024 * 1024) return { ok: false, error: "حجم فایل باید کمتر از ۱۵ مگابایت باشد." };

  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    const result = await buildPreview(buffer, mode);
    if ("headerError" in result) return { ok: false, error: result.headerError };
    await audit(admin.id, "PREVIEW", "ImportLog", "-", { fileName: file.name, rows: result.rows.length, mode });
    return { ok: true, preview: result };
  } catch {
    return { ok: false, error: "خواندن فایل اکسل ناموفق بود — از قالب نمونه استفاده کنید." };
  }
}

export async function confirmImportAction(
  rows: ParsedRow[],
  meta: { fileName: string; autoCreateCategories: boolean }
): Promise<ImportResponse> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, error: "داده‌ای برای ورود وجود ندارد." };
  }
  if (rows.length > 5000) {
    return { ok: false, error: "حداکثر ۵٬۰۰۰ ردیف در هر بار پشتیبانی می‌شود." };
  }

  try {
    const summary = await importRows(rows, {
      adminId: admin.id,
      fileName: meta.fileName,
      autoCreateCategories: meta.autoCreateCategories,
    });
    await audit(admin.id, "IMPORT", "ImportLog", "-", {
      fileName: meta.fileName,
      created: summary.created,
      updated: summary.updated,
      failed: summary.failed,
    });
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/import");
    revalidateStorefrontForProductChange();
    return { ok: true, summary };
  } catch {
    return { ok: false, error: "ورود اطلاعات ناموفق بود." };
  }
}

/** Return error report / template / export as base64 xlsx for client download. */
export async function downloadExcelAction(
  kind: "template" | "export" | "errors",
  errors?: { rowNumber: number; sku: string; message: string }[]
): Promise<{ ok: boolean; error?: string; base64?: string; fileName?: string }> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  let buffer: Buffer;
  let fileName: string;
  if (kind === "template") {
    buffer = buildTemplateWorkbook();
    fileName = "verna-products-template.xlsx";
  } else if (kind === "export") {
    buffer = await buildExportWorkbook();
    fileName = "verna-products-export.xlsx";
  } else {
    if (!errors || errors.length === 0) return { ok: false, error: "گزارش خطایی وجود ندارد." };
    buffer = buildErrorWorkbook(errors);
    fileName = "verna-import-errors.xlsx";
  }
  return { ok: true, base64: buffer.toString("base64"), fileName };
}
