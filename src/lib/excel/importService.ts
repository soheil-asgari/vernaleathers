import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { IMPORT_COLUMNS, IMPORT_HEADERS, type ImportMode, type ParsedRow } from "./schema";
import { parseSheetMatrix, validateRow } from "./validate";

/**
 * Excel import/export service: workbook I/O (xlsx) + DB persistence.
 * Chunked transactional import keeps 5,000+ rows within server-action limits.
 */

export const IMPORT_CHUNK = 200;

export interface PreviewRow extends ParsedRow {
  status: "new" | "update" | "error";
}

export interface PreviewResult {
  rows: PreviewRow[];
  newCount: number;
  updateCount: number;
  errorCount: number;
}

/** Parse an uploaded workbook buffer into raw rows (formula-injection safe). */
export function parseWorkbook(buffer: Buffer): ReturnType<typeof parseSheetMatrix> {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: "" });
  // Neutralization applies to STRING cells only — numeric cells pass through.
  const sanitized = matrix.map((row) =>
    row.map((cell) => (typeof cell === "string" ? neutralizeFormula(cell) : cell))
  );
  return parseSheetMatrix(sanitized);
}

/**
 * Neutralize imported STRING cells against formula injection:
 * 1. A single leading apostrophe (added by our exporter when escaping) is
 *    stripped exactly once — restoring the original content.
 * 2. A leading =, @, tab or CR is stripped (never legitimate in our data).
 * 3. Leading + and - are KEPT: they are legitimate content (e.g. "+98…",
 *    "-ّdash-prefixed names"); the export-side escaping handles re-export.
 */
export function neutralizeFormula(cell: string): string {
  let out = cell;
  if (out.startsWith("'")) out = out.slice(1);
  return out.replace(/^[=@\t\r\n]+/, "");
}

/** Build a validation preview against the current DB SKUs. */
export async function buildPreview(
  buffer: Buffer,
  mode: ImportMode
): Promise<PreviewResult | { headerError: string }> {
  const parsed = parseWorkbook(buffer);
  if (parsed.headerError) return { headerError: parsed.headerError };

  const skus = await prisma.product.findMany({ select: { sku: true } });
  const existingSkus = new Set(skus.map((s) => s.sku.toUpperCase()));

  const rows = parsed.rows.map((r) => {
    const v = validateRow(r, { mode, existingSkus });
    const status: PreviewRow["status"] = v.errors.length > 0 ? "error" : existingSkus.has(v.sku) ? "update" : "new";
    return { ...v, status };
  });

  return {
    rows,
    newCount: rows.filter((r) => r.status === "new").length,
    updateCount: rows.filter((r) => r.status === "update").length,
    errorCount: rows.filter((r) => r.status === "error").length,
  };
}

export interface ImportSummary {
  created: number;
  updated: number;
  failed: number;
  errors: { rowNumber: number; sku: string; message: string }[];
}

/** Category cache for auto-create-or-match during import. */
async function resolveCategories(
  names: string[],
  autoCreate: boolean
): Promise<Map<string, string>> {
  const unique = [...new Set(names.filter(Boolean))];
  const cats = await prisma.category.findMany({ select: { id: true, name: true } });
  const map = new Map<string, string>();
  for (const c of cats) map.set(c.name, c.id);
  const missing = unique.filter((n) => !map.has(n));
  if (missing.length > 0 && !autoCreate) return map;
  for (const name of missing) {
    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[\u200c]+/g, "-")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "");
    const created = await prisma.category.create({ data: { name, slug: `${slug}-${Date.now().toString(36)}` } });
    map.set(name, created.id);
  }
  return map;
}

/** Uniquify slug against DB and in-batch slugs. */
async function uniqueSlug(base: string, taken: Set<string>): Promise<string> {
  if (!base) base = "product";
  let slug = base;
  let i = 1;
  while (taken.has(slug) || (await prisma.product.findUnique({ where: { slug } }))) {
    slug = `${base}-${++i}`;
  }
  taken.add(slug);
  return slug;
}

/**
 * Import parsed+validated rows in chunked transactions.
 * Rows with errors are skipped (counted as failed).
 */
export async function importRows(
  rows: ParsedRow[],
  opts: { adminId: string; fileName: string; autoCreateCategories: boolean }
): Promise<ImportSummary> {
  const summary: ImportSummary = { created: 0, updated: 0, failed: 0, errors: [] };
  const valid = rows.filter((r) => {
    if (r.errors.length > 0) {
      summary.failed++;
      summary.errors.push({ rowNumber: r.rowNumber, sku: r.sku, message: r.errors.join("؛ ") });
      return false;
    }
    return true;
  });

  const categoryMap = await resolveCategories(
    valid.map((r) => r.category ?? "").filter((n) => n && n !== ""),
    opts.autoCreateCategories
  );

  const takenSlugs = new Set<string>();
  const skuSet = new Set(valid.map((r) => r.sku));

  for (let i = 0; i < valid.length; i += IMPORT_CHUNK) {
    const chunk = valid.slice(i, i + IMPORT_CHUNK);
    await prisma.$transaction(async (tx) => {
      for (const row of chunk) {
        try {
          const categoryId = row.category ? categoryMap.get(row.category) : undefined;
          const existing = await tx.product.findUnique({ where: { sku: row.sku } });

          if (existing) {
            // Update: in PRICE_STOCK mode only price/stock are touched.
            if (row.mode === "PRICE_STOCK") {
              await tx.product.update({
                where: { id: existing.id },
                data: {
                  ...(row.price !== undefined ? { price: row.price } : {}),
                  ...(row.stock !== undefined
                    ? { variants: { updateMany: { where: { productId: existing.id }, data: { stock: row.stock } } } }
                    : {}),
                },
              });
            } else {
              await tx.product.update({
                where: { id: existing.id },
                data: {
                  name: row.name!,
                  slug: row.slug || existing.slug,
                  description: row.description!,
                  shortDescription: row.shortDescription!,
                  price: row.price!,
                  compareAtPrice: row.comparePrice ?? null,
                  gender: row.gender!,
                  ...(categoryId ? { categoryId } : {}),
                  material: row.material!,
                  color: row.color!,
                  dimensions: row.dimensions!,
                  weight: row.weight ?? null,
                  isActive: row.isActive,
                  isFeatured: row.isFeatured,
                },
              });
              if (row.imageUrls.length > 0) {
                await tx.productImage.deleteMany({ where: { productId: existing.id } });
                await tx.productImage.createMany({
                  data: row.imageUrls.map((url, idx) => ({
                    productId: existing.id,
                    url,
                    alt: row.name!,
                    sortOrder: idx,
                  })),
                });
              }
              // Ensure one variant matching the row stock
              const variant = await tx.productVariant.findFirst({ where: { productId: existing.id } });
              if (variant) {
                await tx.productVariant.update({ where: { id: variant.id }, data: { stock: row.stock ?? 0, color: row.color! } });
              } else {
                await tx.productVariant.create({
                  data: { productId: existing.id, color: row.color!, sku: `${row.sku}-${row.color || "std"}`.toUpperCase(), stock: row.stock ?? 0 },
                });
              }
            }
            summary.updated++;
          } else {
            const slug = await uniqueSlug(row.slug || row.name!, takenSlugs);
            const product = await tx.product.create({
              data: {
                sku: row.sku,
                name: row.name!,
                slug,
                description: row.description!,
                shortDescription: row.shortDescription!,
                price: row.price!,
                compareAtPrice: row.comparePrice ?? null,
                gender: row.gender!,
                categoryId: categoryId ?? (await ensureFallbackCategory(tx)),
                material: row.material!,
                color: row.color!,
                dimensions: row.dimensions!,
                weight: row.weight ?? null,
                isActive: row.isActive,
                isFeatured: row.isFeatured,
              },
            });
            if (row.imageUrls.length > 0) {
              await tx.productImage.createMany({
                data: row.imageUrls.map((url, idx) => ({ productId: product.id, url, alt: row.name!, sortOrder: idx })),
              });
            }
            await tx.productVariant.create({
              data: { productId: product.id, color: row.color!, sku: `${row.sku}-${row.color || "std"}`.toUpperCase(), stock: row.stock ?? 0 },
            });
            summary.created++;
          }
        } catch (err) {
          summary.failed++;
          summary.errors.push({
            rowNumber: row.rowNumber,
            sku: row.sku,
            message: err instanceof Error ? err.message : "خطای ناشناخته در ذخیره ردیف.",
          });
        }
      }
    });
  }

  await prisma.importLog.create({
    data: {
      adminId: opts.adminId,
      fileName: opts.fileName,
      createdCount: summary.created,
      updatedCount: summary.updated,
      failedCount: summary.failed,
      errors: summary.errors.length > 0 ? JSON.stringify(summary.errors) : null,
    },
  });

  return summary;
}

async function ensureFallbackCategory(tx: { category: { findFirst: Function; create: Function } }): Promise<string> {
  const other = await tx.category.findFirst({ where: { name: "سایر" } });
  if (other) return other.id;
  const created = await tx.category.create({ data: { name: "سایر", slug: "other" } });
  return created.id;
}

/** Build the downloadable template workbook (data sheet + Persian instructions sheet). */
export function buildTemplateWorkbook(): Buffer {
  const exampleRows = [
    IMPORT_COLUMNS.map((c) => c.example),
    ["VB-1002", "کیف دوشی مردانه مدل آرش", "", "کیف دوشی مردانه", "مرد", "2,100,000", "", "8", "مشکی", "چرم طبیعی گاوی", "۳۰×۲۲×۹ سانتی‌متر", "720", "کیف دوشی مردانه چرم طبیعی.", "کیف دوشی آرش از چرم طبیعی گاوی با بند قابل تنظیم و محفظه داخلی لپ‌تاپ؛ مناسب استفاده روزمره.", "https://example.com/arash-1.jpg, https://example.com/arash-2.jpg", "بله", "خیر"],
  ];
  const dataSheet = XLSX.utils.aoa_to_sheet([IMPORT_HEADERS, ...exampleRows]);
  dataSheet["!cols"] = IMPORT_HEADERS.map(() => ({ wch: 22 }));

  const instructions: string[][] = [
    ["راهنمای ورود اطلاعات محصولات — ورنا"],
    [""],
    ["۱. ستون ردیف اول (نام ستون‌ها) را تغییر ندهید؛ ستون‌های sku، name، category، gender، price، stock، color، material، dimensions، short_description و description الزامی هستند."],
    ["۲. قیمت‌ها به تومان و بدون جداکننده یا با کاما نوشته شوند؛ مثال: 1250000 یا 1,250,000. اعداد فارسی هم پذیرفته می‌شود."],
    ["۳. جنسیت یکی از این مقادیر: مرد، زن، یونیسکس."],
    ["۴. دسته‌بندی با نام دقیق مطابقت داده می‌شود؛ اگر موجود نباشد و گزینه «ساخت خودکار دسته‌بندی» فعال باشد، ساخته می‌شود."],
    ["۵. ستون image_urls آدرس تصاویر با کاما جدا شده است؛ ردیف اول تصویر اصلی محصول می‌شود."],
    ["۶. ستون‌های is_active و is_featured با بله/خیر مقداردهی می‌شوند."],
    ["۷. اگر sku موجود باشد محصول به‌روزرسانی می‌شود؛ در غیر این صورت ساخته می‌شود."],
    ["۸. در حالت «فقط قیمت و موجودی» فقط ستون‌های sku، price و stock خوانده می‌شوند و sku باید از قبل موجود باشد."],
    ["۹. حداکثر ۵٬۰۰۰ ردیف در هر فایل پشتیبانی می‌شود."],
  ];
  const infoSheet = XLSX.utils.aoa_to_sheet(instructions);
  infoSheet["!cols"] = [{ wch: 110 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, dataSheet, "products");
  XLSX.utils.book_append_sheet(wb, infoSheet, "راهنما");
  const out = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return out;
}

/** Export current products in the import format (re-importable). */
export async function buildExportWorkbook(): Promise<Buffer> {
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      sku: true, name: true, slug: true, description: true, shortDescription: true,
      price: true, compareAtPrice: true, gender: true, material: true, color: true,
      dimensions: true, weight: true, isActive: true, isFeatured: true,
      category: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true } },
      variants: { select: { stock: true } },
    },
  });

  const genderFa: Record<string, string> = { MEN: "مرد", WOMEN: "زن", UNISEX: "یونیسکس" };
  const rows = products.map((p) => [
    p.sku,
    p.name,
    p.slug,
    p.category.name,
    genderFa[p.gender] ?? p.gender,
    p.price,
    p.compareAtPrice ?? "",
    p.variants.reduce((s, v) => s + v.stock, 0),
    p.color,
    p.material,
    p.dimensions,
    p.weight ?? "",
    p.shortDescription,
    p.description,
    p.images.map((i) => i.url).join(", "),
    p.isActive ? "بله" : "خیر",
    p.isFeatured ? "بله" : "خیر",
  ]);

  const sheet = XLSX.utils.aoa_to_sheet([IMPORT_HEADERS, ...rows]);
  sheet["!cols"] = IMPORT_HEADERS.map(() => ({ wch: 22 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "products");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

/** Build an error-report workbook from an import summary. */
export function buildErrorWorkbook(
  errors: { rowNumber: number; sku: string; message: string }[]
): Buffer {
  const sheet = XLSX.utils.aoa_to_sheet([
    ["ردیف", "کد محصول", "خطا"],
    ...errors.map((e) => [e.rowNumber, e.sku, e.message]),
  ]);
  sheet["!cols"] = [{ wch: 8 }, { wch: 18 }, { wch: 90 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "errors");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
