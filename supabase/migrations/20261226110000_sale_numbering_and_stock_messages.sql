-- Invoice numbering gaps and clearer stock errors (production validation report, #9).
--  * create_sale_atomic now checks stock before taking a document number, so a sale rejected
--    for insufficient stock no longer burns an F-/PF- number.
--  * Stock errors name the material ("Stock insuficiente: Lamina 26 91cm x 3m") instead of an id.
-- convert_proforma_to_sale already generated its number after the stock loop; only the message changes.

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
  v_tipo        TEXT;
  v_req         RECORD;
  v_stock       NUMERIC;
  v_nombre      TEXT;
BEGIN
  v_tipo        := COALESCE(NULLIF(p_venta->>'tipo', ''), 'factura');

  -- Check stock BEFORE taking a document number: sequences are not transactional, so failing
  -- after nextval() would leave a gap (F-2026-009, F-2026-014...). Quantities are summed per
  -- item so the same material on two lines cannot slip past the check.
  IF v_tipo <> 'proforma' THEN
    FOR v_req IN
      SELECT NULLIF(x.item_id, '')::UUID AS item_id, SUM(x.cantidad) AS cantidad
      FROM jsonb_to_recordset(p_items) AS x(item_type TEXT, item_id TEXT, cantidad NUMERIC)
      WHERE x.item_type NOT IN ('soldadura', 'remodelacion', 'servicio') AND NULLIF(x.item_id, '') IS NOT NULL
      GROUP BY 1
    LOOP
      SELECT cantidad, nombre INTO v_stock, v_nombre
      FROM public.inventory_items WHERE id = v_req.item_id FOR UPDATE;
      IF NOT FOUND OR v_stock < v_req.cantidad THEN
        RAISE EXCEPTION 'Stock insuficiente: %', COALESCE(v_nombre, v_req.item_id::TEXT);
      END IF;
    END LOOP;
  END IF;

  v_num_factura := CASE WHEN v_tipo = 'proforma'
                        THEN public.generate_proforma_number()
                        ELSE public.generate_invoice_number() END;
  v_total       := (p_venta->>'total')::NUMERIC;
  v_moneda      := COALESCE(p_venta->>'moneda', 'CRC');
  v_pais        := COALESCE(p_venta->>'pais', 'CR');
  v_created_by  := p_venta->>'created_by';

  INSERT INTO public.ventas (
    numero_factura, fecha, cliente_nombre, cliente_tel,
    subtotal, total, moneda, pais, notas, created_by, tipo
  ) VALUES (
    v_num_factura,
    COALESCE((p_venta->>'fecha')::DATE, CURRENT_DATE),
    NULLIF(p_venta->>'cliente_nombre', ''),
    NULLIF(p_venta->>'cliente_tel', ''),
    (p_venta->>'subtotal')::NUMERIC,
    v_total, v_moneda, v_pais,
    NULLIF(p_venta->>'notas', ''),
    v_created_by,
    v_tipo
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
    IF v_tipo <> 'proforma' AND v_item_id IS NOT NULL AND v_item_type NOT IN ('soldadura', 'remodelacion', 'servicio') THEN
      UPDATE public.inventory_items
        SET cantidad   = cantidad - v_cantidad,
            updated_at = now()
        WHERE id = v_item_id AND cantidad >= v_cantidad;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock insuficiente: %', v_item_id;
      END IF;
    END IF;
  END LOOP;

  IF v_tipo <> 'proforma' THEN
    INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
    VALUES ('ingreso', v_total, 'Venta ' || v_num_factura, 'venta',
            COALESCE((p_venta->>'fecha')::DATE, CURRENT_DATE),
            v_moneda, v_pais, v_venta_id, v_created_by);
  END IF;

  RETURN v_venta_id;
END;
$$;

-- ── convert_proforma_to_sale ──────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.convert_proforma_to_sale(
  p_venta_id UUID,
  p_user_id  TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_venta       RECORD;
  v_item        RECORD;
  v_old_numero  TEXT;
  v_new_numero  TEXT;
  v_nombre      TEXT;
BEGIN
  SELECT * INTO v_venta FROM public.ventas WHERE id = p_venta_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proforma no encontrada';
  END IF;
  IF v_venta.tipo <> 'proforma' THEN
    RAISE EXCEPTION 'El documento ya es una factura';
  END IF;
  IF v_venta.anulada THEN
    RAISE EXCEPTION 'No se puede convertir una proforma anulada';
  END IF;

  FOR v_item IN
    SELECT item_type, item_id, cantidad
    FROM   public.venta_items
    WHERE  venta_id = p_venta_id AND item_id IS NOT NULL
  LOOP
    IF v_item.item_type NOT IN ('soldadura', 'remodelacion', 'servicio') THEN
      UPDATE public.inventory_items
        SET cantidad   = cantidad - v_item.cantidad,
            updated_at = now()
        WHERE id = v_item.item_id AND cantidad >= v_item.cantidad;
      IF NOT FOUND THEN
        SELECT nombre INTO v_nombre FROM public.inventory_items WHERE id = v_item.item_id;
        RAISE EXCEPTION 'Stock insuficiente: %', COALESCE(v_nombre, v_item.item_id::TEXT);
      END IF;
    END IF;
  END LOOP;

  v_old_numero := v_venta.numero_factura;
  v_new_numero := public.generate_invoice_number();

  UPDATE public.ventas
  SET    tipo           = 'factura',
         numero_factura = v_new_numero,
         fecha          = CURRENT_DATE
  WHERE  id = p_venta_id;

  INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
  VALUES ('ingreso', v_venta.total, 'Venta ' || v_new_numero, 'venta',
          CURRENT_DATE, v_venta.moneda, v_venta.pais, p_venta_id, p_user_id);

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id, 'tipo', 'proforma', 'factura',
          'Proforma ' || v_old_numero || ' convertida a factura ' || v_new_numero);

  RETURN v_new_numero;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.convert_proforma_to_sale(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_sale_atomic(jsonb, jsonb) FROM PUBLIC;
