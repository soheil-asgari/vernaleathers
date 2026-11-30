-- Enable Row Level Security on every table in the public schema and create
-- NO policies for anon/authenticated roles. The Supabase public REST/Realtime
-- APIs then cannot read or write any data.
--
-- Our application server connects via Prisma as the `postgres` role, which
-- owns the tables and therefore bypasses RLS (BYPASSRLS-equivalent as owner).
--
-- Note: this migration is written defensively — it locks down whatever
-- tables currently exist, plus the known Prisma models. Re-run manually for
-- newly added tables, or add a matching block here.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'User','OtpCode','Setting','Category','Product','ProductImage',
    'ProductVariant','Address','Cart','CartItem','Order','OrderItem',
    'Payment','DiscountCode','ImportLog','AuditLog'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables
               WHERE table_schema = 'public' AND table_name = t) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
      -- belt-and-suspenders: FORCE RLS even for the table owner's non-server
      -- contexts is NOT used, because our Prisma connections use the owner
      -- (postgres) role and must bypass RLS.
    END IF;
  END LOOP;
END $$;

-- Also enable RLS on any other table that might appear in public (defensive).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN (
        'User','OtpCode','Setting','Category','Product','ProductImage',
        'ProductVariant','Address','Cart','CartItem','Order','OrderItem',
        'Payment','DiscountCode','ImportLog','AuditLog'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
  END LOOP;
END $$;

-- Explicitly REVOKE default grants from anon/authenticated on public schema
-- tables (Supabase grants USAGE on schema public to these roles by default).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;

-- Prevent new tables from automatically granting access to these roles.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
