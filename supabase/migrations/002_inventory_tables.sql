-- Migration 002: Inventory tables
-- Four entity types: laminas, tornillos, duretanes, herramientas

CREATE TABLE IF NOT EXISTS laminas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_calibre    TEXT NOT NULL,
  ancho           SMALLINT NOT NULL CHECK (ancho IN (91, 122)),
  largo           NUMERIC(6,2) NOT NULL CHECK (largo > 0),
  cantidad        INTEGER NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_unitario NUMERIC(12,2),
  notas           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tornillos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo            TEXT NOT NULL CHECK (tipo IN ('madera', 'metal')),
  longitud        NUMERIC(5,2) NOT NULL CHECK (longitud > 0),
  cantidad        INTEGER NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_unitario NUMERIC(12,2),
  notas           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS duretanes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo            TEXT NOT NULL,
  cantidad        INTEGER NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_unitario NUMERIC(12,2),
  notas           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS herramientas (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     TEXT NOT NULL,
  estado     TEXT NOT NULL DEFAULT 'bueno' CHECK (estado IN ('bueno', 'regular', 'dañado')),
  cantidad   INTEGER NOT NULL DEFAULT 1 CHECK (cantidad >= 0),
  notas      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update updated_at on row modification
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_laminas_updated_at
  BEFORE UPDATE ON laminas
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_tornillos_updated_at
  BEFORE UPDATE ON tornillos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_duretanes_updated_at
  BEFORE UPDATE ON duretanes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_herramientas_updated_at
  BEFORE UPDATE ON herramientas
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- RLS: authenticated users can read and write all inventory
ALTER TABLE laminas ENABLE ROW LEVEL SECURITY;
ALTER TABLE tornillos ENABLE ROW LEVEL SECURITY;
ALTER TABLE duretanes ENABLE ROW LEVEL SECURITY;
ALTER TABLE herramientas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage laminas"
  ON laminas FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated can manage tornillos"
  ON tornillos FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated can manage duretanes"
  ON duretanes FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated can manage herramientas"
  ON herramientas FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Low stock thresholds (informational, used by application)
-- laminas: < 10 units
-- tornillos: < 50 units
-- duretanes: < 2 units
-- herramientas: tracked by estado, not quantity threshold
