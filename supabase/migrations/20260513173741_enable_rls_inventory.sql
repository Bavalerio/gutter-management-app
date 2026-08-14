-- Enable Row Level Security on inventory tables.
-- All application access goes through server-side Drizzle ORM (superuser role),
-- which bypasses RLS. No permissive policies are needed; this blocks any direct
-- REST API access via anon/authenticated roles.

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_changes ENABLE ROW LEVEL SECURITY;
