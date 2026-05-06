-- ============================================================
-- SEED DATA — Control Industrial (local dev)
-- ============================================================

-- ── Personal ─────────────────────────────────────────────────
INSERT INTO personal (id, nombre, puesto, salario, pais, moneda, activo) VALUES
  ('a1b2c3d4-0001-0001-0001-000000000001', 'Carlos Méndez',    'Instalador',        350000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000002', 'Luis Vargas',       'Instalador',        325000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000003', 'Marco Rodríguez',   'Oficial de taller', 300000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000004', 'Ana Jiménez',       'Administración',    400000, 'CR', 'CRC', true),
  ('a1b2c3d4-0001-0001-0001-000000000005', 'Roberto Ureña',     'Instalador',        120,    'PA', 'USD', true);

-- ── Asistencia esta semana (lun-vie) ─────────────────────────
INSERT INTO asistencia (personal_id, fecha, presente, valor) VALUES
  -- Carlos: semana completa
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-04-28', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-04-29', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-04-30', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-01', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000001', '2026-05-02', true,  1),
  -- Luis: faltó jueves, medio día viernes
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-04-28', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-04-29', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-04-30', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-05-01', false, 0),
  ('a1b2c3d4-0001-0001-0001-000000000002', '2026-05-02', true,  0.5),
  -- Marco: semana completa
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-04-28', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-04-29', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-04-30', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-01', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000003', '2026-05-02', true,  1),
  -- Ana: semana completa
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-04-28', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-04-29', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-04-30', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-05-01', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000004', '2026-05-02', true,  1),
  -- Roberto (PA): semana completa
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-04-28', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-04-29', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-04-30', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-05-01', true,  1),
  ('a1b2c3d4-0001-0001-0001-000000000005', '2026-05-02', true,  1);

-- ── Clientes ─────────────────────────────────────────────────
INSERT INTO clientes (id, nombre, telefono, email, pais, id_tipo, id_numero, activo) VALUES
  ('b1b2c3d4-0002-0002-0002-000000000001', 'Constructora Herrera S.A.',    '8888-1111', 'contacto@herrera.cr',   'CR', 'cedula_juridica', '3-101-123456', true),
  ('b1b2c3d4-0002-0002-0002-000000000002', 'Jorge Villalobos',             '7777-2222', 'jvillalobos@gmail.com', 'CR', 'cedula',          '1-0543-0678',  true),
  ('b1b2c3d4-0002-0002-0002-000000000003', 'Residencial Las Palmas',       '6666-3333', null,                    'CR', 'cedula_juridica', '3-102-654321', true),
  ('b1b2c3d4-0002-0002-0002-000000000004', 'Pedro González (Panamá)',      '+507 6123-4567', 'pgonzalez@pa.com', 'PA', 'cedula',          '8-123-456',    true),
  ('b1b2c3d4-0002-0002-0002-000000000005', 'Inversiones Del Rey S.A.',     '+507 6234-5678', null,               'PA', 'RUC',             '155709874-2-2017', true);

-- ── Inventario: Láminas ──────────────────────────────────────
INSERT INTO laminas (tipo_calibre, ancho, largo, cantidad, precio_unitario) VALUES
  ('Zinc 26',    91, 3.05, 45, 8500),
  ('Zinc 26',    91, 6.10, 20, 16500),
  ('Zinc 28',   122, 3.05, 30, 7200),
  ('Aluzinc 26', 91, 3.05, 15, 11000),
  ('Aluzinc 26', 91, 6.10, 8,  21500),
  ('Zinc 30',    91, 3.05, 5,  6800);

-- ── Inventario: Tornillos ────────────────────────────────────
INSERT INTO tornillos (tipo, longitud, cantidad, precio_unitario) VALUES
  ('metal', 1.50, 2000, 45),
  ('metal', 2.00, 1500, 55),
  ('madera', 1.50, 800,  120),
  ('madera', 2.00, 500,  145);

-- ── Inventario: Duretanes ────────────────────────────────────
INSERT INTO duretanes (tipo, cantidad, precio_unitario) VALUES
  ('Duretán negro 8 onzas',   15, 3500),
  ('Duretán aluminio 8 onzas', 8, 4200),
  ('Duretán blanco 8 onzas',   3, 3700);

-- ── Inventario: Herramientas ─────────────────────────────────
INSERT INTO herramientas (nombre, estado, cantidad) VALUES
  ('Taladro inalámbrico Dewalt',    'bueno',  3),
  ('Amoladora angular 4.5"',        'bueno',  2),
  ('Cortadora de lámina manual',    'bueno',  4),
  ('Escalera extensión 20 pies',    'bueno',  2),
  ('Compresor de aire portátil',    'dañado', 1),
  ('Tijera de hojalatero',          'bueno',  6);

-- ── Inventario: Canoas ───────────────────────────────────────
INSERT INTO canoas (calibre, tamano_pulgadas, longitud, cantidad, precio_por_metro) VALUES
  ('26', 4, 3.00, 20, 4500),
  ('26', 6, 3.00, 12, 5800),
  ('28', 4, 3.00, 8,  4000);

-- ── Inventario: Bajantes ─────────────────────────────────────
INSERT INTO bajantes (tipo, calibre, tamano_pulgadas, longitud, cantidad, precio_por_metro) VALUES
  ('rectangular', '26', 3, 3.00, 15, 3800),
  ('circular',    '26', 3, 3.00, 10, 3500),
  ('rectangular', '28', 4, 3.00, 6,  4200);

-- ── Inventario: Cumbreras ────────────────────────────────────
INSERT INTO cumbreras (calibre, tamano_pulgadas, longitud, cantidad, precio_por_metro) VALUES
  ('26', 8,  3.00, 18, 5200),
  ('26', 10, 3.00, 10, 6100),
  ('28', 8,  3.00, 5,  4800);

-- ── Inventario: Conos ────────────────────────────────────────
INSERT INTO conos (longitud, cantidad, precio_por_metro) VALUES
  (0.30, 25, 2800),
  (0.50, 12, 4200);

-- ── Inventario: Otros materiales ─────────────────────────────
INSERT INTO otros_materiales (descripcion, calibre, longitud, cantidad, precio_por_metro) VALUES
  ('Canal para techo estilo colonial', '26', 3.00, 14, 4800),
  ('Tapajuntas plano', '28', 3.00, 20, 2500),
  ('Perfil omega para fijación', null, 6.00, 30, 1800);

-- ── Ventas ───────────────────────────────────────────────────
INSERT INTO ventas (id, numero_factura, fecha, cliente_nombre, cliente_tel, subtotal, total, moneda, pais, estado, tipo, cliente_id) VALUES
  ('c1c2c3c4-0003-0003-0003-000000000001', 'F-2026-001', '2026-04-10', 'Constructora Herrera S.A.', '8888-1111', 485000, 485000, 'CRC', 'CR', 'pagada',    'factura',  'b1b2c3d4-0002-0002-0002-000000000001'),
  ('c1c2c3c4-0003-0003-0003-000000000002', 'F-2026-002', '2026-04-15', 'Jorge Villalobos',          '7777-2222', 127500, 127500, 'CRC', 'CR', 'pendiente', 'factura',  'b1b2c3d4-0002-0002-0002-000000000002'),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'F-2026-003', '2026-04-18', 'Residencial Las Palmas',    '6666-3333', 920000, 920000, 'CRC', 'CR', 'abono',     'factura',  'b1b2c3d4-0002-0002-0002-000000000003'),
  ('c1c2c3c4-0003-0003-0003-000000000004', 'F-2026-004', '2026-04-22', 'Pedro González',            '+507 6123-4567', 850, 850, 'USD', 'PA', 'pagada',    'factura',  'b1b2c3d4-0002-0002-0002-000000000004'),
  ('c1c2c3c4-0003-0003-0003-000000000005', 'F-2026-005', '2026-04-28', 'Inversiones Del Rey S.A.',  '+507 6234-5678', 2400, 2400, 'USD', 'PA', 'pendiente', 'factura',  'b1b2c3d4-0002-0002-0002-000000000005'),
  ('c1c2c3c4-0003-0003-0003-000000000006', 'PF-2026-001','2026-05-02', 'Constructora Herrera S.A.', '8888-1111', 640000, 640000, 'CRC', 'CR', 'pendiente', 'proforma', 'b1b2c3d4-0002-0002-0002-000000000001');

-- ── Venta Items ──────────────────────────────────────────────
INSERT INTO venta_items (venta_id, item_type, descripcion, cantidad, precio_unitario) VALUES
  -- F-2026-001
  ('c1c2c3c4-0003-0003-0003-000000000001', 'lamina',    'Lámina Zinc 26 / 90cm / 6.10m',       10, 16500),
  ('c1c2c3c4-0003-0003-0003-000000000001', 'tornillo',  'Tornillo punta broca galv. 1.5"',     200, 45),
  ('c1c2c3c4-0003-0003-0003-000000000001', 'servicio',  'Mano de obra instalación techo',        1, 150000),
  -- F-2026-002
  ('c1c2c3c4-0003-0003-0003-000000000002', 'lamina',    'Lámina Zinc 26 / 90cm / 3.05m',        5, 8500),
  ('c1c2c3c4-0003-0003-0003-000000000002', 'duretane',  'Duretán negro 8 oz',                   2, 3500),
  ('c1c2c3c4-0003-0003-0003-000000000002', 'servicio',  'Mano de obra reparación',              1, 89000),
  -- F-2026-003
  ('c1c2c3c4-0003-0003-0003-000000000003', 'lamina',    'Lámina Aluzinc 26 / 90cm / 6.10m',   20, 21500),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'canoa',     'Canoa calibre 26 / 4" / 3m',          8, 4500),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'bajante',   'Bajante cuadrado calibre 26 / 3"',     6, 3800),
  ('c1c2c3c4-0003-0003-0003-000000000003', 'servicio',  'Instalación completa con materiales',  1, 340000),
  -- F-2026-004
  ('c1c2c3c4-0003-0003-0003-000000000004', 'lamina',    'Zinc sheet 26 gauge 6ft wide',         5, 85),
  ('c1c2c3c4-0003-0003-0003-000000000004', 'servicio',  'Installation labor',                   1, 425),
  -- F-2026-005
  ('c1c2c3c4-0003-0003-0003-000000000005', 'lamina',    'Aluzinc sheet 26 gauge',              10, 110),
  ('c1c2c3c4-0003-0003-0003-000000000005', 'canoa',     'Gutter 4" calibre 26',                 6, 48),
  ('c1c2c3c4-0003-0003-0003-000000000005', 'servicio',  'Full roof installation',               1, 1312),
  -- PF-2026-001
  ('c1c2c3c4-0003-0003-0003-000000000006', 'lamina',    'Lámina Zinc 26 / 90cm / 3.05m',       20, 8500),
  ('c1c2c3c4-0003-0003-0003-000000000006', 'cumbrera',  'Cumbrera calibre 26 / 8" / 3m',        6, 5200),
  ('c1c2c3c4-0003-0003-0003-000000000006', 'servicio',  'Mano de obra e instalación',            1, 278000);

-- ── Finanzas ─────────────────────────────────────────────────
INSERT INTO finanzas (tipo, monto, descripcion, categoria, fecha, moneda, pais) VALUES
  ('ingreso', 485000, 'Cobro factura F-2026-001',        'ventas',       '2026-04-10', 'CRC', 'CR'),
  ('ingreso', 920000, 'Abono 50% factura F-2026-003',    'ventas',       '2026-04-22', 'CRC', 'CR'),
  ('ingreso', 850,    'Cobro factura F-2026-004',        'ventas',       '2026-04-22', 'USD', 'PA'),
  ('egreso',  250000, 'Compra láminas Zinc 26 x30',      'materiales',   '2026-04-12', 'CRC', 'CR'),
  ('egreso',  85000,  'Compra tornillos y duretanes',    'materiales',   '2026-04-14', 'CRC', 'CR'),
  ('egreso',  1350000,'Planilla quincena 1 — abril',     'planilla',     '2026-04-15', 'CRC', 'CR'),
  ('egreso',  360,    'Planilla quincenal Roberto',      'planilla',     '2026-04-15', 'USD', 'PA'),
  ('egreso',  45000,  'Combustible y transporte',        'operativos',   '2026-04-20', 'CRC', 'CR'),
  ('egreso',  120000, 'Herramientas y equipos',          'equipos',      '2026-04-25', 'CRC', 'CR'),
  ('ingreso', 127500, 'Cobro factura F-2026-002',        'ventas',       '2026-04-30', 'CRC', 'CR');

-- ── Contratos ────────────────────────────────────────────────
INSERT INTO contratos (numero, cliente_nombre, cliente_id_tipo, cliente_id_numero, descripcion, monto, moneda, pais, fecha_inicio, fecha_fin, estado) VALUES
  ('CONT-2026-001', 'Constructora Herrera S.A.', 'cedula_juridica', '3-101-123456',
   'Instalación de techo en bodega industrial — 400 m². Incluye lámina aluzinc calibre 26, canoas, bajantes y mano de obra completa.',
   3500000, 'CRC', 'CR', '2026-05-10', '2026-06-10', 'firmado'),
  ('CONT-2026-002', 'Inversiones Del Rey S.A.', 'RUC', '155709874-2-2017',
   'Remodelación de cubierta de techo — edificio comercial 200 m². Material zinc calibre 26 más mano de obra.',
   4800, 'USD', 'PA', '2026-05-15', '2026-06-15', 'borrador');
