-- 022_unified_inventory.sql
-- Unifies 9 separate inventory tables into a single inventory_items table.

-- ── 1. Create inventory_items ─────────────────────────────────────────────────
CREATE TABLE inventory_items (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  categoria   text        NOT NULL CHECK (categoria IN (
                'lamina','tornillo','duretane','herramienta',
                'canoa','bajante','cumbrera','cono','otro_material'
              )),
  nombre      text        NOT NULL,
  cantidad    numeric(12,2) NOT NULL DEFAULT 0,
  precio      numeric(12,2),
  atributos   jsonb       NOT NULL DEFAULT '{}',
  notas       text,
  created_by  text        REFERENCES profiles(id) ON DELETE SET NULL,
  updated_by  text        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX inventory_items_categoria_idx ON inventory_items (categoria);

-- ── 2. Create inventory_changes ───────────────────────────────────────────────
CREATE TABLE inventory_changes (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id     uuid        NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  changed_by  text        REFERENCES profiles(id) ON DELETE SET NULL,
  accion      text        NOT NULL CHECK (accion IN ('crear','actualizar','eliminar')),
  snapshot    jsonb       NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX inventory_changes_item_id_idx ON inventory_changes (item_id);

-- ── 3. Migrate data from old tables (preserving original UUIDs) ───────────────

-- laminas
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'lamina',
  tipo_calibre || ' ' || ancho || 'cm x ' || largo || 'm',
  cantidad::numeric,
  precio_unitario::numeric,
  jsonb_build_object('tipo_calibre', tipo_calibre, 'ancho', ancho::int, 'largo', largo::float8),
  notas,
  created_by,
  created_at,
  updated_at
FROM laminas;

-- tornillos
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'tornillo',
  'Tornillo ' || tipo || ' ' || longitud || '"',
  cantidad::numeric,
  precio_unitario::numeric,
  jsonb_build_object('tipo', tipo, 'longitud', longitud::float8),
  notas,
  created_by,
  created_at,
  updated_at
FROM tornillos;

-- duretanes
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'duretane',
  tipo,
  cantidad::numeric,
  precio_unitario::numeric,
  jsonb_build_object('tipo', tipo),
  notas,
  created_by,
  created_at,
  updated_at
FROM duretanes;

-- herramientas
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'herramienta',
  nombre,
  cantidad::numeric,
  NULL,
  jsonb_build_object('estado', estado),
  notas,
  created_by,
  created_at,
  updated_at
FROM herramientas;

-- canoas
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'canoa',
  'Canoa ' || calibre || ' ' || tamano_pulgadas || '"',
  cantidad::numeric,
  precio_por_metro::numeric,
  jsonb_build_object('calibre', calibre, 'tamano_pulgadas', tamano_pulgadas::float8, 'longitud', longitud::float8),
  notas,
  created_by,
  created_at,
  updated_at
FROM canoas;

-- bajantes
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'bajante',
  'Bajante ' || tipo || ' ' || calibre || ' ' || tamano_pulgadas || '"',
  cantidad::numeric,
  precio_por_metro::numeric,
  jsonb_build_object('tipo', tipo, 'calibre', calibre, 'tamano_pulgadas', tamano_pulgadas::float8, 'longitud', longitud::float8),
  notas,
  created_by,
  created_at,
  updated_at
FROM bajantes;

-- cumbreras
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'cumbrera',
  'Cumbrera ' || calibre || ' ' || tamano_pulgadas || '"',
  cantidad::numeric,
  precio_por_metro::numeric,
  jsonb_build_object('calibre', calibre, 'tamano_pulgadas', tamano_pulgadas::float8, 'longitud', longitud::float8),
  notas,
  created_by,
  created_at,
  updated_at
FROM cumbreras;

-- conos
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'cono',
  'Cono ' || longitud || 'm',
  cantidad::numeric,
  precio_por_metro::numeric,
  jsonb_build_object('longitud', longitud::float8),
  notas,
  created_by,
  created_at,
  updated_at
FROM conos;

-- otros_materiales
INSERT INTO inventory_items (id, categoria, nombre, cantidad, precio, atributos, notas, created_by, created_at, updated_at)
SELECT
  id,
  'otro_material',
  descripcion,
  cantidad::numeric,
  precio_por_metro::numeric,
  jsonb_strip_nulls(jsonb_build_object('calibre', calibre, 'tamano_pulgadas', tamano_pulgadas::float8, 'longitud', longitud::float8)),
  notas,
  created_by,
  created_at,
  updated_at
FROM otros_materiales;

-- ── 4. Drop old tables ────────────────────────────────────────────────────────
DROP TABLE laminas;
DROP TABLE tornillos;
DROP TABLE duretanes;
DROP TABLE herramientas;
DROP TABLE canoas;
DROP TABLE bajantes;
DROP TABLE cumbreras;
DROP TABLE conos;
DROP TABLE otros_materiales;
