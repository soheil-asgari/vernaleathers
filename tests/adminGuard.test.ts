import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Guard tests: every admin entry point must call requireAdmin() itself.
 * requireAdmin throws AdminError("UNAUTHORIZED") for anonymous sessions and
 * AdminError("FORBIDDEN") for non-ADMIN roles — verified here by mocking the
 * session layer and asserting each module's guard behavior via the shared
 * requireAdmin implementation plus static import checks.
 */

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: mocks.findUnique } },
}));
vi.mock("@/lib/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("REDIRECT");
  }),
}));

import { requireAdmin, AdminError } from "@/lib/admin";

const ADMIN_DB_USER = { id: "a1", name: "Admin", role: "ADMIN", mustChangePassword: false };
const CUSTOMER_DB_USER = { id: "c1", name: "Customer", role: "CUSTOMER", mustChangePassword: false };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("requireAdmin guard", () => {
  it("throws UNAUTHORIZED (401-equivalent) for anonymous requests", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toThrow(AdminError);
    await expect(requireAdmin()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("throws FORBIDDEN when the session user id cannot be resolved in DB", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "ghost" });
    mocks.findUnique.mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("throws FORBIDDEN (403-equivalent) for CUSTOMER-role requests", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "c1" });
    mocks.findUnique.mockResolvedValue(CUSTOMER_DB_USER);
    await expect(requireAdmin()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("returns the admin profile for ADMIN-role requests", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "a1" });
    mocks.findUnique.mockResolvedValue(ADMIN_DB_USER);
    await expect(requireAdmin()).resolves.toMatchObject({ id: "a1", role: "ADMIN" });
  });
});

describe("admin route coverage (static)", () => {
  // Every admin route handler / server action module must reference
  // requireAdmin — verified against the source files at test time.
  const fs = require("node:fs");
  const path = require("node:path");

  const ADMIN_DIR = path.resolve(__dirname, "../src/app/(admin)/admin");

  function* walk(dir: string): Generator<string> {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) yield* walk(p);
      else if (/\.(ts|tsx)$/.test(entry.name)) yield p;
    }
  }
  // console.log("admin is conect :")
  it("every admin action/route module calls requireAdmin", () => {
    const offenders: string[] = [];
    for (const file of walk(ADMIN_DIR)) {
      const src = fs.readFileSync(file, "utf8");
      const isWriteModule =
        /route\.ts$/.test(file) ||
        (/actions\.ts$/.test(file) && src.includes('"use server"')) ||
        (/(settings|export)\.ts$/.test(file) && /export\s+(async )?function/.test(src) && src.includes("@/lib/admin"));
      // Pages (server components) also guard themselves; include page.tsx too.
      const isGuardedPage = /page\.tsx$/.test(file);
      if ((isWriteModule || isGuardedPage) && !src.includes("requireAdmin")) {
        offenders.push(path.relative(ADMIN_DIR, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});
