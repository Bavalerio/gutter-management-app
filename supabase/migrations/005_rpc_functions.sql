-- Migration 005: Atomic sale creation RPC
-- Creates sale, decrements inventory, and records finance entry in one transaction.
-- Called by Sales module's createSale() — application never manages this transaction.

CREATE OR REPLACE FUNCTION create_sale_atomic(
  p_venta  JSONB,
  p_items  JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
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
  v_num_factura := generate_invoice_number();
  v_total       := (p_venta->>'total')::NUMERIC;
  v_moneda      := COALESCE(p_venta->>'moneda', 'CRC');
  v_pais        := COALESCE(p_venta->>'pais', 'CR');
  v_created_by  := (p_venta->>'created_by')::UUID;

  -- 1. Insert sale header
  INSERT INTO ventas (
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

  -- 2. Process each line item
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := v_item->>'item_type';
    v_cantidad  := (v_item->>'cantidad')::NUMERIC;
    v_item_id   := NULLIF(v_item->>'item_id', '')::UUID;

    -- Insert line item
    INSERT INTO venta_items (venta_id, item_type, item_id, descripcion, cantidad, precio_unitario)
    VALUES (
      v_venta_id,
      v_item_type,
      v_item_id,
      v_item->>'descripcion',
      v_cantidad,
      (v_item->>'precio_unitario')::NUMERIC
    );

    -- Decrement physical inventory (not for 'servicio' type)
    IF v_item_type = 'lamina' AND v_item_id IS NOT NULL THEN
      UPDATE laminas
        SET cantidad = cantidad - v_cantidad::INTEGER
        WHERE id = v_item_id AND cantidad >= v_cantidad::INTEGER;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock insuficiente para lámina ID: %', v_item_id;
      END IF;

    ELSIF v_item_type = 'tornillo' AND v_item_id IS NOT NULL THEN
      UPDATE tornillos
        SET cantidad = cantidad - v_cantidad::INTEGER
        WHERE id = v_item_id AND cantidad >= v_cantidad::INTEGER;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock insuficiente para tornillo ID: %', v_item_id;
      END IF;

    ELSIF v_item_type = 'duretane' AND v_item_id IS NOT NULL THEN
      UPDATE duretanes
        SET cantidad = cantidad - v_cantidad::INTEGER
        WHERE id = v_item_id AND cantidad >= v_cantidad::INTEGER;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock insuficiente para duretane ID: %', v_item_id;
      END IF;
    END IF;
    -- herramientas and servicios: no stock decrement
  END LOOP;

  -- 3. Record income in finanzas
  INSERT INTO finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
  VALUES (
    'ingreso',
    v_total,
    'Venta ' || v_num_factura,
    'venta',
    COALESCE((p_venta->>'fecha')::DATE, CURRENT_DATE),
    v_moneda,
    v_pais,
    v_venta_id,
    v_created_by
  );

  RETURN v_venta_id;
END;
$$;

-- Seed data helper for development (safe to run multiple times)
CREATE OR REPLACE FUNCTION seed_dev_data()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only insert if tables are empty
  IF NOT EXISTS (SELECT 1 FROM laminas LIMIT 1) THEN
    INSERT INTO laminas (tipo_calibre, ancho, largo, cantidad, precio_unitario) VALUES
      ('Calibre 26 Zinc-Alum', 91, 3.66, 50, 4500),
      ('Calibre 26 Zinc-Alum', 122, 3.66, 30, 6000),
      ('Calibre 24 Galvanizado', 91, 3.00, 20, 5200),
      ('Calibre 28 Zinc-Alum', 91, 2.44, 8, 3800);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tornillos LIMIT 1) THEN
    INSERT INTO tornillos (tipo, longitud, cantidad, precio_unitario) VALUES
      ('madera', 2.5, 500, 15),
      ('metal',  1.5, 200, 20),
      ('madera', 3.0,  40, 18);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM duretanes LIMIT 1) THEN
    INSERT INTO duretanes (tipo, cantidad, precio_unitario) VALUES
      ('Duretane Negro 300ml', 5, 3500),
      ('Duretane Transparente 300ml', 1, 3800);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM herramientas LIMIT 1) THEN
    INSERT INTO herramientas (nombre, estado, cantidad) VALUES
      ('Cortadora de láminas', 'bueno', 2),
      ('Taladro percutor', 'bueno', 1),
      ('Escalera 8 peldaños', 'regular', 2),
      ('Remachadora', 'dañado', 1);
  END IF;
END;
$$;
