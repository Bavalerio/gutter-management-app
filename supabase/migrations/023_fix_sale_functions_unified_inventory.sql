-- 023_fix_sale_functions_unified_inventory.sql
-- After migration 022 unified all inventory tables into inventory_items,
-- create_sale_atomic and void_sale still referenced the dropped tables.
-- This migration updates both functions to use inventory_items.

-- ── create_sale_atomic ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_sale_atomic(
  p_venta  JSONB,
  p_items  JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_venta_id    UUID;
  v_item        JSONB;
  v_item_type   TEXT;
  v_item_id     UUID;
  v_cantidad    NUMERIC;
  v_num_factura TEXT;
  v_total       NUMERIC;
  v_moneda      TEXT;
  v_pais        TEXT;
  v_created_by  TEXT;
BEGIN
  v_num_factura := public.generate_invoice_number();
  v_total       := (p_venta->>'total')::NUMERIC;
  v_moneda      := COALESCE(p_venta->>'moneda', 'CRC');
  v_pais        := COALESCE(p_venta->>'pais', 'CR');
  v_created_by  := p_venta->>'created_by';

  INSERT INTO public.ventas (
    numero_factura, fecha, cliente_nombre, cliente_tel,
    subtotal, total, moneda, pais, notas, created_by
  ) VALUES (
    v_num_factura,
    COALESCE((p_venta->>'fecha')::DATE, CURRENT_DATE),
    NULLIF(p_venta->>'cliente_nombre', ''),
    NULLIF(p_venta->>'cliente_tel', ''),
    (p_venta->>'subtotal')::NUMERIC,
    v_total, v_moneda, v_pais,
    NULLIF(p_venta->>'notas', ''),
    v_created_by
  ) RETURNING id INTO v_venta_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_item_type := v_item->>'item_type';
    v_cantidad  := (v_item->>'cantidad')::NUMERIC;
    v_item_id   := NULLIF(v_item->>'item_id', '')::UUID;

    INSERT INTO public.venta_items (venta_id, item_type, item_id, descripcion, cantidad, precio_unitario)
    VALUES (v_venta_id, v_item_type, v_item_id,
            v_item->>'descripcion', v_cantidad,
            (v_item->>'precio_unitario')::NUMERIC);

    -- Decrement stock for physical items (services have no inventory entry)
    IF v_item_id IS NOT NULL AND v_item_type NOT IN ('soldadura', 'remodelacion', 'servicio') THEN
      UPDATE public.inventory_items
        SET cantidad   = cantidad - v_cantidad,
            updated_at = now()
        WHERE id = v_item_id AND cantidad >= v_cantidad;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock insuficiente para % ID: %', v_item_type, v_item_id;
      END IF;
    END IF;
  END LOOP;

  INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
  VALUES ('ingreso', v_total, 'Venta ' || v_num_factura, 'venta',
          COALESCE((p_venta->>'fecha')::DATE, CURRENT_DATE),
          v_moneda, v_pais, v_venta_id, v_created_by);

  RETURN v_venta_id;
END;
$$;

-- ── void_sale (text user_id variant — used by the app) ────────────────────────
CREATE OR REPLACE FUNCTION public.void_sale(
  p_venta_id UUID,
  p_user_id  TEXT,
  p_motivo   TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item        RECORD;
  v_total       NUMERIC;
  v_moneda      TEXT;
  v_pais        TEXT;
  v_num_factura TEXT;
BEGIN
  SELECT total, moneda, pais, numero_factura
  INTO   v_total, v_moneda, v_pais, v_num_factura
  FROM   public.ventas
  WHERE  id = p_venta_id AND anulada = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factura no encontrada o ya fue anulada';
  END IF;

  UPDATE public.ventas
  SET    anulada        = true,
         anulada_at     = NOW(),
         anulada_por    = p_user_id,
         anulada_motivo = p_motivo
  WHERE  id = p_venta_id;

  -- Restore stock for physical items
  FOR v_item IN
    SELECT item_type, item_id, cantidad
    FROM   public.venta_items
    WHERE  venta_id = p_venta_id AND item_id IS NOT NULL
  LOOP
    IF v_item.item_type NOT IN ('soldadura', 'remodelacion', 'servicio') THEN
      UPDATE public.inventory_items
        SET cantidad   = cantidad + v_item.cantidad,
            updated_at = now()
        WHERE id = v_item.item_id;
    END IF;
  END LOOP;

  -- Offsetting egreso to nullify the ingreso
  INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
  VALUES (
    'egreso', v_total,
    'Anulación ' || v_num_factura,
    'anulacion',
    NOW()::DATE,
    v_moneda, v_pais,
    p_venta_id,
    p_user_id
  );

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id, 'anulada', 'false', 'true', p_motivo);
END;
$$;

-- ── void_sale (uuid user_id variant — legacy, keep consistent) ────────────────
CREATE OR REPLACE FUNCTION public.void_sale(
  p_venta_id UUID,
  p_user_id  UUID,
  p_motivo   TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item        RECORD;
  v_total       NUMERIC;
  v_moneda      TEXT;
  v_pais        TEXT;
  v_num_factura TEXT;
BEGIN
  SELECT total, moneda, pais, numero_factura
  INTO   v_total, v_moneda, v_pais, v_num_factura
  FROM   public.ventas
  WHERE  id = p_venta_id AND anulada = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factura no encontrada o ya fue anulada';
  END IF;

  UPDATE public.ventas
  SET    anulada        = true,
         anulada_at     = NOW(),
         anulada_por    = p_user_id::TEXT,
         anulada_motivo = p_motivo
  WHERE  id = p_venta_id;

  FOR v_item IN
    SELECT item_type, item_id, cantidad
    FROM   public.venta_items
    WHERE  venta_id = p_venta_id AND item_id IS NOT NULL
  LOOP
    IF v_item.item_type NOT IN ('soldadura', 'remodelacion', 'servicio') THEN
      UPDATE public.inventory_items
        SET cantidad   = cantidad + v_item.cantidad,
            updated_at = now()
        WHERE id = v_item.item_id;
    END IF;
  END LOOP;

  INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
  VALUES (
    'egreso', v_total,
    'Anulación ' || v_num_factura,
    'anulacion',
    NOW()::DATE,
    v_moneda, v_pais,
    p_venta_id,
    p_user_id::TEXT
  );

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id::TEXT, 'anulada', 'false', 'true', p_motivo);
END;
$$;
