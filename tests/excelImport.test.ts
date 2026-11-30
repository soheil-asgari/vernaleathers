import { describe, it, expect } from "vitest";
import { parseSheetMatrix, validateRow } from "@/lib/excel/validate";
import { IMPORT_HEADERS, IMPORT_COLUMNS } from "@/lib/excel/schema";
import { toEnDigits, parsePrice, parseBool, normalizeArabicChars, slugify, parseIntSafe } from "@/lib/text";

function row(cells: Partial<Record<string, string>>, rowNumber = 2) {
  const full: Record<string, string> = {};
  IMPORT_HEADERS.forEach((h: string) => (full[h] = ""));
  Object.assign(full, cells);
  return { rowNumber, cells: full };
}

const EXISTING = new Set(["VB-1001"]);

describe("text normalization", () => {
  it("converts Persian and Arabic digits", () => {
    expect(toEnDigits("۱۲۳۴")).toBe("1234");
    expect(toEnDigits("٤٥")).toBe("45");
  });
  it("normalizes Arabic yeh/kaf to Persian", () => {
    expect(normalizeArabicChars("كيف")).toBe("کیف");
  });
  it("parses prices with separators and Persian digits", () => {
    expect(parsePrice("1,250,000")).toBe(1250000);
    expect(parsePrice("۱٬۲۵۰٬۰۰۰")).toBe(1250000);
    expect(parsePrice(" 1250000 تومان ")).toBe(1250000);
    expect(parsePrice("بدون عدد")).toBeNull();
  });
  it("parses booleans in Persian and English", () => {
    expect(parseBool("بله")).toBe(true);
    expect(parseBool("خیر")).toBe(false);
    expect(parseBool("فعال")).toBe(true);
    expect(parseBool("true")).toBe(true);
    expect(parseBool("0")).toBe(false);
    expect(parseBool("شاید")).toBeNull();
  });
  it("parseIntSafe handles Persian digits", () => {
    expect(parseIntSafe("۱۲")).toBe(12);
    expect(parseIntSafe("abc")).toBeNull();
  });
  it("slugify keeps Persian letters", () => {
    expect(slugify("کیف چرم دستی")).toBe("کیف-چرم-دستی");
    expect(slugify("Rosa Bag!")).toBe("rosa-bag");
  });
});

describe("parseSheetMatrix", () => {
  const header = IMPORT_HEADERS;
  it("rejects missing required headers", () => {
    const res = parseSheetMatrix([["sku", "name"], ["A", "B"]]);
    expect(res.headerError).toContain("price");
  });
  it("parses rows and skips empty rows", () => {
    const res = parseSheetMatrix([
      header,
      ["VB-1", "کیف", "", "دسته", "زن", "100000", "", "5", "مشکی", "چرم", "۱۰×۵", "", "توضیح", "توضیحات", "", "بله", "خیر"],
      ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
    ]);
    expect(res.rows).toHaveLength(1);
    expect(res.rows[0].rowNumber).toBe(2);
    expect(res.rows[0].cells.sku).toBe("VB-1");
  });
});

describe("validateRow — FULL mode", () => {
  const good = row({
    sku: "vb-1001",
    name: "کیف چرم دستی",
    category: "کیف دستی",
    gender: "زنانه",
    price: "1,250,000",
    stock: "۱۲",
    color: "قهوه‌ای",
    material: "چرم طبیعی",
    dimensions: "۲۸×۲۰",
    short_description: "کیف دستی چرم.",
    description: "توضیحات کامل محصول.",
    is_active: "بله",
    is_featured: "خیر",
  });

  it("marks an existing SKU as update with no errors", () => {
    const v = validateRow(good, { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors).toHaveLength(0);
    expect(v.price).toBe(1250000);
    expect(v.stock).toBe(12);
    expect(v.gender).toBe("WOMEN");
    expect(v.isActive).toBe(true);
    expect(v.isFeatured).toBe(false);
  });

  it("flags missing required fields with Persian messages", () => {
    const v = validateRow(row({}), { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors).toContain("کد محصول (sku) الزامی است.");
    expect(v.errors).toContain("نام محصول (name) الزامی است.");
    expect(v.errors).toContain("دسته‌بندی (category) الزامی است.");
    expect(v.errors).toContain("جنسیت (gender) نامعتبر است — از مرد، زن یا یونیسکس استفاده کنید.");
    expect(v.errors).toContain("قیمت (price) باید عددی بزرگ‌تر از صفر باشد.");
    expect(v.errors).toContain("موجودی (stock) باید عددی نامنفی باشد.");
    expect(v.errors).toContain("رنگ (color) الزامی است.");
    expect(v.errors).toContain("جنس (material) الزامی است.");
    expect(v.errors).toContain("ابعاد (dimensions) الزامی است.");
    expect(v.errors).toContain("توضیح کوتاه (short_description) الزامی است.");
    expect(v.errors).toContain("توضیحات (description) الزامی است.");
  });

  it("rejects invalid gender values", () => {
    const v = validateRow(row({ ...good.cells, gender: "نامعلوم" }), { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors.some((e) => e.includes("جنسیت"))).toBe(true);
  });

  it("rejects compare_price lower than price", () => {
    const v = validateRow(row({ ...good.cells, compare_price: "500,000" }), { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors).toContain("قیمت قبل باید بزرگ‌تر از قیمت اصلی باشد.");
  });

  it("handles Arabic yeh in gender", () => {
    const v = validateRow(row({ ...good.cells, gender: "زنــانه" }), { mode: "FULL", existingSkus: EXISTING });
    expect(v.gender).toBe("WOMEN");
  });
});

describe("validateRow — PRICE_STOCK mode", () => {
  it("validates only sku/price/stock and requires existing SKU", () => {
    const v = validateRow(row({ sku: "VB-1001", price: "2,000,000", stock: "۵" }), {
      mode: "PRICE_STOCK",
      existingSkus: EXISTING,
    });
    expect(v.errors).toHaveLength(0);
    expect(v.price).toBe(2000000);
    expect(v.stock).toBe(5);
  });

  it("errors for unknown SKU", () => {
    const v = validateRow(row({ sku: "NEW-1", price: "100", stock: "1" }), {
      mode: "PRICE_STOCK",
      existingSkus: EXISTING,
    });
    expect(v.errors.some((e) => e.includes("NEW-1") && e.includes("یافت نشد"))).toBe(true);
  });

  it("errors for missing price/stock", () => {
    const v = validateRow(row({ sku: "VB-1001" }), { mode: "PRICE_STOCK", existingSkus: EXISTING });
    expect(v.errors).toContain("قیمت (price) باید عدد باشد.");
    expect(v.errors).toContain("موجودی (stock) باید عدد باشد.");
  });
});

describe("IMPORT_COLUMNS", () => {
  it("has exactly the expected headers", () => {
    expect(IMPORT_HEADERS).toEqual([
      "sku", "name", "slug", "category", "gender", "price", "compare_price", "stock",
      "color", "material", "dimensions", "weight", "short_description", "description",
      "image_urls", "is_active", "is_featured",
    ]);
  });
  it("every column has a Persian label and example", () => {
    for (const c of IMPORT_COLUMNS) {
      expect(c.label).toBeTruthy();
      expect(c.example).toBeTruthy();
    }
  });
});
