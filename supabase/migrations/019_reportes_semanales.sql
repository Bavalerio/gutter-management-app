-- Weekly report history table
CREATE TABLE reportes_semanales (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start          DATE        NOT NULL UNIQUE,
  week_end            DATE        NOT NULL,
  -- Sales aggregates
  num_ventas          INTEGER     NOT NULL DEFAULT 0,
  total_ventas_crc    NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_ventas_usd    NUMERIC(14,2) NOT NULL DEFAULT 0,
  -- Payroll aggregates (split by currency)
  num_empleados       INTEGER     NOT NULL DEFAULT 0,
  total_salarios_crc  NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_salarios_usd  NUMERIC(14,2) NOT NULL DEFAULT 0,
  -- Full snapshot for drill-down
  detalle             JSONB       NOT NULL DEFAULT '{}',
  -- Meta
  created_by          TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for monthly/yearly GROUP BY queries
CREATE INDEX idx_reportes_week_start ON reportes_semanales (week_start);

-- RLS: table is written server-side (service role bypasses RLS).
-- Authenticated users can read historical reports.
ALTER TABLE reportes_semanales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated users can read reports"
  ON reportes_semanales FOR SELECT
  TO authenticated
  USING (true);
