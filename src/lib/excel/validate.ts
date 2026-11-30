import { IMPORT_HEADERS, GENDER_MAP } from "./schema";
export { IMPORT_HEADERS };
import {
  collapseWhitespace,
  normalizeArabicChars,
  normalizeText,
  parseBool,
  parsePrice,
  parseStrictInt,
  slugify,
  toEnDigits,
} from "@/lib/text";

/**
 * Workbook parsing + row validation. Pure functions (no DB, no fs) so the
 * logic is fully unit-testable; xlsx I/O lives in importService.ts.
 */

export interface SheetParseResult {
  rows: Record<string, string>[]; // raw trimmed cells by header key, per data row (1-based rowNumber kept separately)
  rowNumbers: number[];
  headerError?: string; // Persian, when headers are missing/unknown
}

/** Read sheet rows into raw cell maps; validates headers strictly. */
export function parseSheetMatrix(
  matrix: unknown[][]
): { rows: { rowNumber: number; cells: Record<string, string> }[]; headerError?: string } {
  if (!matrix || matrix.length < 2) {
    return { rows: [], headerError: "فایل خالی است — حداقل یک ردیف داده لازم است." };
  }
  const headerRow = (matrix[0] as unknown[]).map((h) =>
    collapseWhitespace(normalizeArabicChars(String(h ?? ""))).toLowerCase()
  );
  const missing = IMPORT_HEADERS.filter((h) => !headerRow.includes(h));
  if (missing.length > 0) {
    return {
      rows: [],
      headerError: `ستون‌های الزامی در فایل یافت نشد: ${missing.join(", ")}`,
    };
  }

  const rows: { rowNumber: number; cells: Record<string, string> }[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const raw = matrix[i] as unknown[];
    if (!raw || raw.every((c) => c === null || c === undefined || String(c).trim() === "")) {
      continue; // skip fully-empty rows
    }
    const cells: Record<string, string> = {};
    headerRow.forEach((h, idx) => {
      cells[h] = collapseWhitespace(String(raw[idx] ?? ""));
    });
    rows.push({ rowNumber: i + 1, cells });
  }
  return { rows };
}

export interface ValidateOptions {
  mode: "FULL" | "PRICE_STOCK";
  existingSkus: Set<string>;
}

/**
 * Validate one raw row. In PRICE_STOCK mode only sku/price/stock are read
 * and the row must reference an existing SKU.
 */
export function validateRow(
  row: { rowNumber: number; cells: Record<string, string> },
  opts: ValidateOptions
): import("./schema").ParsedRow {
  const { mode, existingSkus } = opts;
  const cells = row.cells;
  const errors: string[] = [];

  // SKU (required in both modes)
  const sku = toEnDigits(normalizeArabicChars(cells.sku ?? "")).toUpperCase().trim();
  if (!sku) errors.push("کد محصول (sku) الزامی است.");

  if (mode === "PRICE_STOCK") {
    const price = parseStrictInt(cells.price ?? "");
    const stock = parseStrictInt(cells.stock ?? "");
    if (price === null) errors.push("قیمت (price) باید عدد باشد.");
    if (stock === null) errors.push("موجودی (stock) باید عدد باشد.");
    if (sku && !existingSkus.has(sku)) errors.push(`محصولی با کد «${sku}» یافت نشد — در حالت «فقط قیمت و موجودی» نمی‌توان محصول جدید ساخت.`);
    return {
      rowNumber: row.rowNumber,
      mode,
      sku,
      price: price ?? undefined,
      stock: stock ?? undefined,
      imageUrls: [],
      isActive: true,
      isFeatured: false,
      errors,
    };
  }

  // FULL mode
  const name = normalizeText(cells.name ?? "");
  if (!name) errors.push("نام محصول (name) الزامی است.");

  const category = normalizeText(cells.category ?? "");
  if (!category) errors.push("دسته‌بندی (category) الزامی است.");

  const genderRaw = normalizeArabicChars(toEnDigits(cells.gender ?? "")).toLowerCase().trim();
  const gender = genderRaw ? GENDER_KEY(genderRaw) : undefined;
  if (!gender) errors.push("جنسیت (gender) نامعتبر است — از مرد، زن یا یونیسکس استفاده کنید.");

  const price = parseStrictInt(cells.price ?? "");
  if (price === null || price <= 0) errors.push("قیمت (price) باید عددی بزرگ‌تر از صفر باشد.");

  const compareRaw = cells.compare_price ?? "";
  let comparePrice: number | null = null;
  if (compareRaw) {
    comparePrice = parseStrictInt(compareRaw);
    if (comparePrice === null) errors.push("قیمت قبل (compare_price) باید عدد باشد.");
    else if (price !== null && comparePrice <= price) errors.push("قیمت قبل باید بزرگ‌تر از قیمت اصلی باشد.");
  }

  const stock = parseStrictInt(cells.stock ?? "");
  if (stock === null || stock < 0) errors.push("موجودی (stock) باید عددی نامنفی باشد.");

  const color = normalizeText(cells.color ?? "");
  if (!color) errors.push("رنگ (color) الزامی است.");
  const material = normalizeText(cells.material ?? "");
  if (!material) errors.push("جنس (material) الزامی است.");
  const dimensions = normalizeText(cells.dimensions ?? "");
  if (!dimensions) errors.push("ابعاد (dimensions) الزامی است.");

  const weightRaw = cells.weight ?? "";
  let weight: number | null = null;
  if (weightRaw) {
    weight = parseStrictInt(weightRaw);
    if (weight === null || weight < 0) errors.push("وزن (weight) باید عددی نامنفی باشد.");
  }

  const shortDescription = normalizeText(cells.short_description ?? "");
  if (!shortDescription) errors.push("توضیح کوتاه (short_description) الزامی است.");
  const description = collapseWhitespace(normalizeArabicChars(cells.description ?? ""));
  if (!description) errors.push("توضیحات (description) الزامی است.");

  const imageUrls = (cells.image_urls ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const isActive = cells.is_active ? (parseBool(cells.is_active) ?? true) : true;
  const isFeatured = cells.is_featured ? (parseBool(cells.is_featured) ?? false) : false;

  const slugInput = cells.slug ? slugify(cells.slug) : "";
  const slug = slugInput || (name ? slugify(name) : "");

  const isNew = sku ? !existingSkus.has(sku) : false;
  if (sku && !isNew && !slugInput) {
    // existing product without explicit slug: keep existing slug — no error
  }

  return {
    rowNumber: row.rowNumber,
    mode,
    sku,
    name,
    slug,
    category,
    gender,
    price: price ?? undefined,
    comparePrice,
    stock: stock ?? undefined,
    color,
    material,
    dimensions,
    weight,
    shortDescription,
    description,
    imageUrls,
    isActive,
    isFeatured,
    errors,
  };
}

function GENDER_KEY(raw: string): "MEN" | "WOMEN" | "UNISEX" | undefined {
  return GENDER_MAP[raw];
}

