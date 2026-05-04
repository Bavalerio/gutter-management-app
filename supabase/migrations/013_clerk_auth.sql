-- Migration 013: Switch auth from Supabase Auth to Clerk
-- profiles.id: UUID → TEXT  (Clerk IDs look like user_abc123)
-- All created_by / user-reference columns: UUID → TEXT
-- Remove Supabase Auth trigger and function

-- ── 1. Remove Supabase Auth trigger ──────────────────────────────────────────
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user();

-- ── 2. Drop ALL RLS policies on profiles BEFORE altering column type ──────────
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can view profiles"      ON profiles;
DROP POLICY IF EXISTS "Users can read own profile"   ON profiles;
DROP POLICY IF EXISTS "Admins can read all profiles"  ON profiles;

-- ── 3. Drop all FK constraints referencing profiles(id) ──────────────────────
ALTER TABLE laminas          DROP CONSTRAINT IF EXISTS laminas_created_by_fkey;
ALTER TABLE tornillos        DROP CONSTRAINT IF EXISTS tornillos_created_by_fkey;
ALTER TABLE duretanes        DROP CONSTRAINT IF EXISTS duretanes_created_by_fkey;
ALTER TABLE herramientas     DROP CONSTRAINT IF EXISTS herramientas_created_by_fkey;
ALTER TABLE canoas           DROP CONSTRAINT IF EXISTS canoas_created_by_fkey;
ALTER TABLE bajantes         DROP CONSTRAINT IF EXISTS bajantes_created_by_fkey;
ALTER TABLE cumbreras        DROP CONSTRAINT IF EXISTS cumbreras_created_by_fkey;
ALTER TABLE conos            DROP CONSTRAINT IF EXISTS conos_created_by_fkey;
ALTER TABLE otros_materiales DROP CONSTRAINT IF EXISTS otros_materiales_created_by_fkey;
ALTER TABLE ventas           DROP CONSTRAINT IF EXISTS ventas_created_by_fkey;
ALTER TABLE ventas           DROP CONSTRAINT IF EXISTS ventas_anulada_por_fkey;
ALTER TABLE finanzas         DROP CONSTRAINT IF EXISTS finanzas_created_by_fkey;
ALTER TABLE personal         DROP CONSTRAINT IF EXISTS personal_created_by_fkey;
ALTER TABLE asistencia       DROP CONSTRAINT IF EXISTS asistencia_created_by_fkey;
ALTER TABLE venta_audit_log  DROP CONSTRAINT IF EXISTS venta_audit_log_modificado_por_fkey;

-- ── 4. NULL out stale UUID references (they won't match Clerk IDs anyway) ─────
UPDATE laminas          SET created_by     = NULL;
UPDATE tornillos        SET created_by     = NULL;
UPDATE duretanes        SET created_by     = NULL;
UPDATE herramientas     SET created_by     = NULL;
UPDATE canoas           SET created_by     = NULL;
UPDATE bajantes         SET created_by     = NULL;
UPDATE cumbreras        SET created_by     = NULL;
UPDATE conos            SET created_by     = NULL;
UPDATE otros_materiales SET created_by     = NULL;
UPDATE ventas           SET created_by     = NULL, anulada_por = NULL;
UPDATE finanzas         SET created_by     = NULL;
UPDATE personal         SET created_by     = NULL;
UPDATE asistencia       SET created_by     = NULL;
UPDATE venta_audit_log  SET modificado_por = NULL;

-- ── 5. Change profiles.id from UUID to TEXT ───────────────────────────────────
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_pkey;

DELETE FROM profiles;

ALTER TABLE profiles ALTER COLUMN id TYPE TEXT USING id::TEXT;
ALTER TABLE profiles ADD PRIMARY KEY (id);

-- ── 6. Change all created_by and user-ref columns from UUID to TEXT ───────────
ALTER TABLE laminas          ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE tornillos        ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE duretanes        ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE herramientas     ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE canoas           ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE bajantes         ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE cumbreras        ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE conos            ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE otros_materiales ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE ventas           ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE ventas           ALTER COLUMN anulada_por    TYPE TEXT USING anulada_por::TEXT;
ALTER TABLE finanzas         ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE personal         ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE asistencia       ALTER COLUMN created_by     TYPE TEXT USING created_by::TEXT;
ALTER TABLE venta_audit_log  ALTER COLUMN modificado_por TYPE TEXT USING modificado_por::TEXT;

-- ── 7. Re-add FK constraints (TEXT → TEXT) ───────────────────────────────────
ALTER TABLE laminas          ADD CONSTRAINT laminas_created_by_fkey             FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE tornillos        ADD CONSTRAINT tornillos_created_by_fkey           FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE duretanes        ADD CONSTRAINT duretanes_created_by_fkey           FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE herramientas     ADD CONSTRAINT herramientas_created_by_fkey        FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE canoas           ADD CONSTRAINT canoas_created_by_fkey              FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE bajantes         ADD CONSTRAINT bajantes_created_by_fkey            FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE cumbreras        ADD CONSTRAINT cumbreras_created_by_fkey           FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE conos            ADD CONSTRAINT conos_created_by_fkey               FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE otros_materiales ADD CONSTRAINT otros_materiales_created_by_fkey    FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE ventas           ADD CONSTRAINT ventas_created_by_fkey              FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE ventas           ADD CONSTRAINT ventas_anulada_por_fkey             FOREIGN KEY (anulada_por)    REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE finanzas         ADD CONSTRAINT finanzas_created_by_fkey            FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE personal         ADD CONSTRAINT personal_created_by_fkey            FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE asistencia       ADD CONSTRAINT asistencia_created_by_fkey          FOREIGN KEY (created_by)     REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE venta_audit_log  ADD CONSTRAINT venta_audit_log_modificado_por_fkey FOREIGN KEY (modificado_por) REFERENCES profiles(id) ON DELETE SET NULL;

-- ── 8. Update void_sale RPC: p_user_id UUID → TEXT ───────────────────────────
CREATE OR REPLACE FUNCTION public.void_sale(
  p_venta_id UUID,
  p_user_id  TEXT,
  p_motivo   TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_venta RECORD;
  v_item  RECORD;
BEGIN
  SELECT * INTO v_venta FROM public.ventas WHERE id = p_venta_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Factura no encontrada'; END IF;
  IF v_venta.anulada THEN RAISE EXCEPTION 'La factura ya está anulada'; END IF;

  UPDATE public.ventas
  SET anulada = true, anulada_at = NOW(), anulada_por = p_user_id, anulada_motivo = p_motivo
  WHERE id = p_venta_id;

  FOR v_item IN SELECT * FROM public.venta_items WHERE venta_id = p_venta_id AND item_id IS NOT NULL
  LOOP
    CASE v_item.item_type
      WHEN 'lamina'        THEN UPDATE public.laminas          SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'tornillo'      THEN UPDATE public.tornillos        SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'duretane'      THEN UPDATE public.duretanes        SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'herramienta'   THEN UPDATE public.herramientas     SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'canoa'         THEN UPDATE public.canoas           SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'bajante'       THEN UPDATE public.bajantes         SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'cumbrera'      THEN UPDATE public.cumbreras        SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'cono'          THEN UPDATE public.conos            SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      WHEN 'otro_material' THEN UPDATE public.otros_materiales SET cantidad = cantidad + v_item.cantidad WHERE id = v_item.item_id;
      ELSE NULL;
    END CASE;
  END LOOP;

  INSERT INTO public.finanzas (tipo, monto, descripcion, categoria, moneda, pais, venta_id, created_by)
  VALUES ('egreso', v_venta.total,
    'Anulación factura ' || v_venta.numero_factura || ': ' || p_motivo,
    'Anulación', v_venta.moneda, v_venta.pais, p_venta_id, p_user_id);

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id, 'anulada', 'false', 'true', p_motivo);
END;
$$;
