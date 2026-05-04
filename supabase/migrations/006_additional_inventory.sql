-- Migration 006: Additional inventory categories + service types

-- Drop first so re-runs are safe
DROP TABLE IF EXISTS otros_materiales CASCADE;
DROP TABLE IF EXISTS conos          CASCADE;
DROP TABLE IF EXISTS cumbreras      CASCADE;
DROP TABLE IF EXISTS bajantes       CASCADE;
DROP TABLE IF EXISTS canoas         CASCADE;

CREATE TABLE canoas (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  calibre          TEXT NOT NULL,
  tamano_pulgadas  NUMERIC(5,2) NOT NULL CHECK (tamano_pulgadas > 0),
  longitud         NUMERIC(6,2) NOT NULL CHECK (longitud > 0),
  cantidad         NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_por_metro NUMERIC(12,2),
  notas            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE bajantes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo             TEXT NOT NULL CHECK (tipo IN ('rectangular', 'circular')),
  calibre          TEXT NOT NULL,
  tamano_pulgadas  NUMERIC(5,2) NOT NULL CHECK (tamano_pulgadas > 0),
  longitud         NUMERIC(6,2) NOT NULL CHECK (longitud > 0),
  cantidad         NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_por_metro NUMERIC(12,2),
  notas            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cumbreras (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  calibre          TEXT NOT NULL,
  tamano_pulgadas  NUMERIC(5,2) NOT NULL CHECK (tamano_pulgadas > 0),
  longitud         NUMERIC(6,2) NOT NULL CHECK (longitud > 0),
  cantidad         NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_por_metro NUMERIC(12,2),
  notas            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE conos (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  longitud         NUMERIC(6,2) NOT NULL CHECK (longitud > 0),
  cantidad         NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_por_metro NUMERIC(12,2),
  notas            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE otros_materiales (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  descripcion      TEXT NOT NULL,
  calibre          TEXT,
  tamano_pulgadas  NUMERIC(5,2),
  longitud         NUMERIC(6,2),
  cantidad         NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio_por_metro NUMERIC(12,2),
  notas            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Triggers updated_at
CREATE TRIGGER trg_canoas_updated_at
  BEFORE UPDATE ON canoas FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_bajantes_updated_at
  BEFORE UPDATE ON bajantes FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_cumbreras_updated_at
  BEFORE UPDATE ON cumbreras FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_conos_updated_at
  BEFORE UPDATE ON conos FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_otros_materiales_updated_at
  BEFORE UPDATE ON otros_materiales FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- RLS
ALTER TABLE canoas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE bajantes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE cumbreras       ENABLE ROW LEVEL SECURITY;
ALTER TABLE conos           ENABLE ROW LEVEL SECURITY;
ALTER TABLE otros_materiales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage canoas"
  ON canoas FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can manage bajantes"
  ON bajantes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can manage cumbreras"
  ON cumbreras FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can manage conos"
  ON conos FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can manage otros_materiales"
  ON otros_materiales FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Update venta_items CHECK constraint to include new types
ALTER TABLE venta_items DROP CONSTRAINT IF EXISTS venta_items_item_type_check;
ALTER TABLE venta_items ADD CONSTRAINT venta_items_item_type_check
  CHECK (item_type IN (
    'lamina', 'tornillo', 'duretane', 'herramienta',
    'canoa', 'bajante', 'cumbrera', 'cono', 'otro_material',
    'soldadura', 'remodelacion', 'servicio'
  ));

-- Recreate create_sale_atomic to handle all physical types
CREATE OR REPLACE FUNCTION create_sale_atomic(
  p_venta  JSONB,
  p_items  JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_venta_id      UUID;
  v_item          JSONB;
  v_item_type     TEXT;
  v_item_id       UUID;
  v_cantidad      NUMERIC;
  v_num_factura   TEXT;
  v_total         NUMERIC;
  v_moneda        TEXT;
  v_pais          TEXT;
  v_created_by    UUID;
BEGIN
  v_num_factura := public.generate_invoice_number();
  v_total       := (p_venta->>'total')::NUMERIC;
  v_moneda      := COALESCE(p_venta->>'moneda', 'CRC');
  v_pais        := COALESCE(p_venta->>'pais', 'CR');
  v_created_by  := (p_venta->>'created_by')::UUID;

  INSERT INTO public.ventas (
    numero_factura, fecha, cliente_nombre, cliente_tel,
    subtotal, total, moneda, pais, notas, created_by
  )
  VALUES (
    v_num_factura,
    COALESCE((p_venta->>'fecha')::DATE, CURRENT_DATE),
    NULLIF(p_venta->>'cliente_nombre', ''),
    NULLIF(p_venta->>'cliente_tel', ''),
    (p_venta->>'subtotal')::NUMERIC,
    v_total,
    v_moneda,
    v_pais,
    NULLIF(p_venta->>'notas', ''),
    v_created_by
  )
  RETURNING id INTO v_venta_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := v_item->>'item_type';
    v_cantidad  := (v_item->>'cantidad')::NUMERIC;
    v_item_id   := NULLIF(v_item->>'item_id', '')::UUID;

    INSERT INTO public.venta_items (venta_id, item_type, item_id, descripcion, cantidad, precio_unitario)
    VALUES (
      v_venta_id, v_item_type, v_item_id,
      v_item->>'descripcion',
      v_cantidad,
      (v_item->>'precio_unitario')::NUMERIC
    );

    IF v_item_type = 'lamina' AND v_item_id IS NOT NULL THEN
      UPDATE public.laminas SET cantidad = cantidad - v_cantidad::INTEGER
        WHERE id = v_item_id AND cantidad >= v_cantidad::INTEGER;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para lámina ID: %', v_item_id; END IF;

    ELSIF v_item_type = 'tornillo' AND v_item_id IS NOT NULL THEN
      UPDATE public.tornillos SET cantidad = cantidad - v_cantidad::INTEGER
        WHERE id = v_item_id AND cantidad >= v_cantidad::INTEGER;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para tornillo ID: %', v_item_id; END IF;

    ELSIF v_item_type = 'duretane' AND v_item_id IS NOT NULL THEN
      UPDATE public.duretanes SET cantidad = cantidad - v_cantidad::INTEGER
        WHERE id = v_item_id AND cantidad >= v_cantidad::INTEGER;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para duretane ID: %', v_item_id; END IF;

    ELSIF v_item_type = 'canoa' AND v_item_id IS NOT NULL THEN
      UPDATE public.canoas SET cantidad = cantidad - v_cantidad
        WHERE id = v_item_id AND cantidad >= v_cantidad;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para canoa ID: %', v_item_id; END IF;

    ELSIF v_item_type = 'bajante' AND v_item_id IS NOT NULL THEN
      UPDATE public.bajantes SET cantidad = cantidad - v_cantidad
        WHERE id = v_item_id AND cantidad >= v_cantidad;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para bajante ID: %', v_item_id; END IF;

    ELSIF v_item_type = 'cumbrera' AND v_item_id IS NOT NULL THEN
      UPDATE public.cumbreras SET cantidad = cantidad - v_cantidad
        WHERE id = v_item_id AND cantidad >= v_cantidad;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para cumbrera ID: %', v_item_id; END IF;

    ELSIF v_item_type = 'cono' AND v_item_id IS NOT NULL THEN
      UPDATE public.conos SET cantidad = cantidad - v_cantidad
        WHERE id = v_item_id AND cantidad >= v_cantidad;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para cono ID: %', v_item_id; END IF;

    ELSIF v_item_type = 'otro_material' AND v_item_id IS NOT NULL THEN
      UPDATE public.otros_materiales SET cantidad = cantidad - v_cantidad
        WHERE id = v_item_id AND cantidad >= v_cantidad;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock insuficiente para material ID: %', v_item_id; END IF;
    END IF;
    -- soldadura, remodelacion, herramienta, servicio: no stock decrement
  END LOOP;

  INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
  VALUES (
    'ingreso', v_total, 'Venta ' || v_num_factura, 'venta',
    COALESCE((p_venta->>'fecha')::DATE, CURRENT_DATE),
    v_moneda, v_pais, v_venta_id, v_created_by
  );

  RETURN v_venta_id;
END;
$$;
