# TODO — postponed items

## Security: dependency upgrades (from `npm audit`, 2026-12-04)

`npm audit` reports 14 vulnerabilities (4 moderate, 7 high, 3 critical).
Dev-only ones (vitest/tinypool/vite/esbuild, eslint-config-next/glob/minimatch)
never reach the production server — not urgent.

**Production-relevant (ship to the server) — schedule these:**

- [ ] `next` → upgrade to 15.x/16.x (breaking: App Router API changes, middleware
      rename to proxy). Fixes the critical set: image-optimizer DoS/RCE
      (GHSA-9g9p-9gw9-jx7f, GHSA-2xp9-vwfh-vxw4, GHSA-2464-fhr4-w9xw),
      Server Actions DoS, cache poisoning, request smuggling. Mitigations until
      then: nginx blocks `_next/image` abuse is NOT in place — consider
      rate-limiting `/_next/image` and confirming `remotePatterns` stays empty
      (next.config.mjs defines none, so only local uploads are optimizable).
- [ ] `postcss` → pinned via next; resolved automatically by the next upgrade.
- [ ] `zod` ^3.23.8 → 4.x (breaking: `.errors` → `.issues` etc.). Memory-exhaustion
      fix GHSA-mrhx-c7xc-m3w5. Audit `src/lib/validation.ts` on upgrade.
- [ ] `xlsx` 0.18.5 → migrate to the maintained `xlsx` from SheetJS CDN or
      `exceljs`. Prototype pollution + ReDoS (GHSA-4r6h-8v6p-xvw6), no fix in
      the npm version. Used by src/lib/excel/* for admin import/export —
      input is admin-only, so exposure is limited to authenticated admins.

## Housekeeping

- [ ] `eslint` 8.x is EOL; upgrade to eslint 9 flat config together with
      `eslint-config-next` (blocked on the next.js major upgrade above).
