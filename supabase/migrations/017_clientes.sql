-- Migration 017: tabla clientes + FK en ventas
-- Permite mantener un registro de clientes para búsqueda en facturas y contacto futuro

CREATE TABLE clientes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      TEXT NOT NULL,
  telefono    TEXT,
  email       TEXT,
  pais        TEXT NOT NULL DEFAULT 'CR',
  id_tipo     TEXT,          -- cedula, ruc, pasaporte
  id_numero   TEXT,
  notas       TEXT,
  activo      BOOLEAN NOT NULL DEFAULT TRUE,
  created_by  TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read clientes"  ON clientes FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "authenticated insert clientes" ON clientes FOR INSERT TO authenticated WITH CHECK (TRUE);
CREATE POLICY "authenticated update clientes" ON clientes FOR UPDATE TO authenticated USING (TRUE);

-- Enlace opcional en ventas (nullable para mantener compatibilidad con ventas existentes)
ALTER TABLE ventas ADD COLUMN cliente_id UUID REFERENCES clientes(id) ON DELETE SET NULL;

-- Índice para búsqueda rápida
CREATE INDEX idx_clientes_nombre ON clientes USING gin(to_tsvector('spanish', nombre));
CREATE INDEX idx_clientes_activo  ON clientes (activo);
