-- Migration 004: Finance table + balance view

CREATE TABLE IF NOT EXISTS finanzas (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo         TEXT NOT NULL CHECK (tipo IN ('ingreso', 'egreso')),
  monto        NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  descripcion  TEXT NOT NULL,
  categoria    TEXT,
  fecha        DATE NOT NULL DEFAULT CURRENT_DATE,
  moneda       TEXT NOT NULL DEFAULT 'CRC' CHECK (moneda IN ('CRC', 'USD')),
  pais         TEXT NOT NULL DEFAULT 'CR' CHECK (pais IN ('CR', 'PA')),
  venta_id     UUID REFERENCES ventas(id) ON DELETE SET NULL,
  created_by   UUID REFERENCES profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Balance view separated by country and currency
-- Application reads this instead of computing SUM inline
CREATE OR REPLACE VIEW balance_actual AS
SELECT
  pais,
  moneda,
  COALESCE(SUM(monto) FILTER (WHERE tipo = 'ingreso'), 0) AS total_ingresos,
  COALESCE(SUM(monto) FILTER (WHERE tipo = 'egreso'),  0) AS total_egresos,
  COALESCE(
    SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE -monto END),
    0
  ) AS balance
FROM finanzas
GROUP BY pais, moneda;

-- Monthly summary view for reports
CREATE OR REPLACE VIEW resumen_mensual AS
SELECT
  DATE_TRUNC('month', fecha) AS mes,
  pais,
  moneda,
  tipo,
  COUNT(*) AS num_transacciones,
  SUM(monto) AS total
FROM finanzas
GROUP BY DATE_TRUNC('month', fecha), pais, moneda, tipo
ORDER BY mes DESC;

-- RLS
ALTER TABLE finanzas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage finanzas"
  ON finanzas FOR ALL TO authenticated USING (true) WITH CHECK (true);
