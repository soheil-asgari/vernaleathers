# TODO — postponed items

## Security: dependency upgrades — ✅ DONE (2026-12-04)

`npm audit`: **0 vulnerabilities** (was 14: 4 moderate, 7 high, 3 critical).

Completed:
- [x] `next` 14.2.35 → **15.5.29** (backport line with all critical fixes:
      image-optimizer DoS/RCE, Server Actions DoS, cache poisoning, request
      smuggling). React 18 → **19.3.1**. `cookies()`/`headers()`/`params`/
      `searchParams` are now async — all pages/actions migrated.
- [x] `postcss` → **8.5.34** (direct dep + `"overrides": { "next": { "postcss": "$postcss" } }`
      to force it under next's own copy). Keep this override until next@16.
- [x] `zod` 3 → **4.6.7** (code already used the v4 `.issues` API — no changes needed).
- [x] `xlsx` 0.18.5 (npm, abandoned) → **SheetJS CDN build xlsx-0.20.3**
      (`https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`) — fixes prototype
      pollution + ReDoS.
- [x] `vitest` 2 → **5.1.2** (dev-only criticals: tinypool RCE, vite path traversal).
      Config moved to `vitest.config.mts` (ESM) with `pool: "vmThreads"` — the
      default "forks" pool breaks under Node 24 on Windows
      (`Cannot read properties of undefined (reading 'config')`).
- [x] `@types/react(-dom)` → v19, `vite` pinned ^7.

Verified: `npm run build` ✓ (Next 15.5.29, 42 routes) · `npm test` ✓ (66 tests) ·
`npm audit` ✓ (0 vulns, prod + dev).

## Housekeeping

- [ ] Next.js 16 upgrade (optional): postcss override becomes unnecessary and
      the admin/server-action APIs stay compatible; do it when there's time to
      re-test the whole flow.
- [ ] `eslint` 8 is EOL; eslint 9 flat-config migration is NOT required by the
      current eslint-config-next@15 (still supports eslintrc) — revisit when
      upgrading to next@16.
