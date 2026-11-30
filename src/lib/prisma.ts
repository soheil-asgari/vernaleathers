import { PrismaClient } from "@prisma/client";
import { getEnv } from "./env";

/**
 * Prisma client singleton, safe for serverless (Vercel) and dev hot reload:
 * a single instance is reused across invocations via globalThis.
 * Uses DATABASE_URL (Transaction pooler, pgbouncer=true) so connections
 * are short-lived; migrations run against DIRECT_URL separately.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  // Fail fast with a clear message if env vars are missing.
  getEnv();
  return new PrismaClient();
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
