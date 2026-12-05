# site

Add Zoo Code rule guidance here.

Rules: never edit an applied Prisma migration (always add a new one). Temporary/diagnostic files go in /tmp, never in the repo. Commit only files that belong to the current task. Each task ends with: tsc, lint, tests, next build, then commit and push.

PROJECT: Online store for men's and women's genuine leather bags.
LANGUAGE: Persian (fa-IR), full RTL. All user-facing text in Persian. Code, comments, commit messages, and variable names in English.
THEME: Black and gold luxury. Palette: background #0B0B0B, surface #151515, elevated #1E1E1E, gold primary #C9A24B, gold light #E6C877, gold dark #8A6D2B, text #F5F1E8, muted #9A9A9A. Define them as CSS variables / Tailwind tokens in one place only.
TYPOGRAPHY: Vazirmatn for body (self-hosted, not from a CDN). A refined serif display font for brand/headings where suitable. Use Persian digits in the UI via a single helper (toFa) and format prices as "۱٬۲۵۰٬۰۰۰ تومان".
PAYMENT: ZarinPal. Amounts are stored in Toman as integers. Convert to Rial only at the gateway boundary if the API requires it.
IMAGES: I will provide photos later. Use a shared <ProductImage> component that renders an elegant placeholder (dark surface, gold border, bag icon) when image is missing. Never hardcode image paths in pages.
STACK: Next.js (App Router) + TypeScript + Tailwind CSS + Prisma + PostgreSQL (SQLite allowed for local dev). Use Zod for validation. Use Server Actions or route handlers consistently.
QUALITY: Mobile-first, accessible (contrast, focus states, aria labels), SEO-ready, fast (next/image, lazy loading). No placeholder lorem ipsum: write real Persian copy.
WORKFLOW: Before each task, read this file. After each task, summarize what changed and how to run/test it. Keep a TODO.md for anything postponed.