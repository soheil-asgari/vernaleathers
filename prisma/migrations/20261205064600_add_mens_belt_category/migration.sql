-- Add "کمربند" (belt) as a subcategory of "کیف مردانه".
-- Data-only migration: no schema change. Idempotent — safe to re-run.
-- If the parent does not exist yet (fresh DB before seed), nothing is inserted;
-- prisma/seed.ts creates the same category afterwards.
INSERT INTO "Category" ("id", "name", "slug", "parentId", "sortOrder")
SELECT
  gen_random_uuid()::text,
  'کمربند',
  'mens-belt',
  c."id",
  COALESCE((SELECT MAX("sortOrder") FROM "Category"), -1) + 1
FROM "Category" c
WHERE c."slug" = 'mens-bags'
ON CONFLICT ("slug") DO NOTHING;
