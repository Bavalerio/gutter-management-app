-- ── Migration 014: estado de factura ────────────────────────────────────────
-- Adds estado column to ventas and tipo column for proforma support.
-- Also adds locale to profiles for i18n preference.

-- 1. Estado de factura
ALTER TABLE public.ventas
  ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'pagada', 'abono', 'anulada'));

-- Sync existing voided sales
UPDATE public.ventas SET estado = 'anulada' WHERE anulada = TRUE;

-- 2. Tipo de documento (factura | proforma)
ALTER TABLE public.ventas
  ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'factura'
    CHECK (tipo IN ('factura', 'proforma'));

-- 3. Locale preference in profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'es'
    CHECK (locale IN ('es', 'en'));

-- 4. Update void_sale to also set estado = 'anulada'
CREATE OR REPLACE FUNCTION public.void_sale(
  p_venta_id  UUID,
  p_user_id   TEXT,
  p_motivo    TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_venta     public.ventas%ROWTYPE;
  v_item      public.venta_items%ROWTYPE;
  v_inv_table TEXT;
  v_col       TEXT;
BEGIN
  SELECT * INTO v_venta FROM public.ventas WHERE id = p_venta_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Venta no encontrada'; END IF;
  IF v_venta.anulada THEN RAISE EXCEPTION 'Venta ya está anulada'; END IF;

  -- Mark as voided
  UPDATE public.ventas
  SET anulada        = TRUE,
      estado         = 'anulada',
      anulada_at     = now(),
      anulada_por    = p_user_id,
      anulada_motivo = p_motivo
  WHERE id = p_venta_id;

  -- Reverse finance entry
  UPDATE public.finanzas
  SET monto = 0,
      descripcion = descripcion || ' [ANULADA]'
  WHERE venta_id = p_venta_id AND tipo = 'ingreso';

  -- Restore inventory stock
  FOR v_item IN SELECT * FROM public.venta_items WHERE venta_id = p_venta_id LOOP
    CASE v_item.item_type
      WHEN 'lamina'          THEN v_inv_table := 'laminas';          v_col := 'cantidad';
      WHEN 'tornillo'        THEN v_inv_table := 'tornillos';        v_col := 'cantidad';
      WHEN 'duretane'        THEN v_inv_table := 'duretanes';        v_col := 'cantidad';
      WHEN 'canoa'           THEN v_inv_table := 'canoas';           v_col := 'cantidad';
      WHEN 'bajante'         THEN v_inv_table := 'bajantes';         v_col := 'cantidad';
      WHEN 'cumbrera'        THEN v_inv_table := 'cumbreras';        v_col := 'cantidad';
      WHEN 'cono'            THEN v_inv_table := 'conos';            v_col := 'cantidad';
      WHEN 'otro_material'   THEN v_inv_table := 'otros_materiales'; v_col := 'cantidad';
      ELSE v_inv_table := NULL;
    END CASE;

    IF v_inv_table IS NOT NULL AND v_item.item_id IS NOT NULL THEN
      EXECUTE format(
        'UPDATE public.%I SET %I = %I + $1 WHERE id = $2',
        v_inv_table, v_col, v_col
      ) USING v_item.cantidad, v_item.item_id;
    END IF;
  END LOOP;
END;
$$;
