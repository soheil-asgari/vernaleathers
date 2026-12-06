import { describe, it, expect } from "vitest";
import { safeRelativeNext, resolvePostLoginRedirect } from "@/lib/redirect";

describe("safeRelativeNext", () => {
  it("accepts same-site relative paths", () => {
    expect(safeRelativeNext("/admin")).toBe("/admin");
    expect(safeRelativeNext("/products/abc?color=gold")).toBe("/products/abc?color=gold");
    expect(safeRelativeNext("/")).toBe("/");
    expect(safeRelativeNext("/admin/orders/42")).toBe("/admin/orders/42");
  });

  it("accepts undefined/empty as null (no next given)", () => {
    expect(safeRelativeNext(undefined)).toBeNull();
    expect(safeRelativeNext(null)).toBeNull();
    expect(safeRelativeNext("")).toBeNull();
  });

  it("rejects protocol-relative and backslash hosts", () => {
    expect(safeRelativeNext("//evil.example.com")).toBeNull();
    expect(safeRelativeNext("/\\evil.example.com")).toBeNull();
    expect(safeRelativeNext("\\/evil.example.com")).toBeNull();
  });

  it("rejects absolute URLs and schemes", () => {
    expect(safeRelativeNext("https://evil.example.com")).toBeNull();
    expect(safeRelativeNext("javascript:alert(1)")).toBeNull();
    expect(safeRelativeNext("http:/evil")).toBeNull();
    expect(safeRelativeNext("data:text/html,hi")).toBeNull();
  });

  it("rejects whitespace/control-char smuggling", () => {
    expect(safeRelativeNext("/\thttp://evil")).toBeNull();
    expect(safeRelativeNext("/x\nEvil: y")).toBeNull();
  });

  it("rejects paths that do not start with a slash", () => {
    expect(safeRelativeNext("admin")).toBeNull();
    expect(safeRelativeNext("https:/")).toBeNull();
  });
});

describe("resolvePostLoginRedirect", () => {
  it("uses a safe next path regardless of role", () => {
    expect(resolvePostLoginRedirect("ADMIN", "/products/1")).toBe("/products/1");
    expect(resolvePostLoginRedirect("CUSTOMER", "/cart")).toBe("/cart");
  });

  it("falls back to /admin for admins without next", () => {
    expect(resolvePostLoginRedirect("ADMIN", undefined)).toBe("/admin");
    expect(resolvePostLoginRedirect("ADMIN", "//evil.example.com")).toBe("/admin");
  });

  it("falls back to /account for customers and unknown roles", () => {
    expect(resolvePostLoginRedirect("CUSTOMER", null)).toBe("/account");
    expect(resolvePostLoginRedirect(null, "/")).toBe("/");
    expect(resolvePostLoginRedirect(undefined, "javascript:x")).toBe("/account");
  });
});
