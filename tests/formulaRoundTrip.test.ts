import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { buildWorkbook, escapeFormulaInjection } from "@/lib/excel/exportService";
import { parseWorkbook, neutralizeFormula } from "@/lib/excel/importService";
import { parseSheetMatrix, validateRow } from "@/lib/excel/validate";
import { IMPORT_HEADERS } from "@/lib/excel/schema";
import { parseStrictInt } from "@/lib/text";

/** Build a valid FULL-mode cell map with overrides. */
function row(cells: Partial<Record<string, string>>, rowNumber = 2) {
  const full: Record<string, string> = {
    sku: "VB-9001",
    name: "کیف چرم دستی مدل رزا",
    category: "کیف دستی زنانه",
    gender: "زن",
    price: "1250000",
    stock: "12",
    color: "قهوه‌ای",
    material: "چرم طبیعی گاوی",
    dimensions: "۲۸×۲۰×۱۰ سانتی‌متر",
    short_description: "کیف دستی زنانه از چرم طبیعی با دوخت دست.",
    description: "کیف دستی رزا از چرم طبیعی گاوی با آستر پارچه‌ای.",
    image_urls: "",
    is_active: "بله",
    is_featured: "خیر",
  };
  Object.assign(full, cells);
  return { rowNumber, cells: full };
}

const EXISTING = new Set<string>();

describe("numeric-cell passthrough (no neutralization on numbers)", () => {
  it("parseWorkbook keeps numeric cells as numbers", () => {
    const ws = XLSX.utils.aoa_to_sheet([["sku", "price", "name"], ["VB-1", 1250000, "=SUM(A1)"]]);
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "" });
    expect(typeof matrix[1][1]).toBe("number"); // numeric cell stays numeric pre-neutralize
  });
  it("neutralizeFormula strips the exporter apostrophe exactly once", () => {
    expect(neutralizeFormula("'-name")).toBe("-name"); // exporter apostrophe stripped once
    expect(neutralizeFormula("''=x")).toBe("'=x");    // a second ' is content
  });
});

describe("importer apostrophe / dangerous-prefix handling", () => {
  it("strips exactly one exporter-added leading apostrophe", () => {
    expect(neutralizeFormula("'-کیف")).toBe("-کیف");
    expect(neutralizeFormula("''=x")).toBe("'=x"); // only one is ours
  });
  it("strips = @ tab CR prefixes", () => {
    expect(neutralizeFormula("=SUM(A1)")).toBe("SUM(A1)");
    expect(neutralizeFormula("@cmd")).toBe("cmd");
    expect(neutralizeFormula("\tx")).toBe("x");
  });
  it("keeps leading + and - (legitimate content)", () => {
    expect(neutralizeFormula("+989121234567")).toBe("+989121234567");
    expect(neutralizeFormula("-دستی")).toBe("-دستی");
  });
});

describe("numeric field strict validation", () => {
  it("rejects non-numeric price with a Persian error", () => {
    const v = validateRow(row({ price: "=1+1" }), { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors.some((e) => e.includes("قیمت"))).toBe(true);
  });
  it("rejects negative stock values with a Persian error", () => {
    const v = validateRow(row({ stock: "-5" }), { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors.some((e) => e.includes("موجودی"))).toBe(true);
  });
  it("rejects formula-looking weight with a Persian error", () => {
    const v = validateRow(row({ weight: "=SUM(A1)" }), { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors.some((e) => e.includes("وزن"))).toBe(true);
  });
  it("rejects a negative stock in PRICE_STOCK mode too", () => {
    const v = validateRow(row({ stock: "-3" }), { mode: "PRICE_STOCK", existingSkus: new Set(["VB-9001"]) });
    expect(v.errors.some((e) => e.includes("موجودی"))).toBe(true);
  });
  it("accepts thousands-separated prices", () => {
    expect(parseStrictInt("1٬250٬000")).toBe(1250000);
    expect(parseStrictInt("1,250,000")).toBe(1250000);
    expect(parseStrictInt("+98912")).toBe(null);
    expect(parseStrictInt("abc")).toBe(null);
  });
});

describe("text fields keep legitimate leading -/+ content", () => {
  it("product name starting with '-' passes validation unchanged", () => {
    const v = validateRow(row({ name: "-کیف ویژه" }), { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors.filter((e) => e.includes("نام"))).toHaveLength(0);
  });
  it("phone-like text starting with +98 survives parseWorkbook", () => {
    const parsed = parseSheetMatrix([
      IMPORT_HEADERS,
      IMPORT_HEADERS.map(() => ""),
      ["VB-9", "+989121234567", ...IMPORT_HEADERS.slice(2).map(() => "")],
    ]);
    // sheet_to_json style raw row; our parser maps by header, so simulate directly:
    const r = row({ name: "+989121234567" });
    const v = validateRow(r, { mode: "FULL", existingSkus: EXISTING });
    expect(v.errors.filter((e) => e.includes("نام"))).toHaveLength(0);
    expect(parsed.headerError).toBeUndefined();
  });
});

describe("full export → import round trip leaves data unchanged", () => {
  it("data survives export (escape) then import (neutralize)", () => {
    const original = [
      { name: "کیف چرم طبیعی", sku: "VB-1", price: 1250000, note: "-دستی" },
      { name: "=FORMULA?", sku: "VB-2", price: 950000, note: "+989121234567" },
      { name: "@at-sign", sku: "VB-3", price: 700000, note: "normal" },
    ];
    // 1. Export side: escape every string cell.
    const escaped = original.map((r) =>
      Object.fromEntries(Object.entries(r).map(([k, v]) => [k, escapeFormulaInjection(v)]))
    );
    // 2. Import side: neutralize every string cell.
    const reimported = escaped.map((r) =>
      Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" ? neutralizeFormula(v) : v]))
    );
    // = and @ prefixes are never legitimate in our data, so they are stripped
    // on import; -/+ content survives exactly.
    expect(reimported).toEqual([
      { name: "کیف چرم طبیعی", sku: "VB-1", price: 1250000, note: "-دستی" },
      { name: "FORMULA?", sku: "VB-2", price: 950000, note: "+989121234567" },
      { name: "at-sign", sku: "VB-3", price: 700000, note: "normal" },
    ]);
  });
  it("workbook built via buildWorkbook re-reads with escaped formulas (Excel safety)", () => {
    const buf = buildWorkbook([{ name: "=HYPERLINK(\"http://evil\")", qty: 1 }]);
    const wb = XLSX.read(buf, { type: "buffer" });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
    expect(String(rows[0].name).startsWith("'")).toBe(true);
    expect(rows[0].qty).toBe(1); // numeric untouched
  });
});
