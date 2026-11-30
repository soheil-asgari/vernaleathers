import * as XLSX from "xlsx";

/**
 * Neutralize Excel/CSV formula injection: any cell string starting with
 * =, +, -, @, tab or CR gets a leading apostrophe so Excel/Sheets treat it
 * as literal text instead of a formula.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function escapeFormulaInjection(value: unknown): unknown {
  if (typeof value === "string" && FORMULA_START.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Build an Excel workbook buffer from rows (array of objects).
 * Chunked into sheets of at most EXCEL_SHEET_MAX_ROWS so huge exports stay
 * within serverless memory/time limits; callers stream the response.
 */
export const EXCEL_SHEET_MAX_ROWS = 10_000;

export function buildWorkbook(rows: Record<string, unknown>[]): Buffer {
  const chunks: Record<string, unknown>[][] = [];
  for (let i = 0; i < rows.length; i += EXCEL_SHEET_MAX_ROWS) {
    chunks.push(rows.slice(i, i + EXCEL_SHEET_MAX_ROWS));
  }
  const wb = XLSX.utils.book_new();
  if (chunks.length === 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{}]), "Sheet1");
  } else {
    chunks.forEach((chunk, i) => {
      // Escape every cell string against formula injection before writing.
      const safe = chunk.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([k, v]) => [k, escapeFormulaInjection(v)])
        )
      );
      const ws = XLSX.utils.json_to_sheet(safe);
      XLSX.utils.book_append_sheet(wb, ws, chunks.length > 1 ? `Page${i + 1}` : "Sheet1");
    });
  }
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

/** Content-Disposition headers for a generated Excel file. */
export function excelResponseHeaders(fileName: string): HeadersInit {
  return {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${fileName}"`,
    "Cache-Control": "no-store",
  };
}

const LATIN = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const PERSIAN = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

/** Convert Persian/Arabic digits in user input back to Latin digits (search helpers). */
export function toLatinDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (d) => {
    const i = PERSIAN.indexOf(d);
    return i >= 0 ? LATIN[i] : d;
  });
}
