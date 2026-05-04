-- Migration 012: Void invoices + add lines to existing invoices

-- ── 1. Add anulada fields to ventas ──────────────────────────────────────────
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS anulada        BOOLEAN     NOT NULL DEFAULT false;
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS anulada_at     TIMESTAMPTZ;
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS anulada_por    UUID REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS anulada_motivo TEXT;

CREATE INDEX IF NOT EXISTS idx_ventas_anulada ON ventas(anulada);

-- ── 2. void_sale: atomic void + stock restore + finance reversal ──────────────
CREATE OR REPLACE FUNCTION public.void_sale(
  p_venta_id UUID,
  p_user_id  UUID,
  p_motivo   TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_item        RECORD;
  v_total       NUMERIC;
  v_moneda      TEXT;
  v_pais        TEXT;
  v_num_factura TEXT;
BEGIN
  -- Verify venta exists and is not already voided
  SELECT total, moneda, pais, numero_factura
  INTO   v_total, v_moneda, v_pais, v_num_factura
  FROM   public.ventas
  WHERE  id = p_venta_id AND anulada = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Factura no encontrada o ya fue anulada';
  END IF;

  -- Mark as voided
  UPDATE public.ventas
  SET    anulada        = true,
         anulada_at     = NOW(),
         anulada_por    = p_user_id,
         anulada_motivo = p_motivo
  WHERE  id = p_venta_id;

  -- Restore stock for each physical item
  FOR v_item IN
    SELECT item_type, item_id, cantidad
    FROM   public.venta_items
    WHERE  venta_id = p_venta_id AND item_id IS NOT NULL
  LOOP
    CASE v_item.item_type
      WHEN 'lamina'        THEN UPDATE public.laminas          SET cantidad = cantidad + v_item.cantidad::INTEGER WHERE id = v_item.item_id;
      WHEN 'tornillo'      THEN UPDATE public.tornillos        SET cantidad = cantidad + v_item.cantidad::INTEGER WHERE id = v_item.item_id;
      WHEN 'duretane'      THEN UPDATE public.duretanes        SET cantidad = cantidad + v_item.cantidad::INTEGER WHERE id = v_item.item_id;
      WHEN 'canoa'         THEN UPDATE public.canoas           SET cantidad = cantidad + v_item.cantidad          WHERE id = v_item.item_id;
      WHEN 'bajante'       THEN UPDATE public.bajantes         SET cantidad = cantidad + v_item.cantidad          WHERE id = v_item.item_id;
      WHEN 'cumbrera'      THEN UPDATE public.cumbreras        SET cantidad = cantidad + v_item.cantidad          WHERE id = v_item.item_id;
      WHEN 'cono'          THEN UPDATE public.conos            SET cantidad = cantidad + v_item.cantidad          WHERE id = v_item.item_id;
      WHEN 'otro_material' THEN UPDATE public.otros_materiales SET cantidad = cantidad + v_item.cantidad          WHERE id = v_item.item_id;
      ELSE NULL;
    END CASE;
  END LOOP;

  -- Reverse the finance entry (offsetting egreso to nullify the ingreso)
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

  -- Audit log
  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id, 'anulada', 'false', 'true', p_motivo);
END;
$$;
