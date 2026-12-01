/**
 * Client-safe environment values. Only NEXT_PUBLIC_* variables (inlined by
 * the Next.js build) may be read here — never secrets or DATABASE_URL.
 * Server-side validation lives in env.ts (server-only).
 */

export const clientEnv = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  stage: (process.env.NEXT_PUBLIC_ENV === "production" ? "production" : "staging") as
    | "staging"
    | "production",
} as const;
