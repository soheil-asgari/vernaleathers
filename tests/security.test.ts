import { describe, it, expect } from "vitest";
import { escapeFormulaInjection, buildWorkbook } from "@/lib/excel/exportService";
import { neutralizeFormula } from "@/lib/excel/importService";
import { isTransitionAllowed, ALLOWED_TRANSITIONS, STOCK_RELEASING_STATUSES } from "@/lib/orderStatus";
import { redact } from "@/lib/redact";
import * as XLSX from "xlsx";

describe("Excel formula injection escaping (exports)", () => {
  it.each(["=SUM(A1)", "+1", "-CMD", "@x", "\tTAB", "\rCR"])(
    "prefixes a dangerous cell (%s) with an apostrophe",
    (cell) => {
      const out = escapeFormulaInjection(cell);
      expect(String(out).startsWith("'")).toBe(true);
    }
  );
  it("leaves safe cells untouched", () => {
    expect(escapeFormulaInjection("کیف چرم")).toBe("کیف چرم");
    expect(escapeFormulaInjection("123")).toBe("123");
    expect(escapeFormulaInjection(1250)).toBe(1250);
    expect(escapeFormulaInjection(null)).toBe(null);
  });
  it("escapes dangerous cells inside buildWorkbook output", () => {
    const buf = buildWorkbook([{ name: "=HYPERLINK(\"http://evil\")", qty: 1 }]);
    const wb = XLSX.read(buf, { type: "buffer" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);
    expect(rows[0].name.startsWith("'")).toBe(true);
  });
});

describe("Import neutralization", () => {
  it("strips formula-leading characters from imported cells", () => {
    expect(neutralizeFormula("=1+1")).toBe("1+1");
    expect(neutralizeFormula("@cmd")).toBe("cmd");
    expect(neutralizeFormula("\tmalicious")).toBe("malicious");
    expect(neutralizeFormula("\r\nbad")).toBe("bad");
    // + and - are legitimate content; kept and escaped again on export.
    expect(neutralizeFormula("+98912")).toBe("+98912");
    expect(neutralizeFormula("-5")).toBe("-5");
  });
  it("keeps normal values", () => {
    expect(neutralizeFormula("کیف چرم دستی")).toBe("کیف چرم دستی");
  });
});

describe("Order status transition map", () => {
  it("allows the happy path", () => {
    expect(isTransitionAllowed("PENDING", "PAID")).toBe(true);
    expect(isTransitionAllowed("PAID", "PROCESSING")).toBe(true);
    expect(isTransitionAllowed("PROCESSING", "SHIPPED")).toBe(true);
    expect(isTransitionAllowed("SHIPPED", "DELIVERED")).toBe(true);
  });
  it("allows cancellation/refund from paid stages", () => {
    expect(isTransitionAllowed("PAID", "CANCELLED")).toBe(true);
    expect(isTransitionAllowed("PROCESSING", "REFUNDED")).toBe(true);
    expect(isTransitionAllowed("DELIVERED", "REFUNDED")).toBe(true);
  });
  it("blocks invalid transitions", () => {
    expect(isTransitionAllowed("DELIVERED", "PENDING")).toBe(false);
    expect(isTransitionAllowed("CANCELLED", "SHIPPED")).toBe(false);
    expect(isTransitionAllowed("REFUNDED", "PAID")).toBe(false);
    expect(isTransitionAllowed("PENDING", "SHIPPED")).toBe(false);
    expect(isTransitionAllowed("UNKNOWN", "PAID")).toBe(false);
  });
  it("terminal statuses allow no transitions", () => {
    for (const t of ["CANCELLED", "REFUNDED"]) {
      expect(ALLOWED_TRANSITIONS[t]).toHaveLength(0);
    }
  });
  it("stock-releasing statuses are exactly CANCELLED and REFUNDED", () => {
    expect(STOCK_RELEASING_STATUSES).toEqual(["CANCELLED", "REFUNDED"]);
  });
});

describe("AuditLog redaction", () => {
  it("redacts sensitive keys recursively", () => {
    const diff = {
      before: { passwordHash: "bcrypt-hash", smsApiKey: "abc123", note: "ok" },
      after: { token: "jwt-token-value", cardPan: "6037-9975-1234-5678" },
    };
    const out = redact(diff) as Record<string, Record<string, string>>;
    expect(out.before.passwordHash).toBe("[REDACTED]");
    expect(out.before.smsApiKey).toBe("[REDACTED]");
    expect(out.before.note).toBe("ok");
    expect(out.after.token).toBe("[REDACTED]");
    expect(out.after.cardPan).toBe("[REDACTED]");
  });
  it("redacts OTP-like nested values and long tokens by value", () => {
    const out = redact({ nested: { otpCode: "123456" }, blob: "eyJhbGciOiJIUzI1NiJ9.payload.signature" }) as Record<string, unknown>;
    expect(out.nested).toEqual({ otpCode: "[REDACTED]" });
    expect(out.blob).toBe("[REDACTED]");
  });
  it("does not mutate safe Persian content", () => {
    expect(redact({ name: "کیف چرم", total: 1500 })).toEqual({ name: "کیف چرم", total: 1500 });
  });
  it("handles arrays and non-string scalars", () => {
    const out = redact([{ password: "x" }, 5, null, "text"]) as unknown[];
    expect(out[0]).toEqual({ password: "[REDACTED]" });
    expect(out[1]).toBe(5);
    expect(out[2]).toBe(null);
    expect(out[3]).toBe("text");
  });
});
