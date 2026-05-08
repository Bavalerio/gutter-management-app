-- ============================================================
-- RESET COMPLETO — Control Industrial
-- Borra todo y recrea el schema desde cero.
-- Ejecutar en Supabase SQL Editor o via psql.
-- ============================================================

-- ── PARTE 1: DROP ────────────────────────────────────────────

DROP VIEW  IF EXISTS balance_actual    CASCADE;
DROP VIEW  IF EXISTS resumen_mensual   CASCADE;

DROP FUNCTION IF EXISTS public.create_sale_atomic(JSONB, JSONB)  CASCADE;
DROP FUNCTION IF EXISTS public.void_sale(UUID, TEXT, TEXT)       CASCADE;
DROP FUNCTION IF EXISTS public.generate_invoice_number()         CASCADE;
DROP FUNCTION IF EXISTS public.is_admin()                        CASCADE;
DROP FUNCTION IF EXISTS public.set_updated_at()                  CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user()                 CASCADE;
DROP FUNCTION IF EXISTS public.seed_dev_data()                   CASCADE;

DROP TABLE IF EXISTS inventory_changes  CASCADE;
DROP TABLE IF EXISTS inventory_items    CASCADE;
DROP TABLE IF EXISTS venta_audit_log    CASCADE;
DROP TABLE IF EXISTS venta_items        CASCADE;
DROP TABLE IF EXISTS finanzas           CASCADE;
DROP TABLE IF EXISTS reportes_semanales CASCADE;
DROP TABLE IF EXISTS contratos          CASCADE;
DROP TABLE IF EXISTS ventas             CASCADE;
DROP TABLE IF EXISTS asistencia         CASCADE;
DROP TABLE IF EXISTS personal           CASCADE;
DROP TABLE IF EXISTS clientes           CASCADE;
DROP TABLE IF EXISTS profiles           CASCADE;

DROP SEQUENCE IF EXISTS factura_seq CASCADE;

-- ── PARTE 2: FUNCIONES UTILITARIAS ───────────────────────────

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ── PARTE 3: TABLAS ──────────────────────────────────────────

-- profiles (id = Clerk user ID)
CREATE TABLE profiles (
  id                   TEXT        PRIMARY KEY,
  full_name            TEXT,
  role                 TEXT        NOT NULL DEFAULT 'member'
                                   CHECK (role IN ('admin', 'member')),
  pais_default         TEXT        NOT NULL DEFAULT 'CR'
                                   CHECK (pais_default IN ('CR', 'PA')),
  locale               TEXT        NOT NULL DEFAULT 'es'
                                   CHECK (locale IN ('es', 'en')),
  last_password_change TIMESTAMPTZ DEFAULT NOW(),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid()::TEXT AND role = 'admin');
$$;

CREATE POLICY "Users can view profiles"
  ON profiles FOR SELECT TO authenticated
  USING (auth.uid()::TEXT = id OR public.is_admin());

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE TO authenticated
  USING (auth.uid()::TEXT = id);

-- inventory_items (tabla unificada)
CREATE TABLE inventory_items (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  categoria  TEXT        NOT NULL CHECK (categoria IN (
               'lamina','tornillo','duretane','herramienta',
               'canoa','bajante','cumbrera','cono','otro_material')),
  nombre     TEXT        NOT NULL,
  cantidad   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  precio     NUMERIC(12,2),
  atributos  JSONB       NOT NULL DEFAULT '{}',
  notas      TEXT,
  created_by TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  updated_by TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_inventory_items_updated_at
  BEFORE UPDATE ON inventory_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE INDEX idx_inventory_items_categoria ON inventory_items(categoria);
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage inventory_items"
  ON inventory_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- inventory_changes (audit trail)
CREATE TABLE inventory_changes (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id    UUID        NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  changed_by TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  accion     TEXT        NOT NULL CHECK (accion IN ('crear', 'actualizar', 'eliminar')),
  snapshot   JSONB       NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_inventory_changes_item_id ON inventory_changes(item_id);
ALTER TABLE inventory_changes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage inventory_changes"
  ON inventory_changes FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- clientes
CREATE TABLE clientes (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     TEXT        NOT NULL,
  telefono   TEXT,
  email      TEXT,
  pais       TEXT        NOT NULL DEFAULT 'CR',
  id_tipo    TEXT,
  id_numero  TEXT,
  notas      TEXT,
  activo     BOOLEAN     NOT NULL DEFAULT TRUE,
  created_by TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_clientes_updated_at
  BEFORE UPDATE ON clientes FOR EACH ROW EXECUTE FUNCTION set_updated_at();
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read clientes"   ON clientes FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "authenticated insert clientes" ON clientes FOR INSERT TO authenticated WITH CHECK (TRUE);
CREATE POLICY "authenticated update clientes" ON clientes FOR UPDATE TO authenticated USING (TRUE);
CREATE INDEX idx_clientes_nombre ON clientes USING gin(to_tsvector('spanish', nombre));
CREATE INDEX idx_clientes_activo  ON clientes (activo);

-- ventas + secuencia de facturas
CREATE SEQUENCE factura_seq START 1;

CREATE TABLE ventas (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_factura  TEXT        UNIQUE NOT NULL,
  fecha           DATE        NOT NULL DEFAULT CURRENT_DATE,
  cliente_nombre  TEXT,
  cliente_tel     TEXT,
  cliente_id      UUID        REFERENCES clientes(id) ON DELETE SET NULL,
  subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  total           NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  moneda          TEXT        NOT NULL DEFAULT 'CRC' CHECK (moneda IN ('CRC', 'USD')),
  pais            TEXT        NOT NULL DEFAULT 'CR'  CHECK (pais   IN ('CR', 'PA')),
  notas           TEXT,
  estado          TEXT        NOT NULL DEFAULT 'pendiente'
                              CHECK (estado IN ('pendiente', 'pagada', 'abono', 'anulada')),
  tipo            TEXT        NOT NULL DEFAULT 'factura'
                              CHECK (tipo IN ('factura', 'proforma')),
  anulada         BOOLEAN     NOT NULL DEFAULT false,
  anulada_at      TIMESTAMPTZ,
  anulada_por     TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  anulada_motivo  TEXT,
  created_by      TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ventas_anulada ON ventas(anulada);
ALTER TABLE ventas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage ventas"
  ON ventas FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- venta_items
CREATE TABLE venta_items (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  venta_id        UUID          NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  item_type       TEXT          NOT NULL CHECK (item_type IN (
                                  'lamina', 'tornillo', 'duretane', 'herramienta',
                                  'canoa', 'bajante', 'cumbrera', 'cono', 'otro_material',
                                  'soldadura', 'remodelacion', 'servicio'
                                )),
  item_id         UUID          REFERENCES inventory_items(id) ON DELETE SET NULL,
  descripcion     TEXT          NOT NULL,
  cantidad        NUMERIC(10,2) NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal        NUMERIC(12,2) GENERATED ALWAYS AS (cantidad * precio_unitario) STORED
);
ALTER TABLE venta_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage venta_items"
  ON venta_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- finanzas
CREATE TABLE finanzas (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo        TEXT        NOT NULL CHECK (tipo IN ('ingreso', 'egreso')),
  monto       NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  descripcion TEXT        NOT NULL,
  categoria   TEXT,
  fecha       DATE        NOT NULL DEFAULT CURRENT_DATE,
  moneda      TEXT        NOT NULL DEFAULT 'CRC' CHECK (moneda IN ('CRC', 'USD')),
  pais        TEXT        NOT NULL DEFAULT 'CR'  CHECK (pais   IN ('CR', 'PA')),
  venta_id    UUID        REFERENCES ventas(id) ON DELETE SET NULL,
  created_by  TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE finanzas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage finanzas"
  ON finanzas FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- personal
CREATE TABLE personal (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     TEXT        NOT NULL,
  puesto     TEXT        NOT NULL,
  salario    NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (salario >= 0),
  activo     BOOLEAN     NOT NULL DEFAULT true,
  pais       TEXT        NOT NULL DEFAULT 'CR'  CHECK (pais   IN ('CR', 'PA')),
  moneda     TEXT        NOT NULL DEFAULT 'CRC' CHECK (moneda IN ('CRC', 'USD')),
  created_by TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_personal_updated_at
  BEFORE UPDATE ON personal FOR EACH ROW EXECUTE FUNCTION set_updated_at();
ALTER TABLE personal ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage personal"
  ON personal FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- asistencia
CREATE TABLE asistencia (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  personal_id UUID        NOT NULL REFERENCES personal(id) ON DELETE CASCADE,
  fecha       DATE        NOT NULL,
  presente    BOOLEAN     NOT NULL DEFAULT false,
  valor       NUMERIC(3,1) NOT NULL DEFAULT 1 CHECK (valor IN (0, 0.5, 1)),
  notas       TEXT,
  created_by  TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (personal_id, fecha)
);
ALTER TABLE asistencia ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage asistencia"
  ON asistencia FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- venta_audit_log
CREATE TABLE venta_audit_log (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  venta_id       UUID        NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  modificado_por TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  modificado_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  campo          TEXT        NOT NULL,
  valor_anterior TEXT,
  valor_nuevo    TEXT,
  motivo         TEXT
);
CREATE INDEX idx_audit_log_venta_id ON venta_audit_log(venta_id);
ALTER TABLE venta_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can manage venta_audit_log"
  ON venta_audit_log FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- contratos
CREATE TABLE contratos (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  numero            TEXT        UNIQUE NOT NULL,
  cliente_nombre    TEXT        NOT NULL,
  cliente_id_tipo   TEXT,
  cliente_id_numero TEXT,
  descripcion       TEXT        NOT NULL,
  monto             NUMERIC(12,2) NOT NULL,
  moneda            TEXT        NOT NULL DEFAULT 'CRC',
  pais              TEXT        NOT NULL DEFAULT 'CR',
  fecha_inicio      DATE,
  fecha_fin         DATE,
  condiciones       TEXT,
  estado            TEXT        NOT NULL DEFAULT 'borrador'
                                CHECK (estado IN ('borrador', 'firmado', 'cancelado')),
  created_by        TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE contratos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can read contratos"
  ON contratos FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert contratos"
  ON contratos FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update contratos"
  ON contratos FOR UPDATE TO authenticated USING (true);

-- reportes_semanales
CREATE TABLE reportes_semanales (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start         DATE        NOT NULL UNIQUE,
  week_end           DATE        NOT NULL,
  num_ventas         INTEGER     NOT NULL DEFAULT 0,
  total_ventas_crc   NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_ventas_usd   NUMERIC(14,2) NOT NULL DEFAULT 0,
  num_empleados      INTEGER     NOT NULL DEFAULT 0,
  total_salarios_crc NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_salarios_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  detalle            JSONB       NOT NULL DEFAULT '{}',
  created_by         TEXT        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_reportes_week_start ON reportes_semanales(week_start);
ALTER TABLE reportes_semanales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated users can read reports"
  ON reportes_semanales FOR SELECT TO authenticated USING (true);

-- ── PARTE 4: VISTAS ──────────────────────────────────────────

CREATE VIEW balance_actual WITH (security_invoker = true) AS
SELECT
  pais, moneda,
  COALESCE(SUM(monto) FILTER (WHERE tipo = 'ingreso'), 0) AS total_ingresos,
  COALESCE(SUM(monto) FILTER (WHERE tipo = 'egreso'),  0) AS total_egresos,
  COALESCE(SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE -monto END), 0) AS balance
FROM public.finanzas
GROUP BY pais, moneda;

CREATE VIEW resumen_mensual WITH (security_invoker = true) AS
SELECT
  DATE_TRUNC('month', fecha) AS mes,
  pais, moneda, tipo,
  COUNT(*) AS num_transacciones,
  SUM(monto) AS total
FROM public.finanzas
GROUP BY DATE_TRUNC('month', fecha), pais, moneda, tipo
ORDER BY mes DESC;

-- ── PARTE 5: FUNCIONES RPC ───────────────────────────────────

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_next BIGINT;
BEGIN
  SELECT nextval('public.factura_seq') INTO v_next;
  RETURN 'F-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(v_next::TEXT, 3, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.create_sale_atomic(p_venta JSONB, p_items JSONB)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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

    IF v_item_id IS NOT NULL AND v_item_type NOT IN ('soldadura', 'remodelacion', 'servicio') THEN
      UPDATE public.inventory_items
        SET cantidad = cantidad - v_cantidad
        WHERE id = v_item_id AND categoria = v_item_type AND cantidad >= v_cantidad;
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

CREATE OR REPLACE FUNCTION public.void_sale(
  p_venta_id UUID,
  p_user_id  TEXT,
  p_motivo   TEXT
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_venta public.ventas%ROWTYPE;
  v_item  public.venta_items%ROWTYPE;
BEGIN
  SELECT * INTO v_venta FROM public.ventas WHERE id = p_venta_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Venta no encontrada'; END IF;
  IF v_venta.anulada THEN RAISE EXCEPTION 'Venta ya está anulada'; END IF;

  UPDATE public.ventas
  SET anulada = TRUE, estado = 'anulada', anulada_at = NOW(),
      anulada_por = p_user_id, anulada_motivo = p_motivo
  WHERE id = p_venta_id;

  UPDATE public.finanzas
  SET monto = 0, descripcion = descripcion || ' [ANULADA]'
  WHERE venta_id = p_venta_id AND tipo = 'ingreso';

  FOR v_item IN SELECT * FROM public.venta_items WHERE venta_id = p_venta_id LOOP
    IF v_item.item_id IS NOT NULL AND
       v_item.item_type NOT IN ('soldadura', 'remodelacion', 'servicio') THEN
      UPDATE public.inventory_items
        SET cantidad = cantidad + v_item.cantidad
        WHERE id = v_item.item_id;
    END IF;
  END LOOP;

  INSERT INTO public.venta_audit_log (venta_id, modificado_por, campo, valor_anterior, valor_nuevo, motivo)
  VALUES (p_venta_id, p_user_id, 'anulada', 'false', 'true', p_motivo);
END;
$$;
