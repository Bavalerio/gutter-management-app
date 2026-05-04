-- Migration 007: Security hardening
-- Fixes three Supabase Security Advisor issues:
-- 1. balance_actual / resumen_mensual: recreate as SECURITY INVOKER
-- 2. generate_invoice_number / create_sale_atomic: fix mutable search_path

-- ── 1. Views: SECURITY INVOKER ────────────────────────────────────────────────

DROP VIEW IF EXISTS balance_actual;
CREATE VIEW balance_actual
  WITH (security_invoker = true)
AS
SELECT
  pais,
  moneda,
  COALESCE(SUM(monto) FILTER (WHERE tipo = 'ingreso'), 0) AS total_ingresos,
  COALESCE(SUM(monto) FILTER (WHERE tipo = 'egreso'),  0) AS total_egresos,
  COALESCE(
    SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE -monto END),
    0
  ) AS balance
FROM public.finanzas
GROUP BY pais, moneda;

DROP VIEW IF EXISTS resumen_mensual;
CREATE VIEW resumen_mensual
  WITH (security_invoker = true)
AS
SELECT
  DATE_TRUNC('month', fecha) AS mes,
  pais,
  moneda,
  tipo,
  COUNT(*) AS num_transacciones,
  SUM(monto) AS total
FROM public.finanzas
GROUP BY DATE_TRUNC('month', fecha), pais, moneda, tipo
ORDER BY mes DESC;

-- ── 2. Functions: fixed search_path ───────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next BIGINT;
BEGIN
  SELECT nextval('public.factura_seq') INTO v_next;
  RETURN 'F-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(v_next::TEXT, 3, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.create_sale_atomic(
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
      v_venta_id,
      v_item_type,
      v_item_id,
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
