-- Migration 016: contratos table

CREATE TABLE IF NOT EXISTS contratos (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero            TEXT UNIQUE NOT NULL,
  cliente_nombre    TEXT NOT NULL,
  cliente_id_tipo   TEXT,
  cliente_id_numero TEXT,
  descripcion       TEXT NOT NULL,
  monto             NUMERIC(12,2) NOT NULL,
  moneda            TEXT NOT NULL DEFAULT 'CRC',
  pais              TEXT NOT NULL DEFAULT 'CR',
  fecha_inicio      DATE,
  fecha_fin         DATE,
  condiciones       TEXT,
  estado            TEXT NOT NULL DEFAULT 'borrador'
                    CHECK (estado IN ('borrador', 'firmado', 'cancelado')),
  created_by        TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE contratos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read contratos"
  ON contratos FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert contratos"
  ON contratos FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update contratos"
  ON contratos FOR UPDATE TO authenticated USING (true);
