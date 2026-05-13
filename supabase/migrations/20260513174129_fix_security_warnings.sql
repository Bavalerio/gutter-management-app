-- ── 1. Drop overly-permissive RLS policies (USING(true) / WITH CHECK(true)) ────
-- All application access goes through the server-side admin client (service_role)
-- which bypasses RLS. These policies grant blanket write access to any Supabase
-- authenticated session, which is unnecessary since the app uses Clerk for auth.

DROP POLICY IF EXISTS "Authenticated can manage asistencia"       ON public.asistencia;
DROP POLICY IF EXISTS "authenticated insert clientes"             ON public.clientes;
DROP POLICY IF EXISTS "authenticated update clientes"             ON public.clientes;
DROP POLICY IF EXISTS "Authenticated users can insert contratos"  ON public.contratos;
DROP POLICY IF EXISTS "Authenticated users can update contratos"  ON public.contratos;
DROP POLICY IF EXISTS "Authenticated can manage finanzas"         ON public.finanzas;
DROP POLICY IF EXISTS "Authenticated can manage personal"         ON public.personal;
DROP POLICY IF EXISTS "Authenticated can manage venta_audit_log"  ON public.venta_audit_log;
DROP POLICY IF EXISTS "Authenticated can manage venta_items"      ON public.venta_items;
DROP POLICY IF EXISTS "Authenticated can manage ventas"           ON public.ventas;

-- ── 2. Revoke REST API access on SECURITY DEFINER functions ─────────────────────
-- Postgres grants EXECUTE to PUBLIC by default; revoking named roles alone has no
-- effect. Revoking PUBLIC blocks all roles (anon, authenticated) from calling these
-- via /rest/v1/rpc/. The admin client (service_role) is unaffected.

REVOKE EXECUTE ON FUNCTION public.create_sale_atomic(jsonb, jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.generate_invoice_number()         FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.void_sale(uuid, text, text)       FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.void_sale(uuid, uuid, text)       FROM PUBLIC;
-- is_admin() is used in the profiles RLS policy but no Supabase-authenticated
-- sessions exist (app uses Clerk), so revoking from PUBLIC is safe.
REVOKE EXECUTE ON FUNCTION public.is_admin()                        FROM PUBLIC;

-- ── 3. Fix mutable search_path on set_updated_at ────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;
