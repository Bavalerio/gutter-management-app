-- Migration 20261224204439: Salary advances (adelantos de salario)
-- An advance is a punctual, dated payment to an employee. It is discounted in
-- full from the Mon–Sat week its `fecha` falls into. Each advance owns exactly
-- one linked `egreso` row in `finanzas` (created/updated by the app in the same
-- transaction); deleting the advance cascades to that ledger row.

CREATE TABLE IF NOT EXISTS adelantos_salario (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  personal_id  UUID NOT NULL REFERENCES personal(id) ON DELETE CASCADE,
  monto        NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  moneda       TEXT NOT NULL DEFAULT 'CRC' CHECK (moneda IN ('CRC', 'USD')),
  pais         TEXT NOT NULL DEFAULT 'CR'  CHECK (pais   IN ('CR', 'PA')),
  fecha        DATE NOT NULL DEFAULT CURRENT_DATE,
  nota         TEXT,
  created_by   TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Weekly payroll lookup: advances for a set of employees within a date range.
CREATE INDEX IF NOT EXISTS adelantos_salario_personal_fecha_idx
  ON adelantos_salario (personal_id, fecha);

-- Link ledger entries to the advance that generated them.
ALTER TABLE finanzas
  ADD COLUMN IF NOT EXISTS adelanto_id UUID REFERENCES adelantos_salario(id) ON DELETE CASCADE;

-- One ledger row per advance. Also serves as the FK index so the cascading
-- delete from adelantos_salario does not seq-scan finanzas.
CREATE UNIQUE INDEX IF NOT EXISTS finanzas_adelanto_id_key
  ON finanzas (adelanto_id);

-- RLS: all app access goes through server-side Drizzle (bypasses RLS) and auth
-- is Clerk, not Supabase. Following 20260513174129_fix_security_warnings.sql,
-- RLS is enabled with NO permissive policy so the table is not reachable via
-- the anon/authenticated REST API.
ALTER TABLE adelantos_salario ENABLE ROW LEVEL SECURITY;
