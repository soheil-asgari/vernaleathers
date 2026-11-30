import { prisma } from "./prisma";
import { getCurrentUser } from "./session";
import { Role } from "./constants";

/**
 * Server-side admin guard — verifies session AND role ADMIN from the DB.
 * Used at the top of every admin page and server action (defense in depth
 * against the middleware being bypassed).
 */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AdminError("UNAUTHORIZED");
  }
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser || dbUser.role !== Role.ADMIN) {
    throw new AdminError("FORBIDDEN");
  }
  if (dbUser.mustChangePassword) {
    // Force the seeded initial password to be changed before any admin action.
    const { redirect } = await import("next/navigation");
    redirect("/account/change-password?forced=1");
  }
  return { id: dbUser.id, name: dbUser.name, role: dbUser.role };
}

/** Non-throwing variant for server components (redirect instead). */
export async function getAdmin(): Promise<{ id: string; name: string; role: string } | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser || dbUser.role !== Role.ADMIN) return null;
  return { id: dbUser.id, name: dbUser.name, role: dbUser.role };
}

export class AdminError extends Error {
  constructor(public code: "UNAUTHORIZED" | "FORBIDDEN") {
    super(code);
  }
}

/**
 * Record an AuditLog entry for every admin write action.
 * `diff` is a JSON string of before/after (optional).
 * The diff is REDACTED before persistence: passwords, hashes, tokens, OTP
 * codes, API keys and card data never reach the audit table.
 */
export async function audit(
  adminId: string,
  action: string,
  entity: string,
  entityId: string,
  diff?: unknown
) {
  const { redact } = await import("./redact");
  await prisma.auditLog.create({
    data: {
      adminId,
      action,
      entity,
      entityId,
      diff: diff === undefined ? null : safeJson(redact(diff)),
    },
  });
}

function safeJson(value: unknown): string | null {
  try {
    return value === undefined ? null : JSON.stringify(value);
  } catch {
    return null;
  }
}
