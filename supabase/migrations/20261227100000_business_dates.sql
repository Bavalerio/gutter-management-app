-- Business dates (production report: an invoice created at 25/12 after 6 p.m. in Costa Rica was dated 26/12).
-- Postgres runs on UTC, so CURRENT_DATE / NOW() are a day ahead from 18:00 in Costa Rica (UTC-6) and from
-- 19:00 in Panama (UTC-5). The calendar date of a record is the local date of ITS country, and the year in a
-- document number is the local year (31/12 evening must not produce next year's number).
--
-- This migration does NOT touch existing rows. To review records whose date differs from the local date of
-- their created_at, run supabase/maintenance/audit-business-dates.sql (read-only).

CREATE OR REPLACE FUNCTION public.business_timezone(p_pais TEXT)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$ SELECT CASE p_pais WHEN 'PA' THEN 'America/Panama' ELSE 'America/Costa_Rica' END $$;

-- Local calendar date of the country at instant p_at (default: now). The explicit instant lets tests fix the clock.
CREATE OR REPLACE FUNCTION public.business_today(p_pais TEXT DEFAULT 'CR', p_at TIMESTAMPTZ DEFAULT pg_catalog.now())
RETURNS DATE
LANGUAGE sql STABLE
SET search_path = ''
AS $$ SELECT (p_at AT TIME ZONE public.business_timezone(p_pais))::DATE $$;

CREATE OR REPLACE FUNCTION public.business_year(p_pais TEXT DEFAULT 'CR', p_at TIMESTAMPTZ DEFAULT pg_catalog.now())
RETURNS INT
LANGUAGE sql STABLE
SET search_path = ''
AS $$ SELECT EXTRACT(YEAR FROM public.business_today(p_pais, p_at))::INT $$;

-- ── Document numbers: year on the country's calendar ──────────────────────────
CREATE OR REPLACE FUNCTION public.generate_invoice_number(p_pais TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next BIGINT;
BEGIN
  SELECT nextval('public.factura_seq') INTO v_next;
  RETURN 'F-' || public.business_year(p_pais)::TEXT || '-' || LPAD(v_next::TEXT, 3, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_proforma_number(p_pais TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next BIGINT;
BEGIN
  SELECT nextval('public.proforma_seq') INTO v_next;
  RETURN 'PF-' || public.business_year(p_pais)::TEXT || '-' || LPAD(v_next::TEXT, 3, '0');
END;
$$;

-- The zero-argument versions keep working and use the company home country (Costa Rica).
CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS TEXT LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$ SELECT public.generate_invoice_number('CR') $$;

CREATE OR REPLACE FUNCTION public.generate_proforma_number()
RETURNS TEXT LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$ SELECT public.generate_proforma_number('CR') $$;

REVOKE EXECUTE ON FUNCTION public.generate_invoice_number(text)  FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.generate_proforma_number(text) FROM PUBLIC;

-- ── Sales functions: dates on the sale's country calendar ─────────────────────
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
  v_pais        := COALESCE(p_venta->>'pais', 'CR');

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
                        THEN public.generate_proforma_number(v_pais)
                        ELSE public.generate_invoice_number(v_pais) END;
  v_total       := (p_venta->>'total')::NUMERIC;
  v_moneda      := COALESCE(p_venta->>'moneda', 'CRC');
  v_created_by  := p_venta->>'created_by';

  INSERT INTO public.ventas (
    numero_factura, fecha, cliente_nombre, cliente_tel,
    subtotal, total, moneda, pais, notas, created_by, tipo
  ) VALUES (
    v_num_factura,
    COALESCE((p_venta->>'fecha')::DATE, public.business_today(v_pais)),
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
            COALESCE((p_venta->>'fecha')::DATE, public.business_today(v_pais)),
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
  v_new_numero := public.generate_invoice_number(v_venta.pais);

  UPDATE public.ventas
  SET    tipo           = 'factura',
         numero_factura = v_new_numero,
         fecha          = public.business_today(v_venta.pais)
  WHERE  id = p_venta_id;

  INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais, venta_id, created_by)
  VALUES ('ingreso', v_venta.total, 'Venta ' || v_new_numero, 'venta',
          public.business_today(v_venta.pais), v_venta.moneda, v_venta.pais, p_venta_id, p_user_id);

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id, 'tipo', 'proforma', 'factura',
          'Proforma ' || v_old_numero || ' convertida a factura ' || v_new_numero);

  RETURN v_new_numero;
END;
$$;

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
  v_tipo        TEXT;
BEGIN
  SELECT total, moneda, pais, numero_factura, tipo
  INTO   v_total, v_moneda, v_pais, v_num_factura, v_tipo
  FROM   public.ventas
  WHERE  id = p_venta_id AND anulada = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factura no encontrada o ya fue anulada';
  END IF;

  UPDATE public.ventas
  SET    anulada        = true,
         estado         = 'anulada',
         anulada_at     = NOW(),
         anulada_por    = p_user_id,
         anulada_motivo = p_motivo
  WHERE  id = p_venta_id;

  -- A proforma never moved stock or money, so there is nothing to undo.
  IF v_tipo <> 'proforma' THEN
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
      public.business_today(v_pais),
      v_moneda, v_pais,
      p_venta_id,
      p_user_id
    );
  END IF;

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id, 'anulada', 'false', 'true', p_motivo);
END;
$$;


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
  v_tipo        TEXT;
BEGIN
  SELECT total, moneda, pais, numero_factura, tipo
  INTO   v_total, v_moneda, v_pais, v_num_factura, v_tipo
  FROM   public.ventas
  WHERE  id = p_venta_id AND anulada = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factura no encontrada o ya fue anulada';
  END IF;

  UPDATE public.ventas
  SET    anulada        = true,
         estado         = 'anulada',
         anulada_at     = NOW(),
         anulada_por    = p_user_id::TEXT,
         anulada_motivo = p_motivo
  WHERE  id = p_venta_id;

  -- A proforma never moved stock or money, so there is nothing to undo.
  IF v_tipo <> 'proforma' THEN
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
      public.business_today(v_pais),
      v_moneda, v_pais,
      p_venta_id,
      p_user_id::TEXT
    );
  END IF;

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id::TEXT, 'anulada', 'false', 'true', p_motivo);
END;
$$;


-- ── Column defaults: Costa Rica calendar instead of the server's (UTC) ────────
-- The app always sends an explicit date; these defaults only cover direct SQL inserts, where the
-- row's country is not known, so the company home country is used.
ALTER TABLE public.ventas            ALTER COLUMN fecha SET DEFAULT public.business_today('CR');
ALTER TABLE public.finanzas          ALTER COLUMN fecha SET DEFAULT public.business_today('CR');
ALTER TABLE public.adelantos_salario ALTER COLUMN fecha SET DEFAULT public.business_today('CR');

REVOKE EXECUTE ON FUNCTION public.create_sale_atomic(jsonb, jsonb)       FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.convert_proforma_to_sale(uuid, text)   FROM PUBLIC;
