import "server-only";

import { PrismaClient } from "@prisma/client";
import { getEnv } from "./env";

/**
 * Prisma client singleton, safe for serverless (Vercel) and dev hot reload:
 * a single instance is reused across invocations via globalThis.
 * Uses DATABASE_URL (Transaction pooler, pgbouncer=true) so connections
 * are short-lived; migrations run against DIRECT_URL separately.
 *
 * Pool sizing lives here, not only in the URL: a long-lived Node process
 * needs >1 connection (parallel queries on a page otherwise hit P2024),
 * and a remote pooler needs a generous pool_timeout.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  // Fail fast with a clear message if env vars are missing.
  getEnv();
  return new PrismaClient({
    datasources: {
      db: {
        url: withPoolParams(process.env.DATABASE_URL!),
      },
    },
  });
}

/** Ensure the connection string carries pool settings that match a remote PgBouncer. */
function withPoolParams(url: string): string {
  const u = new URL(url);
  const ensure = (key: string, value: string) => {
    if (u.searchParams.get(key) !== value) u.searchParams.set(key, value);
  };
  ensure("connection_limit", "4");
  ensure("pool_timeout", "20");
  ensure("connect_timeout", "15");
  if (u.searchParams.get("pgbouncer") === "true") ensure("statement_cache_size", "0");
  return u.toString();
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
