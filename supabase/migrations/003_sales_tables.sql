-- Migration 003: Sales tables
-- ventas (header) + venta_items (line items)

CREATE SEQUENCE IF NOT EXISTS factura_seq START 1;

CREATE TABLE IF NOT EXISTS ventas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_factura  TEXT UNIQUE NOT NULL,
  fecha           DATE NOT NULL DEFAULT CURRENT_DATE,
  cliente_nombre  TEXT,
  cliente_tel     TEXT,
  subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  total           NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  moneda          TEXT NOT NULL DEFAULT 'CRC' CHECK (moneda IN ('CRC', 'USD')),
  pais            TEXT NOT NULL DEFAULT 'CR' CHECK (pais IN ('CR', 'PA')),
  notas           TEXT,
  created_by      UUID REFERENCES profiles(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS venta_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venta_id        UUID NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  item_type       TEXT NOT NULL CHECK (item_type IN ('lamina', 'tornillo', 'duretane', 'herramienta', 'servicio')),
  item_id         UUID,
  descripcion     TEXT NOT NULL,
  cantidad        NUMERIC(10,2) NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal        NUMERIC(12,2) GENERATED ALWAYS AS (cantidad * precio_unitario) STORED
);

-- Helper function to generate invoice numbers: F-2025-0001
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TEXT AS $$
DECLARE
  year TEXT;
  seq  INTEGER;
BEGIN
  year := TO_CHAR(NOW(), 'YYYY');
  seq  := NEXTVAL('factura_seq');
  RETURN 'F-' || year || '-' || LPAD(seq::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- RLS
ALTER TABLE ventas ENABLE ROW LEVEL SECURITY;
ALTER TABLE venta_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage ventas"
  ON ventas FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated can manage venta_items"
  ON venta_items FOR ALL TO authenticated USING (true) WITH CHECK (true);
