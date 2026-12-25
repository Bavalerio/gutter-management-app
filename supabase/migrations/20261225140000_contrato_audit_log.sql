-- Audit trail for contratos: who changed which field, from what, to what, and when.
-- Mirrors venta_audit_log. Rows are written by the app (server-side Drizzle).

CREATE TABLE IF NOT EXISTS public.contrato_audit_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id     UUID NOT NULL REFERENCES public.contratos(id) ON DELETE CASCADE,
  modificado_por  TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  modificado_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  campo           TEXT NOT NULL,
  valor_anterior  TEXT,
  valor_nuevo     TEXT
);

CREATE INDEX IF NOT EXISTS contrato_audit_log_contrato_idx
  ON public.contrato_audit_log (contrato_id, modificado_at DESC);

-- Same policy as the other tables: RLS on, no permissive policy, so it is not
-- reachable through the anon/authenticated REST API.
ALTER TABLE public.contrato_audit_log ENABLE ROW LEVEL SECURITY;
